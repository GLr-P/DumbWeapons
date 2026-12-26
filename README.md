# Dumb Weapons

Type a weapon, shield, armor, pet, spell or all of them. An AI builds it in 3D and decides how it fights. Then your battle robots settle it: ragdolls, blood and a shredder pit. 2 to 4 players, in the browser, on PC or phone.

**Play: https://dumbweapons.nanotechservices.workers.dev**

![Dumb Weapons](public/card.png)

- Make a room and send the link, share one device, or play alone against a house robot.
- Before every round everyone votes for one of five twists (one leg, a vacuum with saw blades, falling anvils...). They pile up until the match ends.
- You only pick the gear. The robots fight on their own.
- First to 3 rounds wins.

Cartoon gore: heads, arms and legs come off.

## Run it yourself

Needs Node and a free Cloudflare account (the AI runs on Workers AI). `npm install`, `npx wrangler login`, `npm run dev`, then open http://localhost:5199.

Optional: `helper/` lets a PC with a good graphics card make the weapons through [Ollama](https://ollama.com) instead of the cloud.

License: GPL-3.0
