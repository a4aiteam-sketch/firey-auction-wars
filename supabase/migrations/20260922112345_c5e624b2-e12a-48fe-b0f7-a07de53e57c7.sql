CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  captain text NOT NULL,
  purse integer NOT NULL DEFAULT 200 CHECK (purse >= 0 AND purse <= 200),
  emoji text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teams TO anon, authenticated;
GRANT ALL ON public.teams TO service_role;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Event viewers can read teams" ON public.teams FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Event operators can update teams" ON public.teams FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  role text NOT NULL CHECK (role IN ('Batsman', 'Bowler', 'All-Rounder', 'Wicketkeeper')),
  base_price integer NOT NULL DEFAULT 5 CHECK (base_price = 5),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'on_block', 'sold', 'unsold')),
  sold_to_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  sold_price integer CHECK (sold_price IS NULL OR sold_price >= 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'sold' AND sold_to_team_id IS NOT NULL AND sold_price IS NOT NULL) OR status <> 'sold')
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.players TO anon, authenticated;
GRANT ALL ON public.players TO service_role;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Event viewers can read players" ON public.players FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Event operators can add players" ON public.players FOR INSERT TO anon, authenticated WITH CHECK (base_price = 5 AND status = 'available' AND sold_to_team_id IS NULL AND sold_price IS NULL);
CREATE POLICY "Event operators can delete available players" ON public.players FOR DELETE TO anon, authenticated USING (status = 'available');

