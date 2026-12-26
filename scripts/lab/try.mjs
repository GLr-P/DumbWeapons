// node scripts/lab/try.mjs model[,model] "idea" "idea" ...   Saves answers to shots/lab.json
import fs from 'node:fs'
const [ms, ...q] = process.argv.slice(2); fs.mkdirSync('shots', { recursive: true })
const jobs = ms.split(',').flatMap((m) => q.map((t) => ({ m, t })))
const all = await Promise.all(jobs.map(async ({ m, t }) => { const r = await fetch(`http://localhost:5200/?m=${encodeURIComponent(m)}&q=${encodeURIComponent(t)}`, { signal: AbortSignal.timeout(55000) }).then((r) => r.json()).catch((e) => ({ err: String(e) })); const o = r.out ?? {}; console.log(`${m.split('/').pop()} | ${t} | ${r.ms}ms in ${r.usage?.prompt_tokens} out ${r.usage?.completion_tokens} | ${r.err ? 'ERR ' + r.err.slice(0, 200) + ' ' + (r.raw ?? '').slice(0, 200) : `${o.name} — ${o.line} | ${o.parts?.length} parts ${o.style}/${o.effect} w${o.weight} s${o.sharp} idea ${o.idea}`}`); return { m, t, ...r } }))
fs.writeFileSync('shots/lab.json', JSON.stringify(all))
