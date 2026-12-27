// Cloudflare side: the pages, one Durable Object per room, and one that keeps the line to the owner's PC, whose graphics card answers faster than the cloud.
import { DurableObject } from 'cloudflare:workers'
import { Game } from './game.ts'
import { forge, create, type Ai } from './ai.ts'
import type { ToClient, ToServer } from '../shared/net.ts'
type Space = { idFromName(n: string): unknown; get(id: unknown): { fetch(r: Request): Promise<Response> } }
interface Env { AI: Ai; ROOMS: Space; HELPERS: Space; HELPER_KEY?: string; ASSETS: { fetch(r: Request): Promise<Response> }; FAKE_AI?: string }
/** What the owner's PC should use. If it doesn't have it, it takes gemma4:12b. */
const PC_MODEL = 'gemma4:12b'
const IDLE = 30 * 60_000
export class Room extends DurableObject<Env> {
  game: Game | null = null; sockets = new Map<string, WebSocket>(); touched = 0; timer: ReturnType<typeof setInterval> | null = null
  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a websocket', { status: 426 })
    const code = new URL(req.url).pathname.slice(4), [client, ws] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]; (ws as unknown as { accept(): void }).accept()
    const env = this.env as Env
    this.game ??= new Game(code, (t, m) => { const s = this.sockets.get(t); if (s) this.raw(s, m) }, (text) => (env.FAKE_AI ? Promise.reject(new Error('off for tests')) : build(env, text)))
    this.touched = Date.now(); this.timer ??= setInterval(() => this.tick(), 1000); let me = '', n = 0, since = Date.now()
    ws.addEventListener('message', (e) => {
      if (typeof e.data !== 'string' || e.data.length > 1000) return
      if (Date.now() - since > 1000) { since = Date.now(); n = 0 } if (++n > 20) return
      let m: ToServer; try { m = JSON.parse(e.data) } catch { return } if (!m || typeof m !== 'object') return
      if (m.t === 'ping') return this.raw(ws, { t: 'pong' })
      this.touched = Date.now(); const g = this.game; if (!g) return
      if (m.t === 'join') {
        if (me || typeof m.token !== 'string' || m.token.length < 8 || m.token.length > 60) return
        const old = this.sockets.get(m.token); this.sockets.set(m.token, ws); const why = m.watch === true ? g.watch(m.token) : g.join(m.token, m.name, m.look)
        if (why) { this.sockets.delete(m.token); this.raw(ws, { t: 'no', why }); ws.close(4000, why); return }
        me = m.token; if (old && old !== ws) { this.raw(old, { t: 'no', why: 'elsewhere' }); try { old.close(4002, 'elsewhere') } catch { /* gone */ } } return
      }
      if (!me || this.sockets.get(me) !== ws) return
      if (m.t === 'leave') { this.gone(me, ws, true); try { ws.close(1000) } catch { /* gone */ } return }
      g.handle(me, m)
    })
    const bye = () => { if (me) this.gone(me, ws, false) }; ws.addEventListener('close', bye); ws.addEventListener('error', bye)
    return new Response(null, { status: 101, webSocket: client } as ResponseInit)
  }
  raw(ws: WebSocket, m: ToClient) { try { ws.send(JSON.stringify(m)) } catch { /* closing */ } }
  gone(t: string, ws: WebSocket, forGood: boolean) { if (this.sockets.get(t) !== ws) return; this.sockets.delete(t); this.game?.leave(t, forGood) }
  tick() {
    this.game?.tick(); if (this.sockets.size ? Date.now() - this.touched < IDLE : Date.now() - this.touched < 120_000) return
    for (const ws of this.sockets.values()) { this.raw(ws, { t: 'no', why: 'idle' }); try { ws.close(4001, 'idle') } catch { /* gone */ } }
    this.sockets.clear(); if (this.timer) clearInterval(this.timer); this.timer = null; this.game = null
  }
}
/** The owner's PC answers in 2 to 5 seconds and costs nothing, so it goes first. The cloud has a small free amount per day: only when the PC is off, wrong or slow. */
async function build(env: Env, text: string): Promise<unknown> {
  const pc = local(env, text).then((o) => o ?? Promise.reject(new Error('off'))); pc.catch(() => 0)
  const first = await Promise.race([pc.catch(() => null), new Promise<null>((r) => setTimeout(r, 20_000, null))])
  return first ?? Promise.any([pc, forge(env.AI, text)])
}
async function local(env: Env, text: string): Promise<unknown> {
  try {
    const run = async (q: { messages: unknown }) => { const r = await env.HELPERS.get(env.HELPERS.idFromName('pc')).fetch(new Request('https://x/job', { method: 'POST', body: JSON.stringify({ messages: q.messages, model: PC_MODEL }) })); if (!r.ok) throw new Error(await r.text()); return { response: await r.text() } }
    return await create(text, run)
  } catch (e) { console.warn('helper', String(e)) }
  return null
}
/** The PC calls in and waits for work, so nothing on the home network has to be open. */
export class Helper extends DurableObject<Env> {
  ws: WebSocket | null = null; heard = 0; n = 0; last: object = {}; since = 0; used = ''; jobs = new Map<number, (s: string | null) => void>()
  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') === 'websocket') {
      const [client, ws] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]; (ws as unknown as { accept(): void }).accept(); try { this.ws?.close(4002, 'replaced') } catch { /* gone */ } this.ws = ws; this.heard = this.since = Date.now()
      ws.addEventListener('message', (e) => { this.heard = Date.now(); if (typeof e.data !== 'string' || e.data.length > 40_000) return; try { const m = JSON.parse(e.data) as { id?: number; text?: string; model?: string }; if (typeof m.model === 'string') this.used = m.model.slice(0, 40); if (typeof m.id === 'number') this.jobs.get(m.id)?.(typeof m.text === 'string' && m.text ? m.text : null) } catch { /* not ours */ } })
      const bye = () => { if (this.ws !== ws) return; this.ws = null; for (const f of this.jobs.values()) f(null) }; ws.addEventListener('close', bye); ws.addEventListener('error', bye)
      return new Response(null, { status: 101, webSocket: client } as ResponseInit)
    }
    if (req.method === 'GET') return Response.json({ on: !!this.ws && Date.now() - this.heard < 50_000, since: this.since && new Date(this.since).toISOString(), heard: this.heard && new Date(this.heard).toISOString(), jobs: this.n, last: this.last })
    // It says hello every 20 seconds. No hello: the PC is asleep or off.
    if (!this.ws || Date.now() - this.heard > 50_000) return new Response('off', { status: 503 })
    const id = ++this.n, from = Date.now(), q = JSON.parse(await req.text()) as { messages: unknown; model?: string; wait?: number } | unknown[], { messages, model, wait = 25 } = Array.isArray(q) ? { messages: q } : q; this.used = ''
    const text = await new Promise<string | null>((done) => { const t = setTimeout(() => done(null), Math.min(120, Number(wait) || 25) * 1000); this.jobs.set(id, (s) => { clearTimeout(t); done(s) }); try { this.ws!.send(JSON.stringify({ id, messages, model })) } catch { clearTimeout(t); done(null) } }); this.jobs.delete(id); this.last = { at: new Date(from).toISOString(), ms: Date.now() - from, model: this.used, size: text?.length ?? 0, text: text?.slice(0, 1500) ?? null }
    return text ? new Response(text, { headers: { 'x-model': this.used || 'old helper' } }) : new Response('no answer', { status: 503 })
  }
}
export default { async fetch(req: Request, env: Env): Promise<Response> {
  const u = new URL(req.url)
  if (u.pathname.startsWith('/ws/')) { const code = u.pathname.slice(4); if (!/^[A-Z]{4}$/.test(code)) return new Response('Bad room', { status: 400 }); const from = req.headers.get('Origin'); if (from && new URL(from).host !== u.host) return new Response('No', { status: 403 }); return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req) }
  if (u.pathname === '/helper') { if (!env.HELPER_KEY || req.headers.get('Authorization') !== `Bearer ${env.HELPER_KEY}`) return new Response('No', { status: 403 }); return env.HELPERS.get(env.HELPERS.idFromName('pc')).fetch(req) }
  return env.ASSETS.fetch(req)
} }