CREATE TABLE public.auction_state (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  current_player_id uuid REFERENCES public.players(id) ON DELETE SET NULL,
  current_bid integer NOT NULL DEFAULT 0 CHECK (current_bid >= 0),
  highest_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  previous_bid integer NOT NULL DEFAULT 0 CHECK (previous_bid >= 0),
  previous_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.auction_state TO anon, authenticated;
GRANT ALL ON public.auction_state TO service_role;
ALTER TABLE public.auction_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Event viewers can read auction state" ON public.auction_state FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER teams_set_updated_at BEFORE UPDATE ON public.teams FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER players_set_updated_at BEFORE UPDATE ON public.players FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.teams (name, captain, emoji) VALUES
  ('Palam Predators', 'Chetan', '🔥'),
  ('Spartan Smashers', 'Avinash', '⚔️'),
  ('Fearless Fighters', 'Shambhu', '🦁'),
  ('Champion Titans', 'Indal', '👑');
INSERT INTO public.auction_state (id) VALUES (1);

CREATE OR REPLACE FUNCTION public.next_auction_player()
RETURNS public.auction_state
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  chosen_id uuid;
  result public.auction_state;
  active_status text;
BEGIN
  SELECT p.status INTO active_status
  FROM public.auction_state s LEFT JOIN public.players p ON p.id = s.current_player_id
  WHERE s.id = 1 FOR UPDATE OF s;
  IF active_status = 'on_block' THEN
    RAISE EXCEPTION 'Finish the current player before choosing the next player';
  END IF;
  SELECT id INTO chosen_id FROM public.players WHERE status = 'available' ORDER BY random() LIMIT 1 FOR UPDATE SKIP LOCKED;
  IF chosen_id IS NULL THEN RAISE EXCEPTION 'No available players remain'; END IF;
  UPDATE public.players SET status = 'on_block' WHERE id = chosen_id;
  UPDATE public.auction_state SET current_player_id = chosen_id, current_bid = 5, highest_team_id = NULL, previous_bid = 0, previous_team_id = NULL, updated_at = now() WHERE id = 1 RETURNING * INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.place_auction_bid(p_team_id uuid, p_increment integer)
RETURNS public.auction_state
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  state_row public.auction_state;
  team_purse integer;
  roster_count integer;
  next_bid integer;
  player_status text;
BEGIN
  IF p_increment NOT IN (5, 10, 20) THEN RAISE EXCEPTION 'Bid increment must be 5, 10, or 20'; END IF;
  SELECT * INTO state_row FROM public.auction_state WHERE id = 1 FOR UPDATE;
  SELECT status INTO player_status FROM public.players WHERE id = state_row.current_player_id FOR UPDATE;
  IF player_status IS DISTINCT FROM 'on_block' THEN RAISE EXCEPTION 'There is no active player'; END IF;
  SELECT purse INTO team_purse FROM public.teams WHERE id = p_team_id FOR UPDATE;
  IF team_purse IS NULL THEN RAISE EXCEPTION 'Team not found'; END IF;
  SELECT count(*) INTO roster_count FROM public.players WHERE sold_to_team_id = p_team_id AND status = 'sold';
  next_bid := state_row.current_bid + p_increment;
  IF roster_count >= 11 THEN RAISE EXCEPTION 'This team already has 11 players'; END IF;
  IF team_purse < next_bid THEN RAISE EXCEPTION 'This team does not have enough purse'; END IF;
  UPDATE public.auction_state
    SET previous_bid = state_row.current_bid, previous_team_id = state_row.highest_team_id,
        current_bid = next_bid, highest_team_id = p_team_id, updated_at = now()
    WHERE id = 1 RETURNING * INTO state_row;
  RETURN state_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.undo_auction_bid()
RETURNS public.auction_state
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE state_row public.auction_state;
BEGIN
  SELECT * INTO state_row FROM public.auction_state WHERE id = 1 FOR UPDATE;
  IF state_row.current_player_id IS NULL OR state_row.previous_bid = 0 THEN RAISE EXCEPTION 'There is no bid to undo'; END IF;
  UPDATE public.auction_state
    SET current_bid = state_row.previous_bid, highest_team_id = state_row.previous_team_id,
        previous_bid = 0, previous_team_id = NULL, updated_at = now()
    WHERE id = 1 RETURNING * INTO state_row;
  RETURN state_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.sell_current_player()
RETURNS public.auction_state
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  state_row public.auction_state;
  team_purse integer;
  roster_count integer;
BEGIN
  SELECT * INTO state_row FROM public.auction_state WHERE id = 1 FOR UPDATE;
  IF state_row.current_player_id IS NULL OR state_row.highest_team_id IS NULL THEN RAISE EXCEPTION 'A valid highest bid is required'; END IF;
  PERFORM 1 FROM public.players WHERE id = state_row.current_player_id AND status = 'on_block' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'There is no active player'; END IF;
  SELECT purse INTO team_purse FROM public.teams WHERE id = state_row.highest_team_id FOR UPDATE;
  SELECT count(*) INTO roster_count FROM public.players WHERE sold_to_team_id = state_row.highest_team_id AND status = 'sold';
  IF roster_count >= 11 OR team_purse < state_row.current_bid THEN RAISE EXCEPTION 'Team is no longer eligible for this purchase'; END IF;
  UPDATE public.players SET status = 'sold', sold_to_team_id = state_row.highest_team_id, sold_price = state_row.current_bid WHERE id = state_row.current_player_id;
  UPDATE public.teams SET purse = purse - state_row.current_bid WHERE id = state_row.highest_team_id;
  UPDATE public.auction_state SET previous_bid = 0, previous_team_id = NULL, updated_at = now() WHERE id = 1 RETURNING * INTO state_row;
  RETURN state_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_current_player_unsold()
RETURNS public.auction_state
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE state_row public.auction_state;
BEGIN
  SELECT * INTO state_row FROM public.auction_state WHERE id = 1 FOR UPDATE;
  IF state_row.current_player_id IS NULL THEN RAISE EXCEPTION 'There is no active player'; END IF;
  UPDATE public.players SET status = 'unsold', sold_to_team_id = NULL, sold_price = NULL WHERE id = state_row.current_player_id AND status = 'on_block';
  IF NOT FOUND THEN RAISE EXCEPTION 'There is no active player'; END IF;
  UPDATE public.auction_state SET highest_team_id = NULL, previous_bid = 0, previous_team_id = NULL, updated_at = now() WHERE id = 1 RETURNING * INTO state_row;
  RETURN state_row;
END;
$$;

REVOKE ALL ON FUNCTION public.next_auction_player() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.place_auction_bid(uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.undo_auction_bid() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sell_current_player() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_current_player_unsold() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.next_auction_player() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_auction_bid(uuid, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.undo_auction_bid() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sell_current_player() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_current_player_unsold() TO anon, authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.players;
ALTER PUBLICATION supabase_realtime ADD TABLE public.teams;
ALTER PUBLICATION supabase_realtime ADD TABLE public.auction_state;