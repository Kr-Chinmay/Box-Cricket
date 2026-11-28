# Box Cricket browser prototype

Box Cricket is a single-player, four-over chase. The target is 40 runs. The game runs in a modern browser on a phone or computer.

## How to play

1. Select **Start Match**, then tap A–G as the delivery reaches the batter. D aims straight, A–C aim left and E–G aim right.
2. Watch the timing gauge and the Straight, Leg-spin or Off-spin delivery call. Extreme early or late attempts can miss the ball.
3. Switch **Loft** on for an aerial shot or off for a ground drive. Fielders can stop the ball or catch eligible aerial shots.
4. Hit the numbered walls to score. Reach 40 before the innings ends to win.

Use **Pause** to pause the match, **How to Play** for the in-game guide and **Sound** to mute or unmute audio. A paused match does not persist after a page refresh.

After Lohit is dismissed, the optional Samrat reward uses a simulated ad for this prototype.

## Run locally

Serve the project directory using a local HTTP server. For example, if Python is installed, run `python -m http.server 8000` in this directory and open `http://localhost:8000/` in a browser.

## Publish with GitHub Pages

Upload the game files and the optimized WebP images to the repository root, alongside `index.html` and `app.js`. The original PNG images provide a fallback if an optimized image cannot load. In repository settings, enable **Pages** and select the intended branch and root folder as the source.
