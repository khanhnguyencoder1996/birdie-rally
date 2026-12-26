# birdie-net

Where two players of Birdie Rally find each other: a Cloudflare Worker, one Durable Object per room (`src/index.js`). It hands on what one page sends to the others in the room and tells every page the way round (Cloudflare's TURN). It keeps nothing and cannot read what goes through: the pages seal it (`../src/net.js`).

- Try it here: `npm install`, `npm run dev`, and beside it `node test/turn.mjs` (a small TURN server for tests, `DELAY=35 LOSS=1` makes it far away). `.dev.vars` holds `ORIGINS` and `TURN_TEST`, it stays on this computer.
- Put it on the net: `npx wrangler login`, `npm run deploy`.
- The way round needs a TURN key of the account (dashboard: Realtime, TURN server), given once with `npx wrangler secret put TURN_KEY_ID` and `npx wrangler secret put TURN_KEY_TOKEN`. Without it everything else works, two who cannot reach each other directly then go through the room itself, fifteen poses a second.
