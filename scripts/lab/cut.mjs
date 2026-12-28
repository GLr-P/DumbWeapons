// How pictures are cut out and measured, without a browser: node --experimental-strip-types scripts/lab/cut.mjs a.jpg b.jpg
import fs from 'node:fs'
import { cut, measure } from '../../shared/cut.ts'
for (const f of process.argv.slice(2)) { const b = new Uint8Array(fs.readFileSync(f)); try { const t = performance.now(), c = cut(b), ms = performance.now() - t, aims = process.env.AIMS === '1', m = measure(c, 'x', aims, 5); console.log(f, ms.toFixed(1) + ' ms', 'key', c.key.map((x) => x.toFixed(2)).join(), 'box', c.box.join(), 'hand', m.pic.at.join(), 'scale', m.pic.s, 'reach', m.reach, 'boxes', m.pic.solid.length)
  if (process.env.SHOW) for (let y = 0; y < c.n; y += 2) console.log(Array.from({ length: c.n }, (_, x) => (Math.floor(m.pic.at[0]) === x && Math.abs(m.pic.at[1] - y) < 1 ? 'X' : ' #+'[c.on[y * c.n + x]])).join('')) } catch (e) { console.log(f, String(e)) } }
