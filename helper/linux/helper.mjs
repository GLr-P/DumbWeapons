// Dumb Weapons AI helper for a Linux server: connects out to the game, waits for weapon ideas, answers through Ollama. Nothing connects in.
import fs from 'node:fs'
const { SERVER = 'wss://dumbweapons.nanotechservices.workers.dev/helper?who=server', OLLAMA = 'http://ollama:11434', MODEL = 'gemma4:e2b-it-qat', KEY_FILE = '/key.txt' } = process.env
const note = (t) => console.log(new Date().toISOString().slice(0, 19), t)
async function answer(messages) {
  const r = await fetch(OLLAMA + '/api/chat', { method: 'POST', signal: AbortSignal.timeout(115_000), body: JSON.stringify({ model: MODEL, messages, stream: false, think: false, format: 'json', keep_alive: '10m', options: { temperature: 0.6, num_ctx: 2048, num_predict: 300 } }) })
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`); return (await r.json()).message.content
}
let wait = 3
function connect() {
  const ws = new WebSocket(SERVER, { headers: { Authorization: 'Bearer ' + fs.readFileSync(KEY_FILE, 'utf8').trim() } }); let t, busy = Promise.resolve(), over = false
  const hello = () => ws.send(JSON.stringify({ hello: 1, model: MODEL }))
  ws.onopen = () => { note('connected'); wait = 3; hello(); t = setInterval(hello, 20_000) }
  // One at a time: a processor has no room for more.
  ws.onmessage = (e) => { const job = JSON.parse(e.data); busy = busy.then(async () => { const from = Date.now(); let text = ''; try { text = await answer(job.messages); note(`made one in ${((Date.now() - from) / 1000).toFixed(1)} s with ${MODEL}`) } catch (x) { note('Ollama: ' + x.message) } if (ws.readyState === 1) ws.send(JSON.stringify({ id: job.id, text, model: MODEL })) }) }
  const again = () => { if (over) return; over = true; clearInterval(t); note('no connection'); setTimeout(connect, wait * 1000); wait = Math.min(60, wait * 2) }; ws.onclose = again; ws.onerror = again
}
connect()
