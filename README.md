# bum-to-billionaire
Bum to Billionaire is an immersive business and life simulation tycoon game. Start with just $500, build a business from your bedroom, hire employees, develop products, manage finances, overcome real-world challenges, and grow into a billion-dollar corporate empire. Every decision matters, and success is never guaranteed.

## 3D bedroom playtest

The original prototype is at `/`. Open `/slice/` for the Three.js playtest.

- Install dependencies with `npm ci` and start the dev server with `npm run dev`.
- Run the simulation tests with `npm test` and build both routes with `npm run build`.
- To run the mobile Chromium smoke test, start the production preview with `npm run preview -- --port 3000 --strictPort`, install Playwright Chromium with `npx playwright install chromium` or set `CHROMIUM_PATH` to a compatible installed Chromium, then run `node scripts/playtest.mjs`.
- Use the joystick or WASD/arrow keys to walk. Approach an object and tap Interact or press E. Use the camera arrows to rotate.
- Start at the laptop. Invest $100 in Bank, buy inventory in Store, and optionally run ads. Use **Wait 2 hours** in the career menu to advance demand. Pack at the desk and ship at the shelf.
- The 3D career saves locally in the browser under its own versioned key. A browser profile, device, or origin change starts a separate career.

Room geometry, textures, character, and sound cues are generated in project code. The game uses system fonts and the MIT-licensed Three.js runtime.

See [Roadmap](ROADMAP.md) and [Changelog](CHANGELOG.md).

The public build is at [GitHub Pages /playtest/](https://ewhonnen.github.io/bum-to-billionaire/playtest/). The [0.2 playtest archive](https://ewhonnen.github.io/bum-to-billionaire/playtest/versions/0.2.0/) keeps its original save key. The [0.3 playtest archive](https://ewhonnen.github.io/bum-to-billionaire/playtest/versions/0.3.0/) also keeps its own save key. Version 0.4 imports the newest available older career and writes to a separate key.

Tap furniture to walk over and interact. The objective button guides the first sale, and the joystick and keyboard remain available. Drag horizontally or use the camera buttons to rotate. Use + and − to adjust zoom. The Property app lists the office requirements and lease. Furniture, characters, environment textures, and audio are made in code for the game.


## The Entrepreneur’s World

Choose e-commerce or real estate agency at the start. The other career cards are in development. In e-commerce, run the store from the laptop and walk to the packing desk and shelf to fulfill orders. As an agent, sign a listing, network for free or advertise, host a showing, and negotiate at the closing table. Open another venture and travel between locations from the career menu.

The finance panel tracks cash-basis activity since 0.4, credit and an indicative valuation. Economy changes follow the shared simulation clock. The real estate career uses fictional listings, prices, and broker terms. Tests cover business rules independently of the renderer and smoke-test both venues with touch input.


## First Mile playtest

Version 0.6 puts the e-commerce career in a textured street-facing studio. A supplier or carrier call on the phone routes the player to the relevant station. The clock supports pause, normal and 3× speed. Agency retains its existing deal loop and locations.

First Mile imports the most recent earlier save in the same browser once, then writes to a release-specific key. Previous versions remain available at `/playtest/versions/`. See [asset licenses](ASSET-LICENSES.md) for all third-party art and [mobile gameplay captures](docs/playtests/0.6/README.md) for the inspected renders.

Run `node scripts/capture.mjs` against a running preview for an iPhone-sized screenshot pass. Use `PLAYTEST_URL`, `CAPTURE_DIR` and `CAPTURE_PREFIX` to select the build and output path.


For dispatch in 0.6.1, tap an order objective to pack it at the workbench. Collect the parcel from the shelf to call the carrier. Walk to the loading bay, wait for the green signal, and hand over the parcel to receive payment. Save reload preserves a booked pickup and restarts the carrier approach.


## Build Your Team

Open **Team** from the lower-left HUD. Interview a candidate, hire them, and add a task in **Roster**. To automate the full retail loop with one person, add repeating **Pack orders** and **Dispatch parcels** and put dispatch first. The worker takes the first available job. Shift wages accrue even when the queue is empty and are deducted at shift end. The annex adds two employee slots and a second packing bench.

Use the Team panel to change a shift after pay has settled, book a training session, promote an experienced worker, or dismiss a hire and settle wages. Supervisors and managers can run fulfillment. A manager can also assign default queues to idle colleagues.

Run `node scripts/team-playtest.mjs` with a running preview to verify the team flow on a simulated iPhone. Use `CAPTURE_DIR` to save hiring, packing and payroll screenshots. [See the captured workflow](docs/playtests/0.7/README.md).

The [0.6.1 First Mile build](https://ewhonnen.github.io/bum-to-billionaire/playtest/versions/0.6.1/) remains playable with its original save key.


## Bring the World to Life

Version 0.8 adds blended character motion, a sliding entrance, an orders terminal, and a packing conveyor to First Mile. Push the joystick to its edge or hold Shift while moving to run. Autosaves from 0.7 import into their own key. [Playtest comparisons and recordings](https://ewhonnen.github.io/bum-to-billionaire/playtest/gallery/0.8/) show a matched employee packing and courier handoff.

To record the same workflow, run `node scripts/record-world.mjs` against the preview. Set `CAPTURE_DIR` for output. Run `ffmpeg -f concat -safe 0 -i frames.txt -vf fps=24 -pix_fmt yuv420p -movflags +faststart handoff.mp4` in that directory to make an MP4 from the captured gameplay frames.
