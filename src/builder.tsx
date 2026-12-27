// The dressing room: change every part of a robot and see it move. Opens from the start page and the lobby.
import { useEffect, useState } from 'preact/hooks'
import { BODIES, DANCES, FACES, HEADS, LIGHTS, PAINTS, SKINS, count, random, type Look } from '../shared/look.ts'
import { PRESETS } from '../shared/presets.ts'
import { clean } from '../shared/weapon.ts'
import type { View } from './render/view.ts'
import { sfx } from './sfx.ts'
const NAMES = ['Yellow', 'Blue', 'Green', 'Purple', 'Red', 'Orange', 'Pink', 'Teal', 'Cream', 'Black', 'Brown', 'Lime'], GLOWS = ['Ice blue', 'Orange', 'Yellow', 'Pink', 'Green', 'Violet', 'White']
const ROWS: [keyof Look, string, readonly string[]][] = [['head', 'Head', HEADS], ['body', 'Body', BODIES], ['face', 'Face', FACES], ['skin', 'Finish', SKINS], ['dance', 'Victory dance', DANCES]]
const plain = { ...clean(PRESETS[0], 'x'), armor: null, pet: null, spell: null, off: null }
export function Builder({ view, start, number, name, change, done }: { view: View; start: Look; number: number; name: string; change: (l: Look) => void; done: () => void }) {
  const [l, setL] = useState(start), [dances, setDances] = useState(false)
  const set = (n: Look, d = false) => { setL(n); setDances(d); sfx.tick(); change(n) }
  useEffect(() => { view?.dress(plain, l, number, dances) }, [l, dances])
  const Swatches = ({ k, colors, names, label }: { k: 'paint' | 'light'; colors: readonly string[]; names: string[]; label: string }) => <fieldset><legend>{label}</legend><div class="dots">{colors.map((c, i) => <button type="button" key={c} aria-label={names[i]} aria-pressed={l[k] === i} style={{ '--c': c }} onClick={() => set({ ...l, [k]: i })} />)}</div></fieldset>
  return <main class="builder">
    <h2>{name}</h2>
    {ROWS.map(([k, label, names]) => <div class="row" key={k}><span>{label}</span><button aria-label={`Previous ${label}`} onClick={() => set({ ...l, [k]: (l[k] + count(k) - 1) % count(k) }, k === 'dance')}><i class="prev" /></button><b aria-live="polite">{names[l[k]]}</b><button aria-label={`Next ${label}`} onClick={() => set({ ...l, [k]: (l[k] + 1) % count(k) }, k === 'dance')}><i class="next" /></button></div>)}
    <Swatches k="paint" colors={PAINTS} names={NAMES} label="Paint" /><Swatches k="light" colors={LIGHTS} names={GLOWS} label="Lights" />
    <div class="adds"><button onClick={() => set(random())}>Surprise me</button><button class="go" onClick={done}>Done</button></div>
  </main>
}
