// The places robots fight in: size, what the edge does and what the place itself throws at them. What they do is in sim.ts, how they look in src/render/places.ts.
export interface Place { id: string; name: string; text: string
  /** A square room with walls instead of a round platform with a drop around it. */
  room?: boolean
  /** From the middle to the edge or the wall. */
  size: number; gravity?: number; grip?: number
  /** What a robot that fell off did, to follow its name. */
  fell: string }
export const PLACES: readonly Place[] = [
  { id: 'stadium', name: 'The Stadium', text: 'The shredder runs all the way around.', size: 5.6, fell: 'fell in the shredder' },
  { id: 'lake', name: 'Shark Lake', text: 'A dock in the middle of a lake. The sharks skipped lunch.', size: 5.2, fell: 'was eaten by a shark' },
  { id: 'hospital', name: 'Room 13', text: 'A hospital room. First aid kits drop in, beds roll around.', size: 5.6, room: true, fell: 'left without paying' },
  { id: 'restaurant', name: 'Chez Robot', text: 'Tables, plates and a row of very hot stoves.', size: 5.6, room: true, fell: 'left without paying' },
  { id: 'mountain', name: 'The Summit', text: 'Slippery snow, giant snowballs, long way down.', size: 5.3, grip: 0.6, fell: 'fell off the mountain' },
  { id: 'volcano', name: 'Mount Oops', text: 'Lava all around. Sometimes it comes up through the floor.', size: 5.3, fell: 'went for a swim in lava' },
  { id: 'bowling', name: 'Strike Zone', text: 'A bowling alley. The balls are for you.', size: 5.6, room: true, fell: 'left in rented shoes' },
  { id: 'moon', name: 'Moon Base', text: 'Low gravity, meteors, and something lives down there.', size: 5.5, gravity: 7, fell: 'was eaten by a space worm' },
]
export const place = (id: string) => PLACES.find((p) => p.id === id) ?? PLACES[0]
