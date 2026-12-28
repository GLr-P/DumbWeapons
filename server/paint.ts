// The picture of a weapon: what the picture AI is asked for. Cutting it out and measuring it is in shared/cut.ts.
import type { Ai } from './ai.ts'
export const PAINTER = '@cf/black-forest-labs/flux-2-klein-4b'
/** The background has to be a color the weapon doesn't have. Magenta is rare on things people swing. */
const PINKISH = /\b(pink|purple|magenta|violet|lilac|lavender|fuchsia|plum|grapes?|eggplant|aubergine|unicorns?|flamingos?|bubble ?gum|amethyst|pigs?|raw meat|ham|tongues?)\b/gi, GREENISH = /\b(green|lime|mint|teal|turquoise|olive|grass|cact\w+|frogs?|leaf|leaves|slime|goo|toxic|emerald|pickles?|zombies?|plants?|crocodiles?|lizards?|broccoli)\b/gi
export function backdrop(look: string): string { const n = (r: RegExp) => look.match(r)?.length ?? 0, p = n(PINKISH), g = n(GREENISH); return !p ? 'bright magenta' : !g ? 'bright green' : 'bright blue' }
/** aims: it shoots, so it lies the way guns are always drawn, and the game turns it. */
export function brief(look: string, aims: boolean): string {
  const back = backdrop(look), l = look.replace(/\s+/g, ' ').trim().slice(0, 600)
  return `${l}\n\nThat is one funny handheld ${aims ? 'gun' : 'melee weapon'} in a cartoon video game. One single solid object with everything firmly attached to it, seen exactly from the side, ${aims ? 'horizontal, its opening aiming to the right, with one sturdy grip at the bottom for the hand' : 'standing upright, with a sturdy handle at the bottom and the big funny part on top'}. The whole object is visible and centered. Chunky stylized 3D game prop, true rich colors, soft even light, plain flat solid ${back} background, nothing ${back.split(' ')[1]} on the object, no shadow, no floor, no text, no person, no hands.`
}
/** The picture as a JPEG. */
export async function paint(ai: Ai, look: string, aims: boolean): Promise<Uint8Array> {
  const form = new FormData(); form.append('prompt', brief(look, aims)); form.append('width', '768'); form.append('height', '768'); const r = new Response(form)
  const o = (await ai.run(PAINTER, { multipart: { body: r.body, contentType: r.headers.get('content-type') } })) as { image?: string }; if (!o?.image) throw new Error('no picture')
  const s = atob(o.image), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b
}
