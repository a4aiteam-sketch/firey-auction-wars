# Cricket Auction Live

Build "Super Cricket League Season 4" — a real-time cricket auction app.

## STACK

React + Vite + TypeScript + Tailwind + Lucide icons + Supabase (realtime sync).

## THEME (FIREY NEON)

- Background: #0a0a0a charcoal

- Primary: fiery gradient orange→red (#ff4500 → #ff2200)

- Accent: cricket green (#00ff88)

- Glowing borders, pulse animations on bid changes, animated gradient headings

- Bold white text, card layout, emojis 🔥🏏⚡

## SUPABASE TABLES (generate SQL too)

players(id uuid, name text, role text, base_price int default 5, status text default 'available', sold_to_team_id uuid null, sold_price int null)

teams(id uuid, name text, captain text, purse int default 200, emoji text)

auction_state(id int primary key default 1, current_player_id uuid null, current_bid int default 0, highest_team_id uuid null, previous_bid int default 0, previous_team_id uuid null)

Seed teams:

- Palam Predators | Chetan | 🔥

- Spartan Smashers | Avinash | ⚔️

- Fearless Fighters | Shambhu | 🦁

- Champion Titans | Indal | 👑

## ROUTING (single app, tab state — no react-router needed)

Tabs: Landing | Admin | Live | Summary

## LANDING PAGE

Hero: "SUPER CRICKET LEAGUE — SEASON 4" with animated fire gradient text

Subtitle: "Live Player Auction"

Two glowing buttons: "🔴 Admin Panel" (opens PIN modal, PIN=1234) and "📺 Live Display"

4 team cards at bottom with emoji + captain name

## ADMIN TAB (single admin, PIN 1234 stored in useState after unlock)

Section A — Add Player:

  - Name input, Role dropdown (Batsman/Bowler/All-Rounder/Wicketkeeper)

  - Base price fixed "5 pts" (readonly)

  - Add button → inserts to Supabase

Section B — Player Pool:

  - Table: Name | Role | Base | Status badge | Delete icon

  - Status colors: available=gray, on_block=orange pulse, sold=green, unsold=red

Section C — Team Summary Strip:

  - 4 cards showing: emoji, name, captain, "Purse: X/200", "Players: Y/11"

Section D — AUCTION CONTROL CENTER (the money zone):

  - "🎲 NEXT PLAYER" big button → picks next available player, sets auction_state current_player_id, status=on_block, current_bid=5, highest_team_id=null

  - Current player card big display with name/role/base

  - Current bid display: "₹X pts" huge

  - 4 team bid buttons (Palam/Spartan/Fearless/Champion) — clicking one sets highest_team_id and adds +5, +10, or +20 depending on increment selector

  - Increment selector: toggle buttons [5] [10] [20] — selected one highlighted

  - Actually simpler: show 4 team buttons, each click = that team bids current_bid + selected_increment

  - Grey out team button if: purse < (current_bid + increment) OR team players >= 11

  - "✅ SOLD" button → assign player to highest_team_id, deduct price from purse, status=sold, sold_price

  - "❌ UNSOLD" button → status=unsold

  - "↩️ UNDO BID" button → restore previous_bid/previous_team_id

## LIVE TAB (projector, read-only, realtime)

- Subscribes to Supabase realtime on all 3 tables

- Huge current player card center screen

- "🔥 HIGHEST BID: [TEAM]" flashing animated banner

- Current bid in massive glowing fire text

- Standings table below: Team | Purse Left | Players | Bat | Bowl | AR | WK

- Greyed rows for teams that can't bid

## SUMMARY TAB

- Final rosters per team (player list + prices)

- Total spend per team

- Top 5 most expensive players

- "Export CSV" button (client-side blob download)

## RULES

- Base price ALWAYS 5 pts, not editable

- Purse starts 200 pts per team

- Max 11 players per team

- All numbers in "pts" not ₹

- No TODOs, no placeholders — everything functional

- Show "🟢 LIVE" pulsing dot in header when Supabase connected

Generate full working code + the Supabase SQL to paste.


background theme i have shared in video and picture format
same rahega wo toh.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://firey-auction-wars.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/aa222ebd-6626-4e31-9cad-730537b94793).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
