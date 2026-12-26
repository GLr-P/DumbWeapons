# Dumb Weapons (code)

2 to 4 players type a weapon, an AI builds it, and test dummies fight with it on their own. TypeScript 7, Vite, Preact, Three.js, Rapier, one Cloudflare Worker. Status and decisions: `../ABOUTME.md`.

## Commands
- `npm run dev`: build, then `wrangler dev` on port 5199 (needs the wrangler login for the AI). `npm test`, `npm run typecheck`, `npm run ship` (build, tests, deploy; a deploy restarts all rooms).
- `node scripts/e2e.mjs [address] ["idea 1"] ["idea 2"]`: two players in real Chrome, compares both screens, fails on console errors.
- `node scripts/fights.mjs [fights] [players]`: fight length, wins per weapon, ways to die, without drawing. Run after changing numbers in `sim.ts` or `weapon.ts`.
- `node scripts/look.mjs name 0,10 seed 2,die,+0.5 [phone]`: pictures of a fight with preset weapons (needs `npx vite preview --port 4199`). `scripts/sheet.mjs` puts pictures side by side. `scripts/pictures.mjs` remakes the icon and link card.
- AI lab: `npx wrangler dev -c scripts/lab/wrangler.toml --port 5200`, then `node scripts/weapons.mjs "idea"` (pictures) or `node scripts/lab/try.mjs model "idea"` (compare models).

## Where things are
- `shared/sim.ts`: the fight. Rapier (deterministic build) + own muscles that turn each body towards a pose. Emits events (`Ev`), never draws.
- `shared/weapon.ts`: `clean()` turns any AI answer into a usable weapon (sizes, floating parts, balance). `presets.ts`: 12 ready-made ones.
- `server/ai.ts`: prompt and model. `game.ts`: room logic, tested without Cloudflare. `worker.ts`: Cloudflare side, plus `Helper`, the line to the owner's PC.
- `helper/`: runs on a PC with a good graphics card. Connects out to `/helper` with a key, answers through Ollama. If it is off, slow (14 s) or wrong, the cloud model answers.
- `src/render/`: `view.ts` (events to gore, slow motion, camera), `models.ts` (dummies, weapon shapes), `stuff.ts` (one material: blood, burns, frost), `gore.ts`, `chamber.ts`, `post.ts` (glow, automatic detail).

## Rules
- Every screen simulates the fight itself, so `sim.ts` may only use + - * / and Math.sqrt/abs/min/max/floor. No Math.sin, no Math.random, no time, and nothing from the drawing side may change it.
- A new weapon shape goes in `SHAPES` (weapon.ts), `FORMS` (models.ts) and the prompt (ai.ts).
- `HELPER_KEY` is a Worker secret; locally in `.dev.vars` (ignored by git). Never commit it.
- Anything added per fight in `view.ts` must be freed in `end()`.
