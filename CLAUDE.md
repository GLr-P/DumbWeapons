# Dumb Weapons (code)

2 to 4 players type a weapon, an AI builds it, and battle robots fight with it on their own. TypeScript 7, Vite, Preact, Three.js, Rapier, one Cloudflare Worker. Status and decisions: `../ABOUTME.md`.

## Commands
- `npm run dev`: build, then `wrangler dev` on port 5199 (needs the wrangler login for the AI). `npm test`, `npm run typecheck`, `npm run ship` (build, tests, deploy; a deploy restarts all rooms).
- `node scripts/e2e.mjs [address] ["idea 1"] ["idea 2"]`: PC, phone and TV screen in real Chrome, compares all three, fails on console errors. Takes 1 to 3 minutes; cutting it off early looks like a page crash (0xc0000005), which cost hours once.
- `node scripts/fights.mjs [fights] [players]`: fight length, wins per weapon, ways to die, without drawing. Run after changing numbers in `sim.ts` or `weapon.ts`.
- `node scripts/look.mjs name 0,10 seed 2,die,+0.5 [phone]`: pictures of a fight with preset weapons (needs `npx vite preview --port 4199`). `scripts/sheet.mjs` puts pictures side by side. `scripts/pictures.mjs` remakes the icon and link card.
- `node scripts/fights.mjs 1 2 each`: how long fights last with each twist. `node scripts/leak.mjs`: many fights in one page, shows if anything is left behind. `look.mjs name 0,1,2,3 150 show`: robots with their loadout; then come twists and a place (`- roomba,dark lake`, `""` for no twist). `fights.mjs 1 2 places`: length per place. `robots.mjs`: 12 robots in one picture.
- `node --experimental-strip-types scripts/pc.mjs "idea"`: pictures of what the PC makes, free (FROM=file shows saved answers again). `node scripts/speed.mjs pc lake`: where a frame's time goes; another game tab open makes it useless.
- AI lab: `npx wrangler dev -c scripts/lab/wrangler.toml --port 5200`, then `node scripts/weapons.mjs "idea"` (pictures) or `node scripts/lab/try.mjs model "idea"` (compare models).

- `node scripts/fights.mjs moves 0/4` (to 3/4, at the same time): wins of every attack and personality against the same opponents. `node scripts/speed.mjs [phone]`: draw calls and time per frame.

