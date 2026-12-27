// Pictures of fights at chosen moments: node scripts/look.mjs [name] [presets like 0,10] [seed] [seconds,...] [phone or -] [twist,twist or ""] [place]   Needs: npx vite preview --port 4199. Into shots/.
// Robots with their loadout: node scripts/look.mjs name 0,1,2,3 [frames, 150 is the full view] show
import { chromium } from 'playwright-core'
import fs from 'node:fs'
fs.mkdirSync('shots', { recursive: true })
const [name = 'a', ids = '0,10', seed = '5', secs = '0.8,2.5,5,8', phone, tw = '', where = 'stadium'] = process.argv.slice(2)
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: phone === 'phone' ? { width: 390, height: 780 } : { width: 1280, height: 720 } })
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().replace(/[^]*?(ERROR:[^]{0,300})[^]*/, "$1").slice(0, 300)))
await p.goto('http://localhost:4199/?lab'); await p.waitForFunction(() => window.view, null, { timeout: 20000 }); await p.addStyleTag({ content: '#app{display:none}' })
if (secs === 'show') for (const [n, i] of ids.split(',').entries()) { await p.evaluate(([i, n, k9]) => { window.hold = true; const v = window.view; v.show(window.clean(window.PRESETS[i], 'x'), n % 4); for (let k = 0; k < k9; k++) v.frame(1 / 60) }, [+i, n, +(seed)]); await p.screenshot({ path: `shots/${name}${n}.png` }) }
else {
  await p.evaluate(([ids, seed, tw, where]) => { window.hold = true; const v = window.view; v.quiet = true; window.log = []; v.onKill = (i, by, how) => window.log.push(`${v.fight.t.toFixed(1)}s ${i} ${how}`); v.start(ids.map((i) => window.clean(window.PRESETS[i], 'x')), ids.map((_, i) => i), seed, tw, where) }, [ids.split(',').map(Number), +seed, tw.split(',').filter(Boolean), where])
  for (const s of secs.split(',')) { await p.evaluate((s) => { const v = window.view; for (let i = 0; i < 3000 && (s === 'die' ? !v.fight.f.some((f) => f.dead) : s.startsWith('+') ? i < +s * 60 : v.fight.t < +s); i++) v.frame(1 / 60) }, s); await p.screenshot({ path: `shots/${name}-${s}.png` }) }
  console.log(await p.evaluate(() => JSON.stringify({ log: window.log, t: window.view.fight.t, info: window.view.info })))
}
await b.close()
