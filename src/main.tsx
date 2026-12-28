import '@fontsource/dela-gothic-one/latin-400.css'
import '@fontsource-variable/archivo/wdth.css'
import './style.css'
import { render } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { ready } from '../shared/sim.ts'
import { PRESETS } from '../shared/presets.ts'
import { clean, trim, type Weapon } from '../shared/weapon.ts'
import { TWISTS, some, twist } from '../shared/twists.ts'
import { Icon } from './icons.tsx'
import { FIGHT_SECONDS, WINS, SEATS, type State } from '../shared/net.ts'
import { hue, View } from './render/view.ts'
import { fetchPic, keepPics } from './render/painted.ts'
import { place, PLACES } from '../shared/places.ts'
import { HILL, MIX, MODES, mode } from '../shared/modes.ts'
import { random, tidyLook, type Look } from '../shared/look.ts'
import { Builder } from './builder.tsx'
import { Link, myLook, myName, newCode, saveLook, saveName } from './net.ts'
import { openTv, Remote, Score, shareSound, TV, tvCode, TvLobby } from './tv.tsx'
import { setSound, sfx, soundOn, wake } from './sfx.ts'

const IDEAS = ['a pizza shield and a meatball gun', 'knight armor made of toast', 'a wizard who summons couches', 'two chainsaws and a pet crab', 'laser eyes and a cape', 'a raccoon that throws trash', 'a goose on a rope', 'my ex\'s car keys', 'a trombone full of bees', 'frozen lasagna', 'a very angry printer', 'grandma\'s chandelier', 'a bag of loose teeth', 'the concept of Monday', 'a shotgun that fires crabs', 'wet spaghetti whip', 'a haunted toilet seat', 'nunchucks made of baguettes', 'a printer cartridge launcher', 'an unpaid parking ticket', 'a leaf blower full of gravel']
const WHY: Record<string, string> = { full: 'That room is full.', busy: 'They\'re in the middle of a match. Try again when it ends.', removed: 'You were removed from the room.', idle: 'The room closed because nothing happened for a while.', lost: 'Lost the connection to the room.', elsewhere: 'You opened this room somewhere else.' }
const HOW: Record<string, string> = { beheaded: 'lost their head', halved: 'was cut in half', popped: 'popped', exploded: 'is everywhere now', shattered: 'shattered', 'bled out': 'ran out of blood', burned: 'burned to a crisp', poisoned: 'was poisoned', stung: 'was stung to death', beaten: 'was beaten flat' }

let view: View, attract = true
interface Kill { text: string; id: number }
interface Scene { stage: 'none' | 'show' | 'fight'; at: number }
function demo() {
  if (!view) return
  const l = [...PRESETS].sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 3)); view.quiet = true; view.onKill = null; view.onEnd = () => setTimeout(() => attract && demo(), 2200)
  view.start(l.map((p) => clean(p, p.name)), l.map(random), Math.floor(Math.random() * 1e9), some(TWISTS.map((t) => t.id), Math.floor(Math.random() * 2)), some(PLACES, 1)[0].id)
}
const Pips = ({ n }: { n: number }) => <span class="pips" aria-label={`${n} wins`}>{Array.from({ length: WINS }, (_, i) => <i class={i < n ? 'on' : ''} />)}</span>

