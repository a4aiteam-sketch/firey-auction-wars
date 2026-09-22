# Super Cricket League Season 4

## Goal
Build a complete single-screen cricket auction app with Landing, Admin, Live, and Summary tabs, using the supplied poster and video for the dark neon stadium atmosphere.

## Experience
- Create a compact header with the SCL identity, tab navigation, and a pulsing live connection indicator.
- Build the landing view around the supplied auction video/poster, animated orange-red title treatment, two primary actions, and the four team cards.
- Gate the Admin tab behind PIN `1234` for this event session.
- Add complete player entry, player pool management, team purse/player summaries, and auction controls.
- Build a projector-friendly Live view with a dominant player name, bid amount, leading team banner, and standings.
- Build a Summary view with rosters, team spend, top five purchases, and client-side CSV export.
- Keep every amount in `pts`, enforce a fixed 5-point base price, 200-point team purses, and 11-player limits.

## Live data and auction rules
- Add players, teams, and auction state tables with validation, timestamps, public event access rules, and live updates.
- Seed the four supplied teams and one auction-state row.
- Use database actions for next player, bids, undo, sold, and unsold so purse deductions and auction updates remain consistent across screens.
- Subscribe once to live changes for all three tables and refresh the displayed data immediately.
- Disable invalid bids when a team lacks purse or roster capacity.

## Visual direction
- Charcoal-black stadium interface with orange-to-red fire gradients, cricket-green success accents, crisp white type, tight square cards, glowing edges, and restrained pulse effects around changing bids.
- Preserve the purple stadium lighting from the supplied media as an atmospheric secondary color while keeping auction actions fiery orange/red.
- Use the supplied video as the moving landing backdrop with the supplied poster as its fallback image.
- Respect reduced-motion preferences and ensure controls remain usable on phones, laptops, and projector displays.

## Technical details
- Keep TanStack Start routing and implement the requested four destinations as in-page tab state.
- Use the generated Lovable Cloud browser client and database live-change subscriptions.
- Apply schema, seed data, permissions, integrity checks, and transactional auction functions in one migration.
- Add route-specific title, description, Open Graph, and Twitter metadata.
- Verify the app at desktop and mobile widths, including PIN unlock, player creation, bidding, undo, sold/unsold, live synchronization, and CSV export.
