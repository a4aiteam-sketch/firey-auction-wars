-- RESET: drops the SCL tables (and their data) so the setup below starts clean.
-- Only run on a project with no real data you need.
DROP TABLE IF EXISTS public.auction_state, public.players, public.teams CASCADE;
DROP FUNCTION IF EXISTS public.next_auction_player(), public.place_auction_bid(uuid, integer), public.undo_auction_bid(),
  public.sell_current_player(), public.mark_current_player_unsold(), public.set_updated_at() CASCADE;

-- SCL Season 5 — FULL setup for a brand-new, empty Supabase project.
-- Run this ONCE in Supabase Dashboard -> SQL Editor. Safe to re-run only on an empty project.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------- Tables ----------
CREATE TABLE public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  captain text NOT NULL,
  purse integer NOT NULL DEFAULT 150 CHECK (purse >= 0 AND purse <= 150),
  emoji text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  role text NOT NULL CHECK (role IN ('Batsman', 'Bowler', 'All-Rounder', 'Wicketkeeper')),
  base_price integer NOT NULL DEFAULT 2 CHECK (base_price = 2),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'on_block', 'sold', 'unsold')),
  sold_to_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  sold_price integer CHECK (sold_price IS NULL OR sold_price >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'sold' AND sold_to_team_id IS NOT NULL AND sold_price IS NOT NULL) OR status <> 'sold')
);

