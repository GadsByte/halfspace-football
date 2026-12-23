# Halfspace Football

A turn-based 11-a-side football game. Play the home team against the computer, share a device in local mode or practise a specific position. Match progress stays in this browser.

## Hosting
In GitHub Settings → Pages, choose **Deploy from a branch**, **main**, **/ (root)** and save. The expected address is https://gadsbyte.github.io/halfspace-football/ . All runtime assets are relative. No compilation or backend required.

For local play run `python -m http.server 8000` here and open http://localhost:8000/ . Run `node test.mjs` with Node 22+ for engine checks.

## Play
Choose a player, pick a command and select a highlighted target. Review the odds before confirming. Spend four points per turn, with a maximum of two commands per player. Failed passes and dribbles end your turn. Winning a tackle leaves the remaining points available for a counter. An empty white ball can be collected by moving onto it. Shoot from the last five columns. The higher score after 24 rounds wins.

The first build uses a heuristic AI, fixed squad order and simplified restarts. No fouls, corners, substitutions, network matches or persistent league. The live log and stats cover the current fixture. Balance is experimental.