function App() {
  const [room, setRoom] = useState<string | null>(null), [s, setS] = useState<State | null>(null), [me, setMe] = useState<number[]>([]), [lost, setLost] = useState(false), [error, setError] = useState(''), [name, setName] = useState(myName()), [code, setCode] = useState(''), [sound, setSnd] = useState(soundOn()), [look, setLook] = useState<Look>(myLook), [dress, setDress] = useState<number | null>(null)
  const invited = useRef(/^[A-Za-z]{4}$/.test(new URLSearchParams(location.search).get('r') ?? '') ? new URLSearchParams(location.search).get('r')!.toUpperCase() : null), link = useRef<Link | null>(null), solo = useRef(false)
  const [scene, setScene] = useState<Scene>({ stage: 'none', at: 0 }), [kills, setKills] = useState<Kill[]>([]), [seen, setSeen] = useState(0), latest = useRef<State | null>(null), played = useRef(''), timers = useRef<ReturnType<typeof setTimeout>[]>([])
  latest.current = s
  const enter = (c: string, alone = false) => {
    const n = name.trim(); if (!n) { setError('Type your name first.'); return }
    wake(); saveName(n); setError(''); solo.current = alone; setRoom(c); history.replaceState(null, '', `?r=${c}`)
    link.current = new Link(c, n, (m) => { if (m.t === 'state') { setS(m.s); setMe(m.me); if (solo.current && m.s.phase === 'lobby') { solo.current = false; link.current?.send({ t: 'bot' }); link.current?.send({ t: 'start' }) } } if (m.t === 'no') { out(WHY[m.why] ?? 'The room closed.') } }, setLost)
  }
  const cast = (c: string) => { setError(''); setRoom(c); history.replaceState(null, '', `?tv=${c}`); link.current = new Link(c, 'TV', (m) => { if (m.t === 'state') setS(m.s); if (m.t === 'no') { link.current?.leave(); stopTimers(); setS(null); setScene({ stage: 'none', at: 0 }); setError(WHY[m.why] ?? 'The room closed.') } }, setLost, true) }
  useEffect(() => { if (TV) cast(tvCode ?? newCode()) }, [])
  const stopTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  const out = (why = '') => { link.current?.leave(); link.current = null; stopTimers(); setRoom(null); setS(null); setError(why); setScene({ stage: 'none', at: 0 }); invited.current = null; played.current = ''; history.replaceState(null, '', location.pathname); if (!attract) { attract = true; demo() } }
  // Painted weapons load while the others are still being made.
  useEffect(() => { if (!s) return; keepPics(s.pics); for (const id of s.pics) void fetchPic(s.code, id) }, [s?.pics.join()])
  // The show: every weapon under the lamp, then the fight.
  const key = s && (s.phase === 'fight') ? `${s.code}${s.round}.${s.seed}` : ''
  useEffect(() => {
    if (!key || played.current === key || !s) return
    played.current = key; stopTimers(); attract = false; setKills([]); const ids = s.seats.flatMap((x, i) => (x && s.weapons[i] ? [i] : [])), ws = ids.map((i) => s.weapons[i]!), round = s.round, names = s.seats.map((x) => x?.name ?? ''), { seed } = s
    const later = (f: () => void, ms: number) => timers.current.push(setTimeout(f, Math.max(0, ms - gone))), each = 4800, late = FIGHT_SECONDS * 1000 - s.left, gone = late > 1500 ? late : 0
    view.end(); view.quiet = false
    ids.forEach((id, k) => (k + 1) * each > gone && later(() => { view.show(s.weapons[id]!, tidyLook(s.seats[id]?.look, id), s.place, id); setScene({ stage: 'show', at: id }); sfx.show() }, k * each))
    later(() => {
      let n = 0; view.unshow(); view.onKill = (i, by, how) => { const v = names[ids[i]], w = by >= 0 && how !== 'shredded' && how !== 'revive' ? ws[by] : null; setKills((l) => [...l, { id: n++, text: w ? `${v} was ${w.kill}` : `${v} ${how === 'shredded' ? place(s.place).fell : how === 'revive' ? 'got back up' : HOW[how] ?? 'died'}` }].slice(-3)) }
      view.onEnd = (w) => { sfx.win(); setSeen(round); link.current?.send({ t: 'done', round, winner: ids[w] }) }
      view.start(ws, ids.map((i) => tidyLook(s.seats[i]?.look, i)), seed, s.twists, s.place, { mode: s.mode, teams: ids.map((i) => s.teams[i]), boss: ids.indexOf(s.boss) }); sfx.fight(); setScene({ stage: 'fight', at: 0 })
    }, ids.length * each)
  }, [key])
  useEffect(() => { if (s?.phase === 'pick' || s?.phase === 'type' || s?.phase === 'lobby') { stopTimers(); setScene({ stage: 'none', at: 0 }); if (!attract) { view.end() } } if (s?.phase === 'lobby' && !attract) { attract = true; demo() } }, [s?.phase, s?.round])
  useEffect(() => { const f = () => { if (!document.hidden) wake() }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [])

  // The dressing room takes the stage from the demo fight.
  const dressed = dress === null ? null : dress < 0 ? look : s?.seats[dress]?.look ?? null, closed = () => { setDress(null); if (attract) demo() }
  useEffect(() => { if (dress !== null && (!dressed || (s && s.phase !== 'lobby'))) setDress(null) }, [s?.phase, !dressed])
  const wear = (l: Look) => { if (dress === null) return; if (dress < 0 || dress === me[0]) { saveLook(l); setLook(l) } if (dress >= 0) link.current?.send({ t: 'look', i: dress, look: l }) }
  const menu = !room || s?.phase === 'lobby' ? 2 : s?.phase === 'pick' || s?.phase === 'type' || s?.phase === 'forge' ? 1 : 0
  useEffect(() => { const f = () => { if (view) view.aside = menu === 2 ? (innerWidth < 620 ? [0, 0.27] : [0.15, 0]) : menu ? [0, 0.1] : [0, 0] }; f(); const t = setInterval(f, 500); return () => clearInterval(t) }, [menu])
  const over = s?.phase === 'over' && (scene.stage !== 'fight' || seen === s.round || !view.fight), champ = over && s!.seats.some((x) => x && x.wins >= WINS)
  return <>
    <button class="snd" onClick={() => { wake(); setSound(!sound); setSnd(!sound) }} aria-pressed={sound}>{sound ? 'Sound on' : 'Sound off'}</button>
    {lost && room && <div class="lost">Reconnecting</div>}
    {TV && <Remote />}
    {TV && error && <main class="home"><h1>Dumb<br />Weapons</h1><p class="lead">{error}</p><button class="go" onClick={() => cast(room ?? newCode())}>Open it again</button></main>}
    {dress !== null && dressed && <Builder key={dress} view={view} start={dressed} number={Math.max(0, dress)} name={dress < 0 ? name.trim() || 'Your robot' : s?.seats[dress]?.name ?? ''} change={wear} done={closed} />}
    {dress === null && !room && !TV && <main class="home">
      <h1>Dumb<br />Weapons</h1>
      <p class="lead">Type a weapon, shield, armor, pet or spell. The AI builds it. Your robot fights with it.</p>
      <form onSubmit={(e) => { e.preventDefault(); enter(invited.current ?? newCode()) }}>
        <label for="n">Your name</label><input id="n" value={name} maxLength={14} autoComplete="off" onInput={(e) => setName(e.currentTarget.value)} />
        <button type="button" class="mine" onClick={() => { wake(); attract = true; setDress(-1) }}><i style={{ background: hue(look) }} />Customize your robot</button>
        <button class="go" type="submit">{invited.current ? `Join room ${invited.current}` : 'Make a room'}</button>
      </form>
      {!invited.current && <div class="alt"><button onClick={() => enter(newCode(), true)}>Play alone</button><form onSubmit={(e) => { e.preventDefault(); if (/^[A-Za-z]{4}$/.test(code)) enter(code.toUpperCase()); else setError('A room code is 4 letters.') }}><input aria-label="Room code" placeholder="Room code" value={code} maxLength={4} autoComplete="off" autoCapitalize="characters" onInput={(e) => setCode(e.currentTarget.value)} /><button type="submit">Join</button></form></div>}
      {error && <p class="err" role="alert">{error}</p>}
      {!invited.current && <button class="quiet" onClick={() => openTv()}>Open the TV screen</button>}
    </main>}
    {room && !s && !error && <main class="home"><p class="lead">Opening the room</p></main>}
    {TV && s?.phase === 'lobby' && <TvLobby s={s} />}
    {!TV && dress === null && s?.phase === 'lobby' && <Lobby s={s} me={me} dress={setDress} send={(m) => link.current?.send(m)} out={() => out()} />}
    {s?.phase === 'pick' && <Pick s={s} me={me} key={'p' + s.round} send={(m) => link.current?.send(m)} />}
    {s?.phase === 'type' && <Type s={s} me={me} key={s.round} send={(m) => link.current?.send(m)} />}
    {s?.phase === 'forge' && <section class="type"><h2>The AI is building</h2><ul class="wait">{s.seats.map((x, i) => x && <li style={{ '--c': hue(x.look) }}>{x.name}<small>{x.bot && s.by[i] === 'house' ? 'ready' : s.art[i] === '...' ? `Being painted by ${MAKERS.cloud}` : maker(s.by[i])}</small></li>)}</ul><div class="belt"><i /></div></section>}
    {scene.stage === 'show' && s?.weapons[scene.at] && <Card key={scene.at} by={maker(s.by[scene.at]) + (s.art[scene.at] ? `, painted by ${maker(s.art[scene.at])}` : '')} w={s.weapons[scene.at]!} name={s.seats[scene.at]?.name ?? ''} color={hue(s.seats[scene.at]?.look)} />}
    {scene.stage === 'fight' && s && <Hud s={s} />}
    {scene.stage === 'fight' && !over && <div class="kills" aria-live="polite">{kills.map((k) => <p key={k.id}>{k.text}</p>)}</div>}
    {over && s && <section class="over">
      <h2>{s.winner < 0 ? 'Nobody wins' : champ ? `${names(s, (i) => s.seats[i]!.wins >= WINS)} it all` : `${names(s, (i) => s.teams[i] === s.teams[s.winner])} round ${s.round}`}</h2>
      {kills.length > 0 && <p class="last">{kills[kills.length - 1].text}</p>}
      {TV ? <Score s={s} /> : !champ ? <button class="go" onClick={() => link.current?.send({ t: 'next' })}>Next round</button> : me.includes(s.host) ? <button class="go" onClick={() => link.current?.send({ t: 'start' })}>Play again</button> : <p>{s.seats[s.host]?.name} can start another match.</p>}
      {!TV && <button class="quiet" onClick={() => out()}>Leave</button>}
    </section>}
  </>
}
/** "Alex wins" or "Alex and Gary win". */
const names = (s: State, f: (i: number) => boolean) => { const l = s.seats.flatMap((x, i) => (x && f(i) ? [x.name] : [])); return l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]} win` : `${l[0]} wins` }
export const MAKERS: Record<string, string> = { pc: 'Desktop', server: 'Home server', cloud: 'Cloudflare', words: 'No AI answered, built from your words', house: 'House robot\'s own' }
/** 'pc gemma4:12b' as words. */
const maker = (by = '') => { const [id, model] = by.split(' '); return MAKERS[id] ? MAKERS[id] + (model ? ` (${model})` : '') : 'Looking for an AI' }
/** The AIs, best first. The first one that is on gets the work. */
const Ais = ({ s }: { s: State }) => { const first = s.ai.find((a) => a.on); return s.ai.length ? <ul class="ais" aria-label="AI status">{s.ai.map((a) => <li key={a.id} class={a === first ? 'first' : a.on ? 'on' : ''}><i /><b>{MAKERS[a.id]}</b><span>{!a.on ? (a.id === 'cloud' ? `used up until ${new Date(new Date().setUTCHours(24, 0, 0, 0)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'off') : `${a.model} ${a === first ? 'builds the weapons' : 'on standby'}${a.id === 'cloud' ? ', paints them' : ''}`}</span></li>)}</ul> : null }
/** What this round is about. */
function Game({ s }: { s: State }) {
  const m = mode(s.mode), on = (t: number) => s.seats.flatMap((x, i) => (x && s.teams[i] === t ? [x.name] : [])).join(' and ')
  return <p class="game"><b>{m.name}</b>{s.mode === 'theme' ? <>Every weapon has to fit: <em>{s.theme}</em></> : s.mode === 'boss' ? <>Everyone against <em>{s.seats[s.boss]?.name}</em></> : s.mode === 'teams' ? <><em>{on(0)}</em> against <em>{on(1)}</em></> : m.text}</p>
}
type Send = (m: import('../shared/net.ts').ToServer) => void
function Lobby({ s, me, send, out, dress }: { s: State; me: number[]; send: Send; out: () => void; dress: (i: number) => void }) {
  const [copied, setCopied] = useState(false), [extra, setExtra] = useState<string | null>(null), url = `${location.origin}/?r=${s.code}`, n = s.seats.filter(Boolean).length, host = me.includes(s.host)
  const share = async () => { try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Dumb Weapons', url }); else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800) } } catch { /* closed the share sheet */ } }
  return <main class="lobby">
    <header><h2>Room <b>{s.code}</b></h2><button onClick={share}>{copied ? 'Copied' : 'Send the link'}</button></header>
    <ol>{Array.from({ length: SEATS }, (_, i) => { const x = s.seats[i]; return x ? <li key={i} style={{ '--c': hue(x.look) }}><i class="dot" /><b>{x.name}</b><small>{x.bot ? 'house robot' : i === s.host ? 'host' : me.includes(i) ? 'this device' : ''}</small>{(me.includes(i) || (host && x.bot)) && <button aria-label={`Customize ${x.name}`} onClick={() => { wake(); dress(i) }}>Customize</button>}{(host || me.includes(i)) && i !== s.host && <button aria-label={`Remove ${x.name}`} onClick={() => send({ t: 'kick', i })}>Remove</button>}</li> : <li key={i} class="empty"><i class="dot" />Empty spot</li> })}</ol>
    {n < SEATS && (extra === null ? <div class="adds"><button onClick={() => setExtra('')}>Add someone on this device</button>{host && <button onClick={() => send({ t: 'bot' })}>Add a house robot</button>}</div> : <form class="adds" onSubmit={(e) => { e.preventDefault(); if (extra.trim()) send({ t: 'add', name: extra, look: random() }); setExtra(null) }}><input ref={(e) => { if (e && !extra) e.focus() }} aria-label="Their name" placeholder="Their name" maxLength={14} value={extra} onInput={(e) => setExtra(e.currentTarget.value)} /><button type="submit">Add</button></form>)}
    <div class="modes"><label for="m">Game</label>{host ? <select id="m" value={s.choice} onChange={(e) => send({ t: 'mode', id: e.currentTarget.value })}>{[MIX, ...MODES].map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select> : <b>{s.choice === MIX.id ? MIX.name : mode(s.choice).name}</b>}<p>{s.choice === MIX.id ? MIX.text : mode(s.choice).text}{s.choice !== MIX.id && mode(s.choice).need > n && n > 1 ? ' House robots fill the empty spots.' : ''}</p></div>
    {host ? <button class="go" disabled={n < 2} onClick={() => { wake(); send({ t: 'start' }) }}>{n < 2 ? 'Needs 2 fighters' : 'Start'}</button> : <p>{s.seats[s.host]?.name} starts the match.</p>}
    <p class="rule">First to {WINS} rounds wins. Better ideas hit a little harder. A new place and a new twist every round.</p>
    <Ais s={s} />
    <div class="adds"><button onClick={() => openTv(s.code)}>Open the TV screen</button><button class="quiet" onClick={out}>Leave</button></div>
  </main>
}
/** Five cards. Everyone takes one, the most votes wins, and it lasts one round. */
function Pick({ s, me, send }: { s: State; me: number[]; send: Send }) {
  const mine = me.filter((i) => s.seats[i] && s.votes[i] < 0), i = mine[0], x = s.seats[i], left = useLeft(s.left, !!x), wait = s.seats.filter((q, k) => q && !q.bot && q.here && s.votes[k] < 0)
  return <section class="pick" style={{ '--c': x ? hue(x.look) : '#888' }}>
    <header><h2>{s.round > 1 ? 'Make it weirder' : 'Pick a twist'}</h2><p class="clock">{left}</p></header>
    <Game s={s} />
    <p class="where"><b>{place(s.place).name}</b>{place(s.place).text}</p>
    <p class="ask">{x ? (me.length > 1 ? `${x.name}, vote for one. It lasts this round.` : 'Vote for one. It lasts this round.') : wait.length ? `Waiting for ${wait.map((q) => q!.name).join(', ')}` : 'Counting votes'}</p>
    <div class="cards">{s.offer.map((id, k) => <button key={id} disabled={!x} style={{ '--d': `${k * 60}ms` }} class={(twist(id)?.good ? 'good' : 'bad') + (s.votes.some((v, j) => v === k && me.includes(j)) ? ' mine' : '')} onClick={() => { wake(); sfx.tick(); send({ t: 'vote', i, k }) }}><Icon id={id} /><small>{twist(id)?.good ? 'Boon' : 'Curse'}</small><b>{twist(id)?.name}</b><span>{twist(id)?.text}</span><i>{s.votes.map((v, j) => v === k && s.seats[j] && <em key={j} title={s.seats[j]!.name} style={{ background: hue(s.seats[j]!.look) }} />)}</i></button>)}</div>
    {s.twists.length > 0 && <Active l={s.twists} />}
  </section>
}
const Active = ({ l }: { l: string[] }) => <ul class="active" aria-label="Active twists">{l.map((id) => <li key={id} title={twist(id)?.text}><Icon id={id} />{twist(id)?.name}</li>)}</ul>
function useLeft(ms: number, ticks: boolean) { const [left, setLeft] = useState(Math.ceil(ms / 1000)), end = useRef(Date.now() + ms); useEffect(() => { const t = setInterval(() => setLeft((o) => { const n = Math.max(0, Math.ceil((end.current - Date.now()) / 1000)); if (n !== o && n <= 5 && n > 0 && ticks) sfx.tick(); return n }), 200); return () => clearInterval(t) }, [ticks]); return left }
function Type({ s, me, send }: { s: State; me: number[]; send: Send }) {
  const mine = me.filter((i) => s.seats[i] && !s.seats[i]!.ready), i = mine[0], x = s.seats[i], [text, setText] = useState(''), left = useLeft(s.left, !!x), hint = useRef(IDEAS[Math.floor(Math.random() * IDEAS.length)])
  const fresh = twist(s.twists[s.twists.length - 1] ?? ''); useEffect(() => { if (fresh) sfx.card() }, [])
  useEffect(() => setText(''), [i])
  const wait = s.seats.filter((q) => q && !q.ready && q.here)
  return <section class="type" style={{ '--c': x ? hue(x.look) : '#888' }}>
    {fresh && <div class="fresh"><Icon id={fresh.id} /><p><b>{fresh.name}</b>{fresh.text}</p></div>}
    {s.twists.length > 1 && <Active l={s.twists.slice(0, -1)} />}
    <Game s={s} />
    <p class="where"><b>{place(s.place).name}</b>{place(s.place).text}</p>
    <p class="clock">{left}</p>
    {x ? <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { wake(); send({ t: 'weapon', i, text }) } }}>
      <label for="w">{me.length > 1 ? `${x.name}, arm your robot` : 'Arm your robot'}</label>
      <input id="w" key={i} ref={(e) => { if (e && !text) e.focus() }} value={text} maxLength={70} autoComplete="off" enterKeyHint="done" placeholder={hint.current} onInput={(e) => setText(e.currentTarget.value)} />
      <button class="go" type="submit" disabled={!text.trim()}>Build it</button>
    </form> : <><h2>{TV ? 'Arm your robots' : 'The AI is on it'}</h2><p>{wait.length ? `Waiting for ${wait.map((q) => q!.name).join(', ')}` : 'Almost ready'}</p>{me.some((k) => s.by[k]) && <p class="by">Building now: {[...new Set(me.map((k) => s.by[k]).filter(Boolean))].map(maker).join(', ')}</p>}<div class="belt"><i /></div></>}
  </section>
}
const DOES: Record<string, string> = { none: '', fire: 'sets on fire', ice: 'freezes', electric: 'shocks', explode: 'blows up', poison: 'poisons', swarm: 'lets a swarm out', goo: 'glues feet down', loud: 'blasts everyone back', bounce: 'launches people', drain: 'steals health' }
const Bar = ({ n, v }: { n: string; v: number }) => <div class="bar"><span>{n}</span><i><b style={{ width: `${Math.round(v * 100)}%` }} /></i></div>
function Card({ w, name, color, by }: { w: Weapon; name: string; color: string; by: string }) {
  return <section class="card" style={{ '--c': color }}><p class="who">{name}</p><h2>{w.name}</h2><p class="line">{w.line}</p><div class="bars"><Bar n="Weight" v={(w.mass - 1) / 4.2} /><Bar n="Sharp" v={w.sharp} /><Bar n="Idea" v={w.idea / 10} /></div><ul class="kit">{w.effect !== 'none' && <li><b>Hit</b>{DOES[w.effect]}</li>}{w.off && <li><b>{w.off.kind === 'shield' ? 'Shield' : 'Left hand'}</b>{w.off.name}</li>}{w.armor && <li><b>Armor</b>{w.armor.name}</li>}{w.pet && <li><b>Pet</b>{w.pet.name}</li>}{w.spell && <li><b>Spell</b>{w.spell.name}</li>}</ul><p class="by">Made by: {by}</p></section>
}
function Hud({ s }: { s: State }) {
  const ids = s.seats.flatMap((x, i) => (x && s.weapons[i] ? [i] : [])), bars = useRef<(HTMLElement | null)[]>([]), tags = useRef<(HTMLElement | null)[]>([]), extra = useRef<(HTMLElement | null)[]>([])
  useEffect(() => { let id = 0; const f = () => { id = requestAnimationFrame(f); ids.forEach((_, k) => { const g = view.fight?.f[k], b = bars.current[k], t = tags.current[k]; if (b && g) { b.style.transform = `scaleX(${Math.max(0, g.hp / 100)})`; b.parentElement!.parentElement!.classList.toggle('dead', g.dead) } const x = extra.current[k], f = view.fight; if (x && f) { const w = f.mode === 'hill' ? `${Math.min(HILL.win, f.hold[f.team[k]] ?? 0).toFixed(1)} of ${HILL.win}` : f.bomb?.i === k ? `Bomb ${Math.max(0, Math.ceil(f.bomb.t))}` : f.boss === k ? 'Boss' : ''; if (x.textContent !== w) x.textContent = w; x.classList.toggle('hot', f.bomb?.i === k || (f.mode === 'hill' && f.holder === f.team[k])) } if (t) { const p = view.tag(k); t.style.opacity = p ? '1' : '0'; if (p) t.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)` } }) }; f(); return () => cancelAnimationFrame(id) }, [ids.join()])
  return <><div class="hud">{ids.map((i, k) => <div class={s.mode === 'teams' ? `team${s.teams[i]}` : ''} style={{ '--c': hue(s.seats[i]!.look) }}><p><b>{s.seats[i]!.name}</b><Pips n={s.seats[i]!.wins} /></p><i class="hp"><em ref={(e) => { bars.current[k] = e }} /></i><small>{s.weapons[i]!.name}</small><strong ref={(e) => { extra.current[k] = e }} /></div>)}{s.mode !== 'classic' && <ul class="active"><li class="now">{mode(s.mode).name}</li></ul>}{s.twists.length > 0 && <Active l={s.twists} />}</div>{ids.map((i, k) => <span class={`tag${s.mode === 'teams' ? ` team${s.teams[i]}` : ''}`} style={{ '--c': hue(s.seats[i]!.look) }} ref={(e) => { tags.current[k] = e }}>{s.seats[i]!.name}</span>)}</>
}

render(<App />, document.getElementById('app')!)
await ready()
view = new View(document.getElementById('c') as HTMLCanvasElement); Object.assign(window, { view, clean, trim, PRESETS }); shareSound((on) => view.calm(on)); if (new URLSearchParams(location.search).has('lab')) void import('./lab.ts').then((m) => Object.assign(window, m))
if (!new URLSearchParams(location.search).has('lab')) { if (attract) demo() } else attract = false
let last = performance.now(); // Never faster than about 60 a second, however fast the screen is. The fight behind the menu gets by with 30, and with 8 while another window is in use.
const loop = (n: number) => { requestAnimationFrame(loop); const gap = n - last; if (gap < (view.quiet && attract ? (document.hasFocus() ? 28 : 120) : 12.6)) return; if (!(window as unknown as { hold?: boolean }).hold) view.frame(gap / 1000); last = n }; requestAnimationFrame(loop)
