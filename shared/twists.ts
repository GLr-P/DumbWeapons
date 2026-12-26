// Twists: one is voted in before every round and they all stay for the rest of the match. What they do is in sim.ts (dark: only in view.ts).
export const TWISTS = [
  { id: 'leg', name: 'Hop To It', text: 'Everybody loses a leg.' },
  { id: 'arm', name: 'Buy One Arm', text: 'Left arms fall off. So do the shields and spells.' },
  { id: 'roomba', name: 'Murder Vacuum', text: 'A robot vacuum with saw blades hunts your ankles.' },
  { id: 'mines', name: 'Watch Your Step', text: 'Seven landmines on the floor.' },
  { id: 'anvils', name: 'Cloudy With Anvils', text: 'Anvils fall on people. Look up.' },
  { id: 'storm', name: 'Loose Wiring', text: 'Lightning picks on someone every few seconds.' },
  { id: 'moon', name: 'Moon Rules', text: 'Hardly any gravity. Hits send people flying.' },
  { id: 'ice', name: 'Wet Floor Sign', text: 'The floor is slippery and the shredder is right there.' },
  { id: 'glass', name: 'Cheap Parts', text: 'Everybody takes double damage.' },
  { id: 'heads', name: 'Big Head Mode', text: 'Huge heads. Very easy to hit.' },
  { id: 'drain', name: 'Battery Thieves', text: 'Hurting someone heals you.' },
  { id: 'caffeine', name: 'Espresso Oil', text: 'Everybody attacks twice as fast.' },
  { id: 'dark', name: 'Power Cut', text: 'Lights out. Good luck.' },
  { id: 'pit', name: 'Hungry Pit', text: 'The shredder pulls everything towards it.' },
  { id: 'spite', name: 'Sore Losers', text: 'Dead robots explode.' },
  { id: 'butter', name: 'Butterfingers', text: 'Hard hits knock the weapon out of your hand.' },
] as const
export type Twist = (typeof TWISTS)[number]['id']
export const twist = (id: string) => TWISTS.find((t) => t.id === id)
export const PICKS = 5
/** Different ones from l, in random order. */
export function some<T>(l: readonly T[], n: number): T[] { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]] } return a.slice(0, n) }