## Where things are
- `shared/sim.ts`: the fight. Rapier (deterministic build) + own muscles that turn each body towards a pose. Emits events (`Ev`), never draws.
- `shared/kit.ts`: the parts box: about 175 ready models (animals, things), 29 weapon types, shields, hats, things for the back. The AI names models and where they go; `assemble()` in `weapon.ts` puts them together. Its other form, loose `parts`, still works.
- `shared/weapon.ts`: `clean()` turns any AI answer into a usable weapon (sizes, floating parts, balance). A loadout is a weapon plus optional `off` (shield or second weapon), `armor`, `pet`, `spell`; every extra costs some damage. `moves` is a combo of 23 attacks, `temper` one of 6 personalities (`DO` and `TEMPER` in `sim.ts` hold the numbers). `presets.ts`: 16 ready-made ones. The AI can also sculpt its own object (`model`: `lathe`, `cut`, `tubing` and plain shapes, `sculpted()`); `trim()` drops extras nobody typed. `twists.ts`: names of the 39 twists, `good` marks boons (a deal has 2 or 3); what they do is in `sim.ts` (`furnish`, `room`, and `this.tw` checks).
- `shared/modes.ts`: 7 game modes and the themes. In a fight: `this.mode`, `team`, `boss`, `game()` in `sim.ts` (ring, bomb), drawn in `props.ts` (`modes`, `game`). In a room: `rules()` in `game.ts` picks one per round (`choice` is what the host chose, 'mix' by default: round 1 classic, then everything that fits the player count). Winners are always a team: use `fight.won(i)`. Tests: `test/modes.test.ts`.
- `shared/places.ts`: 8 places (size, gravity, grip, room or platform), drawn in `src/render/places.ts`; hazards in `sim.ts` (`hazards`). `shared/look.ts`: a player's robot (head, body, face, finish, colors, dance), chosen in `src/builder.tsx`, saved on the device.
- Phases: lobby, pick (vote on 5 twists), type, forge, fight, over. One twist per round, the next one replaces it.
- `src/tv.tsx`: the big screen, `/?tv` or `/?tv=CODE`. It joins as a watcher (`watch` in `game.ts`): no seat, sees every state. While it has sound, the game window in the same browser is silent and draws less (BroadcastChannel).
- `server/ai.ts`: prompts and models. Every weapon is made from scratch (owner, 2026-12-26: no premade parts): `create()` asks for an idea (`IDEA`), then a drawing (`DRAW`), with `refs()` showing how real things from the box are built, as measurements only. The owner's PC goes first; the cloud (Gemma with `create()`, then Qwen with `SYSTEM`) only when the PC is off, wrong or over 20 s. 10,000 free neurons a day: about 60 and 440 each. `words.ts`: no AI at all, builds from the typed words, never a random weapon. `game.ts`: room logic, tested without Cloudflare. `worker.ts`: Cloudflare side, plus `Helper`, the line to the owner's PC.
- AI status: `State.ai` (which AIs are on, asked by `look()` in `worker.ts` every 10 s) and `State.by` (who makes each weapon, from `say` in `build()`): lobby list, waiting screens, weapon card. Order: desktop, cloud, home server. `helper/linux/`: the same helper for nanoserver (Docker, line `/helper?who=server`), one job at a time; it only writes name, joke and attacks (`quick()` in `ai.ts`), the shape comes from `words.ts`, because a small model can't draw; with it at work a round waits up to 110 s.
- `helper/`: runs on a PC with a good graphics card. Connects out to `/helper` with a key, answers through Ollama. If it is off, slow or wrong, the cloud model answers.
- `src/render/`: `view.ts` (events to gore, slow motion, camera), `models.ts` (shapes), `robot.ts` (robots from a `Look`, armor plates, faces), `spells.ts` (runes, black holes, beams), `props.ts` (vacuum, mines, anvils, furniture, balls, saws), `stuff.ts` (one material: blood, burns, frost), `gore.ts`, `chamber.ts` (arena: `paint()` draws the platform and barrier surfaces once into textures, `mirror()` the floor's shine), `post.ts` (glow, automatic detail).

## Rules
- `keep()` in `sim.ts` holds every piece inside the walls and under 4.6 m; anything new that moves goes through it. Playback speed is `PACE` in `view.ts`.
- Drawing is limited to 60 a second (`main.tsx`); detail starts lower on built-in graphics and adapts both ways (`post.ts`).
- Every screen simulates the fight itself, so `sim.ts` may only use + - * / and Math.sqrt/abs/min/max/floor. No Math.sin, no Math.random, no time, and nothing from the drawing side may change it.
- A new twist goes in `twists.ts`, `sim.ts` and `src/icons.tsx`.
- A new place goes in `places.ts` (shared and render: `GROUND` plus a method with its id) and `sim.ts` if it has hazards.
- Slow motion and freezes only for huge hits and the last kill (owner, 2026-12-26).
- A new model goes in `THINGS` or `ANIMALS` (kit.ts), the prompt lists them by itself; look at it with `node scripts/kit.mjs`. A new attack: `ATTACKS` (weapon.ts), `MOVES` and `DO` (sim.ts), the prompt.
- A new weapon shape goes in `SHAPES` (weapon.ts), `FORMS` (models.ts) and the prompt (ai.ts).
- `HELPER_KEY` is a Worker secret; locally in `.dev.vars` (ignored by git). Never commit it.
- Anything added per fight in `view.ts` must be freed in `end()`.
