// Puts pictures side by side: node scripts/sheet.mjs out.png a.png b.png ...
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const [out, ...f] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage({ viewport: { width: 1600, height: 900 } })
await p.setContent(`<body style="margin:0;background:#222;align-content:start;display:grid;grid-template-columns:repeat(${f.length > 4 ? 3 : 2},1fr);gap:4px">${f.map((x) => `<img style="width:100%" src="data:image/png;base64,${fs.readFileSync(x).toString('base64')}">`).join('')}`); await p.screenshot({ path: out, fullPage: true }); await b.close()
