// Game modes: how a round is won. What they do in a fight is in sim.ts (look for this.mode), which one is played in game.ts.
export interface Mode { id: string; name: string; text: string
  /** Fighters it needs. The room adds house robots when the host picks it. */
  need: number
  /** Only on platforms, where you can fall off. */
  edge?: boolean }
export const MODES: readonly Mode[] = [
  { id: 'classic', name: 'Last Robot Standing', text: 'Everyone against everyone. The last one in one piece wins.', need: 2 },
  { id: 'hill', name: 'Hog the Spot', text: 'Stand in the ring without anyone else in it. 10 seconds in total wins.', need: 2 },
  { id: 'bomb', name: 'Not My Bomb', text: 'One robot carries a bomb. Hit somebody to hand it over before it goes off.', need: 2 },
  { id: 'sumo', name: 'Get Off My Platform', text: 'Weapons barely hurt but hit like trucks. Fall off and you are out.', need: 2, edge: true },
  { id: 'theme', name: 'Theme Night', text: 'Every weapon has to fit the theme.', need: 2 },
  { id: 'boss', name: 'Boss Fight', text: 'Everyone else teams up against one very tough robot.', need: 3 },
  { id: 'teams', name: 'Two on Two', text: 'Teammates can\'t hurt each other. The last team standing wins.', need: 4 },
]
/** A different one every round. */
export const MIX = { id: 'mix', name: 'Surprise me', text: 'A different game every round.' }
export const mode = (id: string) => MODES.find((m) => m.id === id) ?? MODES[0]
export const THEMES = ['things grandma owns', 'the kitchen at 3 in the morning', 'office supplies', 'the farm', 'under the sea', 'medieval but broke', 'space, on a budget', 'gym class', 'the zoo escaped', 'Christmas gone wrong', 'a terrible first date', 'the dentist', 'camping', 'things found under the couch', 'a kid\'s birthday party', 'the airport', 'heavy metal concert', 'garage sale']
/** For the fight: which team each fighter is on, and who is the boss (-1: nobody). */
export interface Rules { mode?: string; teams?: number[]; boss?: number }
export const HILL = { r: 1.7, win: 10 }
