# Development roadmap

## 0.2 · Bedroom retail playtest

The playable loop covers funding a shop, buying five-unit inventory lots, adjusting prices, running ads, receiving orders, packing them, and shipping for payment. Daily bills and needs add pressure. The first career milestone is five shipped orders.

The renderer and browser input live in `slice/room.js` and `slice/main.js`. The state transitions live in `slice/simulation.js` and accept an injected random source for tests. Saves have an explicit version. Use migration tests when adding a new save schema.

## 0.3 · Immersion and office progression

This release added task animation, an improved bedroom, tap navigation, and a full-screen HUD. It introduces supplier lead times, multiple products, daily shipping bonuses, and an office joined to the starter room. The first 3D release is archived under `/playtest/versions/0.2.0/`. The annualized financial model and staff systems are future work.

## 0.4 · The Entrepreneur’s World

E-commerce and real estate agency are playable. Start either with $500, establish the other in the career menu, and visit both locations. The shared clock continues generating shop demand when the player visits the agency. Survival actions and recurring personal expenses were removed.

`slice/careers.js` defines the career registry, `slice/agency.js` owns agency state transitions, and `slice/economy.js` handles market conditions and shared cash accounting. This release uses one fictional region and models competitor exits, recoveries, and growth as market cycles. Credit is revolving and the finance screen uses a cash basis. Assets are built in project code.

## 0.6 · First Mile

The e-commerce art and interaction overhaul replaces the bedroom with a street-facing fulfillment studio. `slice/storefront.js` builds the commercial lot, `slice/assets.js` loads textured geometry and blends skeletal clips, and `slice/room.js` owns the shared input, cameras, and venue switching. The real estate simulation is retained.

Courier arrival and pickups reflect actual stock deliveries and shipments. Pedestrians and traffic are local scene activity, and the visible annex assistant performs a work animation when parcels are ready. Scheduling, staffing and inventory accounting still belong to the existing simulation. The phone surfaces the current shift’s recent notices and contacts. Ambient audio and feedback are synthesized locally.

## 0.6.1 · Loading bay

E-commerce dispatch now has a physical handoff. The saved order identifier reserves the parcel until the player reaches the loading bay and hands it to the carrier. Signed-in services are unnecessary. Scene motion for the booked pickup follows real time, independently of the simulation clock.

## 0.7 · Build Your Team

First Mile supports three employees after expansion, with two packing stations, one loading bay, and a shared service computer. `slice/team.js` handles assignments, scheduling and pay. `slice/team-scene.js` directs animated employees to their physical workstations. Work uses the shared simulation clock, including when the owner visits the agency. Progress stops when the game is closed or the clock is paused. Manual and automated dispatch use the same settlement and reservation rules.

Managers can set a fulfillment queue and brief unassigned colleagues. Marketing, price decisions and company-wide management remain with the player. Agency employee workflows are future work.

## 0.8 · Bring the World to Life

Three.js remains the renderer. The room has HDR reflections, textured floor and metal surfaces, GLB fittings, and animated shop equipment. `slice/pose.js` layers task-specific joint targets over authored skeletal clips. `slice/studio-motion.js` animates props from storefront and workforce state, and `slice/foley.js` adds local audio cues.

The visual overhaul keeps the existing team, careers and financial rules. Records captured at mobile sizes show the real gameplay frames. Remaining work includes physical iPhone frame pacing, unique authored motion for each task, and a wider range of non-player interactions.

## Next · Feel and device performance

- Retarget task-specific clips for scanning, sealing, shelving and hand-offs. Add varied NPC appearances and richer street paths.
- Profile iPhone frame pacing, GPU memory and thermal performance at long-session durations. Add adjustable visual quality if device measurements warrant it.
- Add more ambient sound layers, deeper delivery timing, and distinct employee task clips.

## Later · Industry depth and workforce

- Build original playable loops for contracting, retail, coffee shops, and property investment. Keep their selection entries labeled while in development.
- Expand staffing into agency and additional industries. Add deeper company and equipment accounting and portfolio-wide management.
- Expand from one region to multiple markets. Make rivals autonomous, add richer market shocks, and flesh out acquisition and property financing models.
- Improve physical activity in business locations, including deliveries, staff, customer queues, and industry-specific facilities.
- Continue testing iPhone touch controls, battery use, and frame pacing on device.

## Expansion · World and corporate operations

- Model industries with their own goods, production inputs, and fulfillment rules. Keep accounts and scheduling shared.
- Use location data to expand from the bedroom to explorable neighborhoods, then offices, stores, warehouses, and factories.
- Add employee personalities, supply chains, logistics, property ownership, acquisitions, and corporate management as the single-player economy supports them.
- Evaluate an iOS distribution path after device performance and touch UX are established. Add accessible controls and robust save migrations before release.

## Online play and monetization

- Keep solo progression playable offline. Before adding competition, define authoritative server-side results and a policy for which runs qualify for leaderboards.
- Evaluate asynchronous competition first. Consider synchronous multiplayer only after the solo economy and server validation are stable.
- Evaluate a paid game, expansions, or cosmetics. Keep paid content free of competitive advantages.
