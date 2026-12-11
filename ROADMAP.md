# Development roadmap

## 0.2 · Bedroom retail playtest

The playable loop covers funding a shop, buying five-unit inventory lots, adjusting prices, running ads, receiving orders, packing them, and shipping for payment. Daily bills and needs add pressure. The first career milestone is five shipped orders.

The renderer and browser input live in `slice/room.js` and `slice/main.js`. The state transitions live in `slice/simulation.js` and accept an injected random source for tests. Saves have an explicit version. Use migration tests when adding a new save schema.

## 0.3 · Immersion and office progression

The current playtest adds task animation, an improved bedroom, tap navigation, and a full-screen HUD. It introduces supplier lead times, multiple products, daily shipping bonuses, and an office joined to the starter room. The first 3D release is archived under `/playtest/versions/0.2.0/`. The annualized financial model and staff systems are future work.

## Next · Progression and repeat play

- Verify controls, battery use, and frame pacing on physical iPhones. Tune demand, pricing, living costs, and onboarding from playtests.
- Tune the first office upgrade and test whether additional workspace should affect packing throughput.
- Add hiring with wages and individual skills. Give the first employee a packing or shipping role.
- Add multiple products, supplier lead times, variable demand, competitors, and operating reports.
- Improve character animation and room detail. Add distinct sounds for packing, shipping, and incoming orders.

## Expansion · World and corporate operations

- Model industries with their own goods, production inputs, and fulfillment rules. Keep accounts and scheduling shared.
- Use location data to expand from the bedroom to explorable neighborhoods, then offices, stores, warehouses, and factories.
- Add employee personalities, supply chains, logistics, property ownership, acquisitions, and corporate management as the single-player economy supports them.
- Evaluate an iOS distribution path after device performance and touch UX are established. Add accessible controls and robust save migrations before release.

## Online play and monetization

- Keep solo progression playable offline. Before adding competition, define authoritative server-side results and a policy for which runs qualify for leaderboards.
- Evaluate asynchronous competition first. Consider synchronous multiplayer only after the solo economy and server validation are stable.
- Evaluate a paid game, expansions, or cosmetics. Keep paid content free of competitive advantages.
