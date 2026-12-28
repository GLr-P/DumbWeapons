// Cloudflare side: the pages, one Durable Object per room, and one that keeps the line to the owner's PC, whose graphics card answers faster than the cloud.
import { DurableObject } from 'cloudflare:workers'
import { Game, type Art } from './game.ts'
import { aimed, create, described, forge, quick, MODEL, type Ai, type Seen } from './ai.ts'
import { paint, PAINTER } from './paint.ts'
import { cut, measure } from '../shared/cut.ts'
import type { Maker, ToClient, ToServer } from '../shared/net.ts'
type Space = { idFromName(n: string): unknown; get(id: unknown): { fetch(r: Request): Promise<Response> } }
interface Env { AI: Ai; ROOMS: Space; HELPERS: Space; HELPER_KEY?: string; ASSETS: { fetch(r: Request): Promise<Response> }; FAKE_AI?: string; NO_PAINT?: string }
/** What the owner's PC should use. If it doesn't have it, it takes gemma4:12b. */
const PC_MODEL = 'gemma4:12b'
const at = (env: Env, id: string) => env.HELPERS.get(env.HELPERS.idFromName(id))
const IDLE = 30 * 60_000
/** A picture costs 104 of the 10,000 free neurons a day, so one room can't use them all up. It usually takes 2 to 4 s; after this long the weapon is drawn instead. */
const PICS = 40, PIC_MS = 9000
export class Room extends DurableObject<Env> {
  game: Game | null = null; sockets = new Map<string, WebSocket>(); touched = 0; timer: ReturnType<typeof setInterval> | null = null
  /** Pictures of this round's weapons, only in memory: gone with the round, or with the room. */
  pics = new Map<string, { jpeg: Uint8Array; at: number }>(); painted = 0
  private paint: Seen = (look, aims) => Promise.race([this.picture(look, aims), new Promise<null>((r) => setTimeout(r, PIC_MS, null))])
  private async picture(look: string, aims: boolean): Promise<Art | null> {
    const env = this.env as Env; if (env.NO_PAINT || this.painted >= PICS || this.game?.ai.some((a) => a.id === 'cloud' && !a.on)) return null; this.painted++
    try { const jpeg = await paint(env.AI, look, aims), c = cut(jpeg); measure(c, '', aims, 5); return { by: 'cloud ' + PAINTER.split('/').pop(), fit: (weight) => { const id = crypto.randomUUID().replaceAll('-', ''), m = measure(c, id, aims, weight); this.pics.set(id, { jpeg, at: Date.now() }); return m } } }
    catch (e) { console.warn('paint', String(e)); if (/neurons|4006/i.test(String(e))) void out(env); return null }
  }
  async fetch(req: Request): Promise<Response> {
    const pic = new URL(req.url).pathname.match(/^\/pic\/[A-Z]{4}\/([0-9a-f]{32})$/); if (pic) { const p = this.pics.get(pic[1]); return p ? new Response(p.jpeg as unknown as BodyInit, { headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=600' } }) : new Response('No picture', { status: 404 }) }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a websocket', { status: 426 })
    const code = new URL(req.url).pathname.slice(4), [client, ws] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]; (ws as unknown as { accept(): void }).accept()
    const env = this.env as Env
    this.game ??= new Game(code, (t, m) => { const s = this.sockets.get(t); if (s) this.raw(s, m) }, (text, say) => (env.FAKE_AI ? Promise.reject(new Error('off for tests')) : build(env, text, say, this.paint)))
    this.touched = Date.now(); this.timer ??= setInterval(() => this.tick(), 1000); void this.look(); let me = '', n = 0, since = Date.now()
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
  /** Which AIs are there right now. */
  seen = 0
  async look() {
    if (Date.now() - this.seen < 10_000) return; this.seen = Date.now(); const env = this.env as Env, l = await Promise.all((['pc', 'cloud', 'server'] as const).map(async (id): Promise<Maker> => { try { const o = await (await at(env, id).fetch(new Request(id === 'cloud' ? 'https://x/cloud' : 'https://x/'))).json() as { on: boolean; model?: string }; return { id, on: o.on, model: o.model || (id === 'pc' ? PC_MODEL : id === 'cloud' ? MODEL.split('/').pop()! : '') } } catch { return { id, on: false, model: '' } } }))
    if (this.game && JSON.stringify(l) !== JSON.stringify(this.game.ai)) { this.game.ai = l; this.game.tell() }
  }
  tick() {
    this.game?.tick(); if (this.pics.size) { const used = this.game?.pics() ?? []; for (const [id, p] of this.pics) if (!used.includes(id) && Date.now() - p.at > 60_000) this.pics.delete(id) }
    if (this.sockets.size) void this.look(); if (this.sockets.size ? Date.now() - this.touched < IDLE : Date.now() - this.touched < 120_000) return
    for (const ws of this.sockets.values()) { this.raw(ws, { t: 'no', why: 'idle' }); try { ws.close(4001, 'idle') } catch { /* gone */ } }
    this.sockets.clear(); if (this.timer) clearInterval(this.timer); this.timer = null; this.game = null; this.pics.clear(); this.painted = 0
  }
}
/** The owner's desktop costs nothing and draws well, so it goes first. If it is off, wrong or slow: the cloud, which has a small free amount per day, and the home server, which is slow but never runs out. */
async function build(env: Env, text: string, say: (by: string) => void, paint: Seen): Promise<unknown> {
  const o = await think(env, text, say, paint) as { art?: Promise<unknown>; weapon?: { moves?: unknown } }
  return { ...o, art: o.art ?? paint(described(o, text), aimed(o.weapon?.moves)) }
}
async function think(env: Env, text: string, say: (by: string) => void, paint: Seen): Promise<unknown> {
  let done = false; const at = (by: string) => { if (!done) say(by) }, end = (by: string) => (o: unknown) => { if (!done) { say(by); done = true } return o }
  at('pc ' + PC_MODEL); const pc = local(env, 'pc', text, (m) => at('pc ' + m), paint).then((r) => end('pc ' + r.model)(r.o)); pc.catch(() => 0)
  const first = await Promise.race([pc.catch(() => null), new Promise<null>((r) => setTimeout(r, 20_000, null))]); if (first) return first
  const name = 'cloud ' + MODEL.split('/').pop(); at(name)
  const cloud = forge(env.AI, text, false, 9000, 34_000, paint).then(end(name)); let home = ''; cloud.catch((e) => { if (/neurons|4006/i.test(String(e))) void out(env); if (home) at(home) })
  // It starts right away, but only counts once the cloud has failed: the cloud draws, this one only writes.
  const server = local(env, 'server', text, (m) => { home = 'server ' + m }); server.catch(() => 0)
  return Promise.any([pc, cloud.catch(() => server.then((r) => end('server ' + r.model)(r.o)))])
}
const out = (env: Env) => at(env, 'cloud').fetch(new Request('https://x/out', { method: 'POST' })).catch(() => 0)
async function local(env: Env, who: 'pc' | 'server', text: string, start: (model: string) => void, paint?: Seen): Promise<{ o: unknown; model: string }> {
  const line = at(env, who), s = await (await line.fetch(new Request('https://x/'))).json() as { on: boolean; model: string }; if (!s.on) throw new Error(who + ' off'); let model = s.model || (who === 'pc' ? PC_MODEL : ''); start(model)
  const run = async (q: { messages: unknown }) => { const r = await line.fetch(new Request('https://x/job', { method: 'POST', body: JSON.stringify({ messages: q.messages, ...(who === 'pc' ? { model: PC_MODEL } : { wait: 110 }) }) })); if (!r.ok) throw new Error(await r.text()); const m = r.headers.get('x-model'); if (m && m !== 'old helper') model = m; return { response: await r.text() } }
  try { return { o: await (who === 'pc' ? create(text, run, paint) : quick(text, run)), model } } catch (e) { console.warn('helper', who, String(e)); throw e }
}
/** The PC calls in and waits for work, so nothing on the home network has to be open. */
export class Helper extends DurableObject<Env> {
  kind = ''; ws: WebSocket | null = null; heard = 0; n = 0; last: object = {}; since = 0; used = ''; jobs = new Map<number, (s: string | null) => void>()
  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') === 'websocket') {
      const [client, ws] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]; (ws as unknown as { accept(): void }).accept(); try { this.ws?.close(4002, 'replaced') } catch { /* gone */ } this.ws = ws; this.heard = this.since = Date.now()
      ws.addEventListener('message', (e) => { this.heard = Date.now(); if (typeof e.data !== 'string' || e.data.length > 40_000) return; try { const m = JSON.parse(e.data) as { id?: number; text?: string; model?: string }; if (typeof m.model === 'string') this.used = this.kind = m.model.slice(0, 40); if (typeof m.id === 'number') this.jobs.get(m.id)?.(typeof m.text === 'string' && m.text ? m.text : null) } catch { /* not ours */ } })
      const bye = () => { if (this.ws !== ws) return; this.ws = null; for (const f of this.jobs.values()) f(null) }; ws.addEventListener('close', bye); ws.addEventListener('error', bye)
      return new Response(null, { status: 101, webSocket: client } as ResponseInit)
    }
    // The one called 'cloud' has no line, it only remembers that today's free amount is gone.
    const day = new Date().toISOString().slice(0, 10), path = new URL(req.url).pathname, store = (this.ctx as unknown as { storage: { get(k: string): Promise<unknown>; put(k: string, v: unknown): Promise<void> } }).storage
    if (path === '/out') { await store.put('out', day); return new Response('ok') }
    if (path === '/cloud') return Response.json({ on: (await store.get('out')) !== day })
    if (req.method === 'GET') return Response.json({ model: this.kind, on: !!this.ws && Date.now() - this.heard < 50_000, since: this.since && new Date(this.since).toISOString(), heard: this.heard && new Date(this.heard).toISOString(), jobs: this.n, last: this.last })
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
  if (u.pathname.startsWith('/pic/')) { if (req.method !== 'GET' || !/^\/pic\/[A-Z]{4}\/[0-9a-f]{32}$/.test(u.pathname)) return new Response('No picture', { status: 404 }); return env.ROOMS.get(env.ROOMS.idFromName(u.pathname.slice(5, 9))).fetch(req) }
  if (u.pathname === '/helper') { if (!env.HELPER_KEY || req.headers.get('Authorization') !== `Bearer ${env.HELPER_KEY}`) return new Response('No', { status: 403 }); return at(env, u.searchParams.get('who') === 'server' ? 'server' : 'pc').fetch(req) }
  return env.ASSETS.fetch(req)
} }
