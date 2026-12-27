// Every head, body, finish and face in one picture: node scripts/robots.mjs   Needs: npx vite preview --port 4199. Into shots/robots.png.
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } })
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().replace(/[^]*?(ERROR:[^]{0,300})[^]*/, "$1").slice(0, 300)))
await p.goto('http://localhost:4199/?lab'); await p.waitForFunction(() => window.view, null, { timeout: 20000 })
const url = await p.evaluate(async () => {
  window.hold = true; const v = window.view, w = { ...window.clean(window.PRESETS[0], 'x'), armor: null, pet: null, spell: null, off: null }, c = document.createElement('canvas'), W = 270, H = 330; c.width = W * 6; c.height = H * 2; const x = c.getContext('2d'), s = document.getElementById('c')
  for (let i = 0; i < 12; i++) { v.dress(w, { paint: i, light: i % 7, head: i, body: i % 4, face: i % 8, skin: i % 8, dance: i % 6 }, i, i % 2 === 1); for (let k = 0; k < 40; k++) v.frame(1 / 60); const k = s.height / 720; x.drawImage(s, 632 * k + (s.width - 1280 * k) / 2, 80 * k, 400 * k, 489 * k, (i % 6) * W, Math.floor(i / 6) * H, W, H) }
  return c.toDataURL('image/jpeg', 0.9)
})
await (await import('node:fs')).promises.writeFile('shots/robots.jpg', Buffer.from(url.split(',')[1], 'base64')); await b.close()
