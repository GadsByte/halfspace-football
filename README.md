# Halfspace Football

Turn-based 11-a-side football. Play against the computer, share a device in local versus or practise a specific position. Match progress stays in this browser.

## Movement & match mechanics (v0.4)

Select **New match → v0.4 · Match engine overhaul** (the default). The older v0.3 tactical rules and Classic are still selectable; existing browser saves retain their original rules.

- **4 command points (CP)** per turn, maximum two CP-spending actions per player.
- **Personal movement:** Outfielders receive 2 MP per turn, or 3 with a base stamina rating of 4–5. Each empty adjacent off-ball tile costs 1 MP and 1 energy (0 CP). Sprint costs 2 CP and 6 energy without consuming MP. Pace determines sprint range; each player may sprint or slide tackle once per turn.
- **Group movement:** Select a defensive, midfield, attacking or full outfield unit, tap players individually or drag a selection box on desktop. Choose a direction and 1–3 tiles; preview the movement and hold or shorten individual routes before confirming. Each player spends their own MP and energy. Blocked or exhausted players stop rather than overlap.
- **Tactical instructions:** Choose a possession-appropriate preset, inspect the movement arrows, optionally hold or edit individual players, then confirm. No resources are spent during previews.
- **Passing:** Ground passes cost 1 CP and lofts cost 2 CP. Passing execution, interception threats along the lane and receiver control determine the displayed success chance. The fictional squads' interception rating is initially based on their tackling rating.
- **Slide tackle:** Challenge the opposing ball carrier within sprint range, with a legal landing next to them (2 CP, 8 energy). A failed challenge can be clean, a foul or a booking. Standing tackles remain 1 CP, 4 energy and carry less disciplinary risk.
- **Discipline:** Fouls in the defending penalty area award a penalty; choose a taker before play resumes. Two yellows dismiss a player. A dismissed goalkeeper must be replaced by an outfielder; fewer than seven players ends the match. Outside the box, the fouled player retains possession and the turn ends.
- **Goalkeeper positioning:** Shooting previews distinguish the chance of hitting the target from the chance of being saved. A keeper directly in the shot path improves the save probability; moving away from the shot line or leaving the goal exposed reduces it.
- **Crosses:** From the wide final third, target an eligible onside teammate in the box for 2 CP and 2 energy. Choose the first-time shot target. Delivery depends on passing, receiver control, proximity and marking. A successful cross triggers an immediate shot (3 receiver energy, no additional CP); the sequence ends the turn.
- **Clearance:** Clear to an empty square 3–8 cells away and at least two columns forward for 1 CP and 3 energy. This creates a loose ball and ends the turn.

A match remains 24 rounds on a 15 × 9 grid. Use Practice to try crossing, a sliding tackle in the box and an exposed goalkeeper. These are playtest mechanics; their probabilities and AI tactics are subject to feedback.

## Hosting

Cloudflare Workers static assets are configured through `wrangler.jsonc`; the existing Git deployment uses the main branch. Runtime files are static and relative, with no compilation or backend required. GitHub Pages also works using **main**, **/ (root)** as the deploy source.

For local play, run `python -m http.server 8000` in the repo and open http://localhost:8000/. Run `node test.mjs` (Node 22+) for deterministic engine checks, Classic and v0.3 regressions, and AI-v-AI simulations.

The game has fixed fictional squads, simplified restarts, and a heuristic AI. Custom squad selection, straight reds, corners, substitutions, online multiplayer and a persistent league are not yet included.

## Mobile interface (v0.4.1)

The **Layout** menu switches between Auto (default), Mobile and Desktop without resetting the match. The preference is stored separately in this browser. The same menu offers Fit to screen and Larger pitch (scroll on short displays). Phones and touch tablets use the mobile layout automatically; choose Desktop to restore the original interface.

- Portrait mode rotates the pitch: violet attacks up, gold attacks down. Group movement arrows and shot aim labels follow the rotated pitch.
- The bottom tray keeps player selection, commands, team movement and end-turn controls within reach. Tap **Players** or **Targets** for a larger list-based alternative to selecting small pitch cells. Tap **View pitch** to close the tray and inspect the whole board.
- Select a command, choose a destination, inspect the odds and confirm. **Details** opens the original probability breakdown. **Team** provides tactical instructions and group movement, including selection by unit or individual players.
- Mobile end-turn confirmation helps prevent accidental loss of remaining points. Existing saves and Classic/v0.3/v0.4 rules remain compatible; the match engine is unchanged.

## Passing balance (v0.4.2)

In v0.4 matches, each active opponent one tile from the receiver, including diagonals, counts as a marker. Two or more count as double marking. Move the receiver clear or draw defenders away to improve the odds. Lofting bypasses the ground lane, but the receiver still contests the landing. The preview names markers and highlights them on the pitch. One player occupies each tile.

With average attributes, no passer pressure and an unobstructed four-tile route, ground completion is 96%, 53% or 18% for zero, one or multiple markers. Loft completion is 92%, 45% or 14%. Distance, attributes, pressure and ground interceptions can change these figures. Classic and v0.3 retain their previous probabilities.
