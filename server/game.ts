// One room: who is in it, whose weapon is still being made, who won. No Cloudflare code in here, so it can be tested.
import { clean, trim, wear, type Weapon } from '../shared/weapon.ts'
import type { Pic } from '../shared/cut.ts'
import { PRESETS } from '../shared/presets.ts'
import { deal, some } from '../shared/twists.ts'
import { place, PLACES } from '../shared/places.ts'
import { random, tidyLook } from '../shared/look.ts'
import { MIX, MODES, mode, THEMES } from '../shared/modes.ts'
import { wordy } from './words.ts'
import { FIGHT_SECONDS, PICK_SECONDS, SEATS, TYPE_SECONDS, WINS, type Maker, type Phase, type Seat, type State, type ToClient, type ToServer } from '../shared/net.ts'
interface Full extends Seat { token: string; weapon: Weapon | null; busy: boolean; vote: number; by: string; text: string; art: string; spare: Weapon | null }
const BOTS = ['Unit 4', 'Gary', 'Test Subject B', 'The Intern', 'Linda']
const STRAYS = ['dog', 'cat', 'goose', 'crab', 'chicken', 'frog', 'penguin', 'pig', 'rat', 'octopus', 'duck', 'bee'], WALK = ['walk', 'hop'] as const
const tidy = (s: unknown, n: number) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n)
/** A finished picture. by: who painted it. fit: measures it for a weapon of this weight, 1 to 10. */
export interface Art { by: string; fit: (weight: number) => { pic: Pic; reach: number } }
/** Makes a weapon. The answer may bring `art`, a promise of its picture. Says which AI is at it, every time that changes. */
export type Forge = (text: string, say: (by: string) => void) => Promise<unknown>
export class Game {
  seats: (Full | null)[] = Array.from({ length: SEATS }, () => null); phase: Phase = 'lobby'; round = 0; winner = -1; seed = 0; plain = false; private until = 0; private done = new Map<string, number>(); private firstDone = 0; private used = new Set<number>(); made = 0; watchers = new Set<string>(); private alone = 0; offer: string[] = []; twists: string[] = []; place = 'stadium'; private places: string[] = []
  ai: Maker[] = []; choice = MIX.id; mode = 'classic'; theme = ''; boss = -1; private bag: string[] = []; private themes: string[] = []
  readonly code: string; private send: (token: string, m: ToClient) => void; private forge: Forge; private now: () => number
  constructor(code: string, send: (token: string, m: ToClient) => void, forge: Forge, now = () => Date.now()) { this.code = code; this.send = send; this.forge = forge; this.now = now }
  private tokens() { return [...new Set(this.seats.flatMap((s) => (s && !s.bot && s.here ? [s.token] : [])))] }
  private host() { return this.seats.findIndex((s) => s && !s.bot && s.here) }
  state(): State { return { code: this.code, phase: this.phase, round: this.round, host: this.host(), left: Math.max(0, this.until - this.now()), seed: this.seed, winner: this.winner, plain: this.plain, offer: this.phase === 'pick' ? this.offer : [], votes: this.seats.map((s) => s?.vote ?? -1), twists: this.twists, place: this.place, choice: this.choice, mode: this.mode, ai: this.ai, by: this.phase === 'lobby' || this.phase === 'pick' ? [] : this.seats.map((_, i) => this.seats[this.phase === 'type' || this.phase === 'forge' ? i : this.from(i)]?.by ?? ''), art: this.phase === 'lobby' || this.phase === 'pick' ? [] : this.seats.map((_, i) => this.seats[this.phase === 'type' || this.phase === 'forge' ? i : this.from(i)]?.art ?? ''), pics: this.pics(), theme: this.theme, boss: this.boss, teams: this.teams(), weapons: this.phase === 'fight' || this.phase === 'over' ? this.gear() : [], seats: this.seats.map((s) => s && { name: s.name, color: s.color, look: s.look, wins: s.wins, here: s.here, bot: s.bot, ready: s.ready }) } }
  /** Two on two: the first two seats against the other two. */
  private teams() { const l = this.seats.flatMap((s, i) => (s ? [i] : [])); return this.seats.map((_, i) => (this.mode === 'boss' ? (i === this.boss ? 1 : 0) : this.mode === 'teams' ? (l.indexOf(i) < 2 ? 0 : 1) : i)) }
  tell(only?: string) { const s = this.state(); for (const t of only ? [only] : [...this.tokens(), ...this.watchers]) this.send(t, { t: 'state', s, me: this.seats.flatMap((x, i) => (x && !x.bot && x.token === t ? [i] : [])) }) }
  /** With "Wrong Order" everyone fights with what the player before them made. */
  private from(i: number) { const l = this.seats.flatMap((s, i) => (s ? [i] : [])); return this.twists.includes('swap') && l.length ? l[(l.indexOf(i) + l.length - 1) % l.length] : i }
  /** The pictures in use. */
  pics() { return this.seats.flatMap((s) => { const p = s?.weapon?.pic ?? s?.spare?.pic; return p ? [p.id] : [] }) }
  private gear() { return this.seats.map((s, i) => (s ? this.seats[this.from(i)]?.weapon ?? null : null)) }
  /** The small home server is slow: with it at work everyone waits longer. */
  private patience() { return this.seats.some((s) => s?.busy && s.by.startsWith('server')) ? 110_000 : 45_000 }
  /** With "Bring Your Pet" nobody comes alone. */
  private dress(raw: unknown) { const o = raw as Record<string, unknown> | null; return o && typeof o === 'object' && !o.pet && this.twists.includes('pets') ? { ...o, pet: { is: some(STRAYS, 1)[0], move: some(WALK, 1)[0] } } : raw }
  private sit(token: string, name: string, bot: boolean, look?: unknown): string | null {
    const i = this.seats.indexOf(null); if (i < 0) return 'full'; if (!['lobby', 'over'].includes(this.phase) ) return 'busy'
    let n = tidy(name, 14) || 'Nobody'; for (let k = 2; this.seats.some((s) => s?.name.toLowerCase() === n.toLowerCase()); k++) n = `${n.replace(/ \d$/, '').slice(0, 12)} ${k}`
    this.seats[i] = { token, name: n, color: i, look: bot ? random() : tidyLook(look, i), wins: 0, here: true, bot, ready: false, weapon: null, busy: false, vote: -1, by: '', text: '', art: '', spare: null }; return null
  }
  join(token: string, name: string, look?: unknown): string | null {
    const mine = this.seats.filter((s) => s && !s.bot && s.token === token)
    if (mine.length) { for (const s of mine) s!.here = true; if (look && this.phase === 'lobby') mine[0]!.look = tidyLook(look, mine[0]!.color); this.tell(); return null }
    const why = this.sit(token, name, false, look); if (!why) this.tell(); return why
  }
  /** A big screen: sees everything, has no robot. */
  watch(token: string): string | null { if (this.watchers.size >= 8) return 'full'; this.watchers.add(token); this.tell(token); return null }
  leave(token: string, forGood: boolean) {
    if (this.watchers.delete(token)) return
    this.seats.forEach((s, i) => { if (s && !s.bot && s.token === token) { s.here = false; if (forGood || this.phase === 'lobby') this.seats[i] = null } }); this.done.delete(token)
    if (!this.tokens().length) return this.tell()
    if (this.phase !== 'lobby' && this.seats.filter(Boolean).length < 2) this.lobby()
    this.check(); this.tell()
  }
  private lobby() { this.phase = 'lobby'; this.round = 0; this.twists = []; this.offer = []; this.winner = -1; this.mode = 'classic'; this.theme = ''; this.boss = -1; this.bag = []; this.seats.forEach((s, i) => { if (!s) return; s.wins = 0; s.ready = false; s.weapon = s.spare = null; if (!s.bot && !s.here) this.seats[i] = null }) }
  handle(token: string, m: ToServer) {
    const host = this.seats[this.host()]?.token === token
    if (m.t === 'add' && this.phase === 'lobby') { this.sit(token, m.name, false, m.look ?? random()); this.tell() }
    // Not in the middle of a fight: every screen has to show the same robot.
    if (m.t === 'look' && this.phase === 'lobby') { const s = this.seats[m.i]; if (s && (s.token === token || (s.bot && host))) { s.look = tidyLook(m.look, s.color); this.tell() } }
    if (m.t === 'mode' && host && this.phase === 'lobby' && (m.id === MIX.id || MODES.some((x) => x.id === m.id))) { this.choice = m.id; this.tell() }
    if (m.t === 'bot' && host && this.phase === 'lobby') { this.bot(); this.tell() }
    if (m.t === 'kick' && this.phase === 'lobby') { const s = this.seats[m.i]; if (s && (host || s.token === token) && m.i !== this.host()) { this.seats[m.i] = null; if (!s.bot && !this.seats.some((x) => x?.token === s.token)) this.send(s.token, { t: 'no', why: 'removed' }); this.tell() } }
    if (m.t === 'start' && host && (this.phase === 'lobby' || (this.phase === 'over' && this.champion())) && this.seats.filter(Boolean).length > 1) { this.lobby(); if (this.seats.filter(Boolean).length > 1) { while (this.choice !== MIX.id && this.seats.filter(Boolean).length < mode(this.choice).need) this.bot(); this.begin() }; this.tell() }
    if (m.t === 'next' && this.phase === 'over' && !this.champion()) { this.begin(); this.tell() }
    if (m.t === 'vote' && this.phase === 'pick' && Number.isInteger(m.k) && this.offer[m.k]) { const s = this.seats[m.i]; if (s && s.token === token && !s.bot && s.vote < 0) { s.vote = m.k; this.check(); this.tell() } }
    if (m.t === 'weapon' && this.phase === 'type') { const s = this.seats[m.i], text = tidy(m.text, 70); if (s && s.token === token && !s.bot && !s.ready && text) { void this.make(s, text); this.check(); this.tell() } }
    if (m.t === 'done' && this.phase === 'fight' && m.round === this.round && this.seats[m.winner]) { this.done.set(token, m.winner); this.firstDone ||= this.now(); this.settle() }
  }
  champion() { return this.seats.some((s) => s && s.wins >= WINS) }
  private bot() { this.sit('bot', BOTS.find((b) => !this.seats.some((s) => s?.name === b)) ?? 'Spare', true) }
  /** What is played this round. A mix starts normal, then goes through everything that fits this many players. */
  private rules() {
    const l = this.seats.flatMap((s, i) => (s ? [i] : [])), fits = (id: string) => mode(id).need <= l.length
    if (this.choice !== MIX.id) this.mode = fits(this.choice) ? this.choice : 'classic'
    else if (this.round === 1) this.mode = 'classic'
    else { this.bag = this.bag.filter(fits); if (!this.bag.length) this.bag = some(MODES.map((m) => m.id).filter((id) => fits(id) && id !== this.mode), MODES.length); this.mode = this.bag.pop()! }
    this.boss = this.mode === 'boss' ? l[(this.round - 1) % l.length] : -1; if (!this.themes.length) this.themes = some(THEMES, THEMES.length); this.theme = this.mode === 'theme' ? this.themes.pop()! : ''
  }
  private begin() {
    this.round++; this.winner = -1; this.plain = false; this.done.clear(); this.firstDone = 0; for (const s of this.seats) if (s) { s.vote = -1; s.ready = s.busy = false; s.weapon = s.spare = null; s.art = '' }
    this.offer = deal(this.twists); if (!this.places.length) this.places = some(PLACES.map((p) => p.id).filter((p) => p !== this.place), PLACES.length); this.place = this.places.pop()!; this.rules(); if (mode(this.mode).edge && place(this.place).room) this.place = some(PLACES.filter((p) => !p.room).map((p) => p.id), 1)[0]
    this.phase = 'pick'; this.until = this.now() + PICK_SECONDS * 1000; this.check()
  }
  /** Counts the votes. A tie, or no votes at all, is settled by luck. */
  private tally() { const n = this.offer.map((_, k) => this.seats.filter((s) => s && s.vote === k).length), top = Math.max(...n); this.twists = some(this.offer.filter((_, k) => n[k] === top), 1); this.type() }
  private type() {
    this.phase = 'type'; this.until = this.now() + TYPE_SECONDS * 1000
    for (const s of this.seats) if (s) { s.ready = s.bot; s.busy = false; s.weapon = s.bot && !this.theme ? this.preset() : null; s.by = s.bot && !this.theme ? 'house' : '' }
    // House robots keep to the theme too, so theirs has to be made.
    if (this.theme) for (const s of this.seats) if (s?.bot) void this.make(s, `something from ${this.theme}`)
    this.check()
  }
  private preset() { if (this.used.size >= PRESETS.length) this.used.clear(); const free = PRESETS.map((_, i) => i).filter((i) => !this.used.has(i)), i = free[Math.floor(Math.random() * free.length)]; this.used.add(i); return clean(this.dress(PRESETS[i]), PRESETS[i].name) }
  private async make(s: Full, text: string) {
    const round = this.round, say = (by: string) => { if (round !== this.round || !s.busy || s.by === by) return; s.by = by; if (this.phase === 'forge') this.until = Math.max(this.until, this.now() + this.patience() - 45_000); this.tell() }; s.ready = s.busy = true; s.by = s.art = ''; s.spare = null; s.text = text; this.made++; let w: Weapon, art: Promise<Art | null> | undefined
    try { if (this.made > 240) throw new Error('enough for one room'); const raw = await this.forge(this.theme ? `${text} (it must also clearly fit the theme "${this.theme}")` : text, say); art = (raw as { art?: Promise<Art | null> } | null)?.art; w = clean(this.dress(trim(raw, text)), text) } catch (e) { console.warn('forge', String(e)); this.plain = true; if (round === this.round && s.busy) s.by = 'words'; w = clean(this.dress(wordy(text)), text) }
    if (round !== this.round || !s.busy) return
    if (art) {
      // The weapon itself is done. If the picture takes too long or fails, it fights the way it was drawn.
      s.spare = w; s.art = '...'; this.tell(); const a = await art.catch(() => null); if (round !== this.round || !s.busy) return
      s.art = ''; if (a) try { const { pic, reach } = a.fit((w.mass - 1) / 0.42); w = wear(w, pic, reach); s.art = a.by } catch (e) { console.warn('picture', String(e)) }
    }
    s.weapon = w; s.spare = null; s.busy = false; this.check(); this.tell()
  }
  private check() {
    const l = this.seats.filter((s): s is Full => !!s)
    if (this.phase === 'pick' && l.every((s) => s.bot || !s.here || s.vote >= 0) && l.some((s) => s.vote >= 0)) return this.tally()
    if (this.phase === 'type' && l.every((s) => s.ready || !s.here)) { for (const s of l) if (!s.ready) { s.ready = true; s.by = 'house'; s.weapon = this.preset() } this.phase = 'forge'; this.until = this.now() + this.patience() }
    if (this.phase === 'forge' && l.every((s) => s.weapon)) { this.phase = 'fight'; this.seed = Math.floor(Math.random() * 1e9); this.until = this.now() + FIGHT_SECONDS * 1000 }
    if (this.phase === 'fight') this.settle()
  }
  /** Everyone works the fight out alone and gets the same answer. The host's counts, once all have seen the end or have had time to. */
  private settle() {
    if (this.phase !== 'fight' || !this.done.size) return
    const all = this.tokens(); if (!all.every((t) => this.done.has(t)) && this.now() - this.firstDone < 9000) return
    const w = this.done.get(this.seats[this.host()]?.token ?? '') ?? [...this.done.values()][0]; this.phase = 'over'; this.winner = w; { const t = this.teams(); this.seats.forEach((s, i) => { if (s && t[i] === t[w]) s.wins++ }) } this.until = 0; this.tell()
  }
  tick() {
    // Only a big screen is left: after a while the room is free for new players.
    if (this.tokens().length || !this.seats.some(Boolean)) this.alone = 0; else if (!this.alone) this.alone = this.now(); else if (this.now() - this.alone > 90_000) { this.seats.fill(null); this.lobby(); this.tell(); return }
    if (this.phase === 'pick' && this.now() > this.until) { this.tally(); this.tell() }
    if (this.phase === 'type' && this.now() > this.until) { for (const s of this.seats) if (s && !s.ready) { s.ready = true; s.by = 'house'; s.weapon = this.preset() } this.check(); this.tell() }
    if (this.phase === 'forge' && this.now() > this.until) { for (const s of this.seats) if (s && !s.weapon && s.spare) { s.busy = false; s.art = ''; s.weapon = s.spare; s.spare = null } for (const s of this.seats) if (s && !s.weapon) { s.busy = false; s.by = s.text ? 'words' : 'house'; s.weapon = s.text ? clean(this.dress(wordy(s.text)), s.text) : this.preset() } this.check(); this.tell() }
    if (this.phase === 'fight') { this.settle(); if (this.phase === 'fight' && this.now() > this.until) { this.phase = 'over'; this.winner = -1; this.tell() } }
  }
}
