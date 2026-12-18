-- SCL Season 5 final rules: base 2 pts, +2 steps only, 150 pts per team,
-- full auction pool, Palam Predators + XI Archers retained squads.

-- 1) Rules: base price 2, purse 150
ALTER TABLE public.players DROP CONSTRAINT IF EXISTS players_base_price_check;
ALTER TABLE public.players ALTER COLUMN base_price SET DEFAULT 2;
UPDATE public.players SET base_price = 2;
ALTER TABLE public.players ADD CONSTRAINT players_base_price_check CHECK (base_price = 2);

ALTER TABLE public.teams DROP CONSTRAINT IF EXISTS teams_purse_check;
ALTER TABLE public.teams ALTER COLUMN purse SET DEFAULT 150;
ALTER TABLE public.teams ADD CONSTRAINT teams_purse_check CHECK (purse >= 0 AND purse <= 150);

-- 2) Clean slate for the auction pool (keeps retained players, which have sold_price = 0)
UPDATE public.auction_state SET current_player_id = NULL, current_bid = 0, highest_team_id = NULL, previous_bid = 0, previous_team_id = NULL;
DELETE FROM public.players WHERE COALESCE(sold_price, -1) <> 0;
UPDATE public.teams SET purse = 150;

-- 3) Retained squads for Palam Predators and XI Archers (no purse deduction)
INSERT INTO public.players (name, role, base_price, status, sold_to_team_id, sold_price)
SELECT v.name, 'All-Rounder', 2, 'sold', t.id, 0
FROM (VALUES
  ('Palam Predators', 'Chetan (C)'), ('Palam Predators', 'Rohan'), ('Palam Predators', 'Nikhil Rajput'), ('Palam Predators', 'Aftab Alam'),
  ('XI Archers', 'Aditya'), ('XI Archers', 'Rajeev Dhoni'), ('XI Archers', 'Monu Pandey')
) AS v(team, name)
JOIN public.teams t ON t.name = v.team
WHERE NOT EXISTS (SELECT 1 FROM public.players p WHERE p.sold_to_team_id = t.id AND lower(p.name) = lower(v.name));

-- 4) Auction pool = registered list minus every retained player / captain
INSERT INTO public.players (name, role, base_price)
SELECT n, 'All-Rounder', 2 FROM unnest(ARRAY[
  'Kunal','Deepak Thakur','Yash Shukla','Saurabh 2','Mayank Saini','Mohit Singh Dev','Dharmendra (Tillu Raja)',
  'Suresh K Khadiya','Shiv Dutt Sharma','Harsh','Ayush Rawat','Amit Tiwari','Admaya Parmar','Navneet Bansal',
  'Ankur Negi','Varun','Adarsh Tiwari','Kumar Nitish','Ganga Singh','Ankit Rawat','Rhitik Kumar','Dev','Nishant',
  'Suraj','Rahul','Prashant','Sudama','Sandeep Bhegel','Shyam','Manish Rajput','Ajankya','Manish Kumar (Pollard)',
  'Adharsh','Gautam','Deepak Kumar','Badal','Manas','Rishi Bisht','Rishi Jangid','Arman','Sham','Piyush','Sahil Alam',
  'Bhuvan','Shivam Roshan','Aaditya Roshan','Mayank Khandelwal','Yogesh','Krishna','Sahil','Ashish','Bhupender',
  'Asif','Touqir','Mayank Rawat','Ronak (Virat Kohli)','Rakesh','Salty','Lakshay Nagar'
]) AS n
WHERE NOT EXISTS (SELECT 1 FROM public.players p WHERE lower(p.name) = lower(n));

-- 5) Bidding functions: first bid at base, then +2 only; 15 max squad
DROP FUNCTION IF EXISTS public.place_auction_bid(uuid, integer);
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

REVOKE EXECUTE ON FUNCTION public.place_auction_bid(uuid, integer), public.next_auction_player() FROM PUBLIC, anon, authenticated;
