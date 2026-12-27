// Boons and curses: one is voted in before every round and lasts that round. What they do is in sim.ts (dark: only in view.ts; swap and pets: game.ts). good: a gift for everyone, otherwise it hurts everyone.
export const TWISTS = [
  { id: 'leg', name: 'Hop To It', text: 'Everybody loses a leg.', good: false },
  { id: 'arm', name: 'Buy One Arm', text: 'Left arms fall off. So do the shields and spells.', good: false },
  { id: 'roomba', name: 'Murder Vacuum', text: 'A robot vacuum with saw blades hunts your ankles.', good: false },
  { id: 'mines', name: 'Watch Your Step', text: 'Seven landmines on the floor.', good: false },
  { id: 'anvils', name: 'Cloudy With Anvils', text: 'Anvils fall on people. Look up.', good: false },
  { id: 'storm', name: 'Loose Wiring', text: 'Lightning picks on someone every few seconds.', good: false },
  { id: 'moon', name: 'Moon Rules', text: 'Hardly any gravity. Hits send people flying.', good: false },
  { id: 'ice', name: 'Wet Floor Sign', text: 'The floor is slippery. Good luck stopping.', good: false },
  { id: 'glass', name: 'Cheap Parts', text: 'Everybody takes double damage.', good: false },
  { id: 'heads', name: 'Big Head Mode', text: 'Huge heads. Very easy to hit.', good: false },
  { id: 'drain', name: 'Battery Thieves', text: 'Hurting someone heals you.', good: true },
  { id: 'caffeine', name: 'Espresso Oil', text: 'Everybody attacks twice as fast.', good: true },
  { id: 'dark', name: 'Power Cut', text: 'Lights out. Good luck.', good: false },
  { id: 'pit', name: 'Hungry Edge', text: 'The edge of the arena pulls everything towards it.', good: false },
  { id: 'spite', name: 'Sore Losers', text: 'Dead robots explode.', good: false },
  { id: 'butter', name: 'Butterfingers', text: 'Hard hits knock the weapon out of your hand.', good: false },
  { id: 'bubble', name: 'Bubble Wrap', text: 'Everybody starts in a bubble that soaks up the first hits.', good: true },
  { id: 'lives', name: 'Extended Warranty', text: 'The first death doesn\'t count. You get back up, angry.', good: true },
  { id: 'medkits', name: 'First Aid', text: 'Repair kits drop from the ceiling. First come, first fixed.', good: true },
  { id: 'regen', name: 'Self Repair', text: 'Everybody slowly heals the whole fight.', good: true },
  { id: 'thorns', name: 'Cactus Skin', text: 'Whoever hits you hurts themselves too.', good: true },
  { id: 'boots', name: 'Rocket Boots', text: 'Faster feet, and every attack is a flying one.', good: true },
  { id: 'lucky', name: 'Lucky Punch', text: 'One hit in six does triple damage.', good: true },
  { id: 'sauce', name: 'Mystery Sauce', text: 'Every hit adds a surprise: fire, ice, sparks, glue or worse.', good: true },
  { id: 'laststand', name: 'Last Stand', text: 'The more broken you are, the harder you hit.', good: true },
  { id: 'hothands', name: 'Hot Hands', text: 'Every fourth hit explodes.', good: true },
  { id: 'pets', name: 'Bring Your Pet', text: 'Everybody without a pet gets one.', good: true },
  { id: 'returns', name: 'Return Policy', text: 'Everybody throws their weapon. It comes back.', good: true },
  { id: 'legday', name: 'Leg Day', text: 'Every combo ends in a flying kick.', good: true },
  { id: 'wrestling', name: 'Wrestling Night', text: 'Every combo ends in a suplex.', good: true },
  { id: 'swap', name: 'Wrong Order', text: 'Type gear for the next player. You fight with whatever someone else typed.', good: false },
  { id: 'fists', name: 'Checked Baggage', text: 'No weapons in this round. Armor, pets, spells and fists only.', good: false },
  { id: 'magnet', name: 'Magnetic Personality', text: 'The robots pull on each other. No running away.', good: false },
  { id: 'bouncy', name: 'Bouncy Castle', text: 'Whoever hits the floor bounces right back up.', good: false },
  { id: 'saws', name: 'Table Saws', text: 'Two saw blades drive circles through the arena.', good: false },
  { id: 'balls', name: 'Gutter Ball', text: 'Giant bowling balls roll through.', good: false },
  { id: 'geese', name: 'Goose Strike', text: 'Angry geese dive at whoever they like least.', good: false },
  { id: 'wind', name: 'Leaf Blower Day', text: 'Strong gusts, always from another side.', good: false },
  { id: 'lava', name: 'The Floor Is Lava', text: 'Not all of it. Watch for the red circles.', good: false },
  { id: 'meteor', name: 'Falling Prices', text: 'Meteors. Everything must go.', good: false },
  { id: 'heavy', name: 'Heavy Monday', text: 'Twice the gravity. Nobody jumps today.', good: false },
] as const
export type Twist = (typeof TWISTS)[number]['id']
export const twist = (id: string) => TWISTS.find((t) => t.id === id)
export const PICKS = 5
/** Different ones from l, in random order. */
export function some<T>(l: readonly T[], n: number): T[] { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]] } return a.slice(0, n) }
/** Cards to vote on: always some of both kinds. */
export function deal(not: readonly string[]) { const l = TWISTS.filter((t) => !not.includes(t.id)), good = some(l.filter((t) => t.good), 2 + Math.floor(Math.random() * 2)); return some([...good, ...some(l.filter((t) => !t.good), PICKS - good.length)], PICKS).map((t) => t.id as string) }
