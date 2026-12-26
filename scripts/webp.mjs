// node scripts/webp.mjs in.png out.webp width
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const [i, o, w] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage()
const u = await p.evaluate(async ([s, w]) => { const m = new Image(); m.src = s; await m.decode(); const c = document.createElement('canvas'); c.width = w; c.height = Math.round((m.height * w) / m.width); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); return c.toDataURL('image/webp', 0.86) }, ['data:image/png;base64,' + fs.readFileSync(i).toString('base64'), +w]); fs.writeFileSync(o, Buffer.from(u.split(',')[1], 'base64')); await b.close()
