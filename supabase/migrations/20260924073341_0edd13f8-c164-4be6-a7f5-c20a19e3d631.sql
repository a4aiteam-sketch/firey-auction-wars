ALTER TABLE public.players DROP CONSTRAINT players_sold_price_check;
ALTER TABLE public.players ADD CONSTRAINT players_sold_price_check CHECK (sold_price IS NULL OR sold_price >= 0);

CREATE OR REPLACE FUNCTION public.place_auction_bid(p_team_id uuid, p_increment integer)
 RETURNS auction_state LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE state_row public.auction_state; team_purse integer; roster_count integer; next_bid integer; player_status text;
BEGIN
  IF p_increment NOT IN (5, 10, 15) THEN RAISE EXCEPTION 'Bid increment must be 5, 10, or 15'; END IF;
  SELECT * INTO state_row FROM public.auction_state WHERE id = 1 FOR UPDATE;
  SELECT status INTO player_status FROM public.players WHERE id = state_row.current_player_id FOR UPDATE;
  IF player_status IS DISTINCT FROM 'on_block' THEN RAISE EXCEPTION 'There is no active player'; END IF;
  SELECT purse INTO team_purse FROM public.teams WHERE id = p_team_id FOR UPDATE;
  IF team_purse IS NULL THEN RAISE EXCEPTION 'Team not found'; END IF;
  SELECT count(*) INTO roster_count FROM public.players WHERE sold_to_team_id = p_team_id AND status = 'sold';
  next_bid := state_row.current_bid + p_increment;
  IF roster_count >= 15 THEN RAISE EXCEPTION 'This team already has 15 players'; END IF;
  IF team_purse < next_bid THEN RAISE EXCEPTION 'This team does not have enough purse'; END IF;
  UPDATE public.auction_state SET previous_bid = state_row.current_bid, previous_team_id = state_row.highest_team_id,
    current_bid = next_bid, highest_team_id = p_team_id, updated_at = now() WHERE id = 1 RETURNING * INTO state_row;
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

REVOKE EXECUTE ON FUNCTION public.place_auction_bid(uuid, integer), public.sell_current_player() FROM PUBLIC, anon, authenticated;