-- Fix: Palam Predators / XI Archers retained duplicates + make sure no retained player is in the auction pool.
-- Safe to re-run. Does NOT touch the other 5 teams or the sold/unsold history.

-- 1) Reset only these two squads, then insert the exact final lists (4 each)
DELETE FROM public.players
WHERE sold_price = 0
  AND sold_to_team_id IN (SELECT id FROM public.teams WHERE name IN ('Palam Predators', 'XI Archers'));

INSERT INTO public.players (name, role, base_price, status, sold_to_team_id, sold_price)
SELECT v.name, 'All-Rounder', 2, 'sold', t.id, 0
FROM (VALUES
  ('Palam Predators', 'Chetan (C)'), ('Palam Predators', 'Rohan'),
  ('Palam Predators', 'Nikhil Rajput'), ('Palam Predators', 'Aftab Alam'),
  ('XI Archers', 'Nikhil (C)'), ('XI Archers', 'Aditya'),
  ('XI Archers', 'Rajeev Dhoni'), ('XI Archers', 'Monu Pandey')
) AS v(team, name)
JOIN public.teams t ON t.name = v.team;

-- 2) Guard: remove any auction-pool player whose name matches a retained player (ignoring "(C)" and case)
DELETE FROM public.players a
USING public.players r
WHERE a.status = 'available' AND r.sold_price = 0
  AND lower(btrim(regexp_replace(a.name, '\s*\(C\)\s*$', '', 'i'))) = lower(btrim(regexp_replace(r.name, '\s*\(C\)\s*$', '', 'i')));

-- 3) Check: expect 28 retained (4 per team) and 59 available
SELECT t.name AS team, count(*) FILTER (WHERE p.sold_price = 0) AS retained
FROM public.teams t LEFT JOIN public.players p ON p.sold_to_team_id = t.id
GROUP BY t.name ORDER BY t.name;
SELECT count(*) FILTER (WHERE sold_price = 0) AS retained_total,
       count(*) FILTER (WHERE status = 'available') AS auction_pool,
       count(*) AS all_players
FROM public.players;
