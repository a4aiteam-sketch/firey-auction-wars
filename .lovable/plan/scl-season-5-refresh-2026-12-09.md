# SCL Season 5 refresh

## Goal
Start Season 5 with the seven requested teams, only the supplied retained players, and the uploaded Season 5 artwork.

## Work
- Reset the current auction and all old player rows, restore team purses to 200 pts, then create the seven teams in the requested order and add the 21 supplied retainers as zero-price retained roster entries.
- Crop the SCL badge and seven team emblems from the uploaded poster and use them in the header and team displays. Replace Season 4 artwork and update Season 5 page metadata, headings, summary copy, and CSV filename.
- Preserve the existing single-page auction flow, 15-player roster cap, and 5/10/15 bid increments.
- Verify database counts, team assignments, purse and auction reset; check the page views at desktop and phone sizes; publish the updated app.

## Technical notes
- Reuse existing team records where possible, renaming the prior Royal Spartans record back to Spartan Smashers, and add Royal Strikers and XI Archers.
- Keep retainers represented as sold-to-team records with a sale price of zero so they count in rosters without spending purse; the display continues to say “Retained.”