# Halfspace Football

Turn-based 11-a-side football. Play against the computer, share a device in local versus or practise a specific position. Match progress stays in this browser.

## Tactical update (v0.3)
Select **New match → Revised · tactical movement** (the default). Classic retains the original shared command-point movement and strongest-interceptor passing rules. Existing browser saves keep Classic rules until a new match begins.

- **4 command points (CP)** per turn, maximum two CP-spending actions per player.
- **Personal movement:** Each outfielder has one movement point (MP) on their team's turn. Reposition one adjacent empty cell off the ball for 0 CP and 2 energy. Sprint costs 2 CP and consumes the player's MP. Pace 1 cannot sprint; pace 2–3 reaches up to two cells; pace 4–5 reaches up to three. Keepers use CP to move.
- **Team instructions:** Select a possession-appropriate tactical preset, inspect the movement arrows, optionally hold or edit individual players, then confirm. Every player who moves spends their own unused MP and 2 energy. No resources are spent on a preview. Movement expires when a turn ends.
- **Passing:** Ground passes cost 1 CP and lofts cost 2 CP. The revised engine combines the passer's execution, each opposing interception threat, and the receiver's control. Green, amber and red destinations identify clear, contested and blocked lanes; select one for the exact success probability and a breakdown. Interception (INT) is initially based on each original player's tackling rating and is ready for independently rated players in a later update.
- **Clearance:** Any ball carrier can clear to a free square 3–8 cells away and at least two columns forward. Costs 1 CP and 3 energy, creates a loose ball and immediately ends the turn. No guaranteed receiving teammate.
- **Tackle / collect:** Adjacent supported tackles and collecting a loose ball cost 1 CP. Free movement cannot collect the ball. A failed pass or dribble ends the turn. Shots cost 2 CP and end the turn.

A match remains 24 rounds on the 15 × 9 pitch. The new system is a playtest release; shooting and passing balance will need human feedback. Squad selection and reactive opponent movement are separate future updates.

## Hosting

Cloudflare Workers static assets are configured through `wrangler.jsonc`; the existing Git deployment uses the main branch. Runtime files are static and relative, with no compilation or backend required. GitHub Pages also works using **main**, **/ (root)** as the deploy source.

For local play, run `python -m http.server 8000` in the repo and open http://localhost:8000/. Run `node test.mjs` (Node 22+) for deterministic engine checks, Classic regressions and AI-v-AI simulations.

The game has fixed fictional squads, simplified restarts, and a heuristic AI. No fouls, corners, substitutions, online multiplayer or persistent league yet.
