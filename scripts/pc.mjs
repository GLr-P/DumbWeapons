// Pictures of what the owner's PC makes, free and without limit: node --experimental-strip-types scripts/pc.mjs "idea" "idea"...   Needs vite preview on 4199. Into shots/<TAG>*.png. FROM=file.json shows saved answers again.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { create } from '../server/ai.ts'
const used = new Set(), K = fs.readFileSync('../../../Sync/Dumb Weapons AI/key.txt', 'utf8').trim(), TAG = process.env.TAG ?? 'pc', all = process.env.FROM ? JSON.parse(fs.readFileSync(process.env.FROM, 'utf8')) : []
if (!all.length) for (const q of process.argv.slice(2)) { const t = Date.now(); try { const run = async (m) => { const r = await fetch('https://dumbweapons.nanotechservices.workers.dev/helper', { method: 'POST', headers: { Authorization: 'Bearer ' + K }, body: JSON.stringify({ messages: m.messages, model: process.env.MODEL, wait: 110 }) }); used.add(r.headers.get('x-model')); return { response: await r.text() } }; all.push({ q, out: await create(q, run), ms: Date.now() - t }) } catch (e) { all.push({ q, ms: Date.now() - t, err: String(e) }) } }
fs.writeFileSync(`shots/${TAG}.json`, JSON.stringify(all))
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 520 } })
p.on('pageerror', (e) => console.log('ERR', e.message)); await p.goto('http://localhost:4199/?lab'); await p.waitForFunction(() => window.view)
const n = all.length, url = await p.evaluate(async (all) => {
  window.hold = true; document.getElementById('app').innerHTML = ''; const v = window.view, s = document.getElementById('c'), c = document.createElement('canvas'), W = 420, H = 380; c.width = W * 4; c.height = H * Math.ceil(all.length / 4); const x = c.getContext('2d')
  for (const [i, r] of all.entries()) { if (!r.out) continue; v.show(window.clean(window.trim(r.out, r.q), r.q), i % 4); for (let k = 0; k < 110; k++) v.frame(1 / 60); const X = (i % 4) * W, Y = Math.floor(i / 4) * H; x.drawImage(s, s.width * .09, 0, s.width * .9, s.height, X, Y, W, H); x.fillStyle = '#000b'; x.fillRect(X, Y, W, 46); x.fillStyle = '#fff'; x.font = 'bold 17px sans-serif'; x.fillText(r.q, X + 8, Y + 19); x.fillStyle = '#ffd23a'; x.fillText(r.out.name ?? '', X + 8, Y + 39) }
  return c.toDataURL('image/jpeg', .88)
}, all)
fs.writeFileSync(`shots/${TAG}.jpg`, Buffer.from(url.split(',')[1], 'base64')); await b.close()
console.log('made by', ...used); for (const r of all) console.log(r.q, '|', r.ms, 'ms |', r.err ?? `${r.out.name} | ${r.out.line} | ${r.out.kill} | base ${r.out.weapon?.base ?? 'sculpted ' + r.out.weapon?.model?.length} with ${JSON.stringify(r.out.weapon?.with ?? [])} ammo ${r.out.weapon?.ammo} make ${Object.keys(r.out.make ?? {})} ${r.out.weapon?.moves} ${r.out.weapon?.effect}`)