CREATE TABLE public.auction_state (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  current_player_id uuid REFERENCES public.players(id) ON DELETE SET NULL,
  current_bid integer NOT NULL DEFAULT 0 CHECK (current_bid >= 0),
  highest_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  previous_bid integer NOT NULL DEFAULT 0 CHECK (previous_bid >= 0),
  previous_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- Security: public read-only, writes only via server (service_role) ----------
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auction_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read teams" ON public.teams FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Read players" ON public.players FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Read auction state" ON public.auction_state FOR SELECT TO anon, authenticated USING (true);
GRANT SELECT ON public.teams, public.players, public.auction_state TO anon, authenticated;
GRANT ALL ON public.teams, public.players, public.auction_state TO service_role;

CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER teams_set_updated_at BEFORE UPDATE ON public.teams FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER players_set_updated_at BEFORE UPDATE ON public.players FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- Teams (150 pts each) ----------
INSERT INTO public.teams (name, captain, emoji) VALUES
  ('Fearless Fighters', 'Shambhu', '🦁'),
  ('Champion Titans', 'Indal', '👑'),
  ('The OG''s', 'Sarthak', '🐺'),
  ('Spartan Smashers', 'Avinash', '⚔️'),
  ('XI Archers', 'Nikhil', '🏹'),
  ('Royal Strikers', 'Tarun', '🎯'),
  ('Palam Predators', 'Chetan', '🐆');
INSERT INTO public.auction_state (id) VALUES (1);

-- ---------- Retained players (sold_price 0 = no purse deduction) ----------
INSERT INTO public.players (name, role, base_price, status, sold_to_team_id, sold_price)
SELECT v.name, 'All-Rounder', 2, 'sold', t.id, 0
FROM (VALUES
  ('Fearless Fighters', 'Shambhu (C)'), ('Fearless Fighters', 'Rohit'), ('Fearless Fighters', 'Saurabh'), ('Fearless Fighters', 'Mohit Rawat'),
  ('Champion Titans', 'Indal (C)'), ('Champion Titans', 'Ishab Rana'), ('Champion Titans', 'Irfan'), ('Champion Titans', 'Vinay'),
  ('The OG''s', 'Sarthak (C)'), ('The OG''s', 'Abhishek'), ('The OG''s', 'Vinit'), ('The OG''s', 'Saksham'),
  ('Spartan Smashers', 'Avinash (C)'), ('Spartan Smashers', 'Mihir Vohra'), ('Spartan Smashers', 'Aryan'), ('Spartan Smashers', 'Roshan Singh'),
  ('Royal Strikers', 'Tarun (C)'), ('Royal Strikers', 'Sumit'), ('Royal Strikers', 'Dheeraj'), ('Royal Strikers', 'Satyam'),
  ('XI Archers', 'Nikhil (C)'), ('XI Archers', 'Aditya'), ('XI Archers', 'Rajeev Dhoni'), ('XI Archers', 'Monu Pandey'),
  ('Palam Predators', 'Chetan (C)'), ('Palam Predators', 'Rohan'), ('Palam Predators', 'Nikhil Rajput'), ('Palam Predators', 'Aftab Alam')
) AS v(team, name)
JOIN public.teams t ON t.name = v.team;

-- ---------- Auction pool (retained players are NOT included) ----------
INSERT INTO public.players (name, role, base_price)
SELECT n, 'All-Rounder', 2 FROM unnest(ARRAY[
  'Kunal','Deepak Thakur','Yash Shukla','Saurabh 2','Mayank Saini','Mohit Singh Dev','Dharmendra (Tillu Raja)',
  'Suresh K Khadiya','Shiv Dutt Sharma','Harsh','Ayush Rawat','Amit Tiwari','Admaya Parmar','Navneet Bansal',
  'Ankur Negi','Varun','Adarsh Tiwari','Kumar Nitish','Ganga Singh','Ankit Rawat','Rhitik Kumar','Dev','Nishant',
  'Suraj','Rahul','Prashant','Sudama','Sandeep Bhegel','Shyam','Manish Rajput','Ajankya','Manish Kumar (Pollard)',
  'Adharsh','Gautam','Deepak Kumar','Badal','Manas','Rishi Bisht','Rishi Jangid','Arman','Sham','Piyush','Sahil Alam',
  'Bhuvan','Shivam Roshan','Aaditya Roshan','Mayank Khandelwal','Yogesh','Krishna','Sahil','Ashish','Bhupender',
  'Asif','Touqir','Mayank Rawat','Ronak (Virat Kohli)','Rakesh','Salty','Lakshay Nagar'
]) AS n;

-- ---------- Auction functions (base 2, +2 only, max 15 players) ----------
CREATE OR REPLACE FUNCTION public.next_auction_player()
 RETURNS auction_state LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE chosen_id uuid; result public.auction_state; active_status text;
BEGIN
  SELECT p.status INTO active_status FROM public.auction_state s LEFT JOIN public.players p ON p.id = s.current_player_id WHERE s.id = 1 FOR UPDATE OF s;
  IF active_status = 'on_block' THEN RAISE EXCEPTION 'Finish the current player before choosing the next player'; END IF;
  SELECT id INTO chosen_id FROM public.players WHERE status = 'available' ORDER BY random() LIMIT 1 FOR UPDATE SKIP LOCKED;
  IF chosen_id IS NULL THEN RAISE EXCEPTION 'No available players remain'; END IF;
  UPDATE public.players SET status = 'on_block' WHERE id = chosen_id;
  UPDATE public.auction_state SET current_player_id = chosen_id, current_bid = 2, highest_team_id = NULL, previous_bid = 0, previous_team_id = NULL, updated_at = now() WHERE id = 1 RETURNING * INTO result;
  RETURN result;
END; $function$;

CREATE OR REPLACE FUNCTION public.place_auction_bid(p_team_id uuid, p_increment integer DEFAULT 2)
 RETURNS auction_state LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE state_row public.auction_state; team_purse integer; roster_count integer; next_bid integer; player_status text;
BEGIN
  IF p_increment <> 2 THEN RAISE EXCEPTION 'Bids go up by 2 points only'; END IF;
  SELECT * INTO state_row FROM public.auction_state WHERE id = 1 FOR UPDATE;
  SELECT status INTO player_status FROM public.players WHERE id = state_row.current_player_id FOR UPDATE;
  IF player_status IS DISTINCT FROM 'on_block' THEN RAISE EXCEPTION 'There is no active player'; END IF;
  IF state_row.highest_team_id = p_team_id THEN RAISE EXCEPTION 'This team already holds the highest bid'; END IF;
  SELECT purse INTO team_purse FROM public.teams WHERE id = p_team_id FOR UPDATE;
  IF team_purse IS NULL THEN RAISE EXCEPTION 'Team not found'; END IF;
  SELECT count(*) INTO roster_count FROM public.players WHERE sold_to_team_id = p_team_id AND status = 'sold';
  next_bid := CASE WHEN state_row.highest_team_id IS NULL THEN state_row.current_bid ELSE state_row.current_bid + 2 END;
  IF roster_count >= 15 THEN RAISE EXCEPTION 'This team already has 15 players'; END IF;
  IF team_purse < next_bid THEN RAISE EXCEPTION 'This team does not have enough purse'; END IF;
  UPDATE public.auction_state SET previous_bid = state_row.current_bid, previous_team_id = state_row.highest_team_id,
    current_bid = next_bid, highest_team_id = p_team_id, updated_at = now() WHERE id = 1 RETURNING * INTO state_row;
  RETURN state_row;
END; $function$;

CREATE OR REPLACE FUNCTION public.undo_auction_bid()
 RETURNS auction_state LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE state_row public.auction_state;
BEGIN
  SELECT * INTO state_row FROM public.auction_state WHERE id = 1 FOR UPDATE;
  IF state_row.current_player_id IS NULL OR state_row.previous_bid = 0 THEN RAISE EXCEPTION 'There is no bid to undo'; END IF;
  UPDATE public.auction_state SET current_bid = state_row.previous_bid, highest_team_id = state_row.previous_team_id,
    previous_bid = 0, previous_team_id = NULL, updated_at = now() WHERE id = 1 RETURNING * INTO state_row;
  RETURN state_row;
END; $function$;

CREATE OR REPLACE FUNCTION public.sell_current_player()
 RETURNS auction_state LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE state_row public.auction_state; team_purse integer; roster_count integer;
BEGIN
  SELECT * INTO state_row FROM public.auction_state WHERE id = 1 FOR UPDATE;
  IF state_row.current_player_id IS NULL OR state_row.highest_team_id IS NULL THEN RAISE EXCEPTION 'A valid highest bid is required'; END IF;
  PERFORM 1 FROM public.players WHERE id = state_row.current_player_id AND status = 'on_block' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'There is no active player'; END IF;
  SELECT purse INTO team_purse FROM public.teams WHERE id = state_row.highest_team_id FOR UPDATE;
  SELECT count(*) INTO roster_count FROM public.players WHERE sold_to_team_id = state_row.highest_team_id AND status = 'sold';
  IF roster_count >= 15 OR team_purse < state_row.current_bid THEN RAISE EXCEPTION 'Team is no longer eligible for this purchase'; END IF;
  UPDATE public.players SET status = 'sold', sold_to_team_id = state_row.highest_team_id, sold_price = state_row.current_bid WHERE id = state_row.current_player_id;
  UPDATE public.teams SET purse = purse - state_row.current_bid WHERE id = state_row.highest_team_id;
  UPDATE public.auction_state SET previous_bid = 0, previous_team_id = NULL, updated_at = now() WHERE id = 1 RETURNING * INTO state_row;
  RETURN state_row;
END; $function$;

CREATE OR REPLACE FUNCTION public.mark_current_player_unsold()
 RETURNS auction_state LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE state_row public.auction_state;
BEGIN
  SELECT * INTO state_row FROM public.auction_state WHERE id = 1 FOR UPDATE;
  IF state_row.current_player_id IS NULL THEN RAISE EXCEPTION 'There is no active player'; END IF;
  UPDATE public.players SET status = 'unsold', sold_to_team_id = NULL, sold_price = NULL WHERE id = state_row.current_player_id AND status = 'on_block';
  IF NOT FOUND THEN RAISE EXCEPTION 'There is no active player'; END IF;
  UPDATE public.auction_state SET highest_team_id = NULL, previous_bid = 0, previous_team_id = NULL, updated_at = now() WHERE id = 1 RETURNING * INTO state_row;
  RETURN state_row;
END; $function$;

-- Only the server (service_role) may call the auction functions.
REVOKE EXECUTE ON FUNCTION public.next_auction_player(), public.place_auction_bid(uuid, integer), public.undo_auction_bid(),
  public.sell_current_player(), public.mark_current_player_unsold() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.next_auction_player(), public.place_auction_bid(uuid, integer), public.undo_auction_bid(),
  public.sell_current_player(), public.mark_current_player_unsold() TO service_role;

-- ---------- Realtime ----------
ALTER PUBLICATION supabase_realtime ADD TABLE public.players, public.teams, public.auction_state;
