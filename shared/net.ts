import type { Weapon } from './weapon.ts'
import type { Look } from './look.ts'
export const WINS = 3, SEATS = 4, FIGHT_SECONDS = 200, TYPE_SECONDS = 75, PICK_SECONDS = 25
export interface Seat { name: string; color: number; look: Look; wins: number; here: boolean; bot: boolean; ready: boolean }
/** pc: the owner's desktop, server: the small home server, cloud: Cloudflare. */
export interface Maker { id: string; on: boolean; model: string }
export type Phase = 'lobby' | 'pick' | 'type' | 'forge' | 'fight' | 'over'
export interface State { code: string; phase: Phase; round: number; seats: (Seat | null)[]; host: number; left: number; seed: number; weapons: (Weapon | null)[]; winner: number; plain: boolean
  /** Twists to choose from, who chose which (-1: not yet), and all that count now, newest last. */
  offer: string[]; votes: number[]; twists: string[]
  /** Where this round is fought. */
  place: string
  /** What the host chose ('mix' or a mode), what this round is, and its details by seat. */
  choice: string; mode: string;
  /** Which AIs there are, best first, and which one makes or made each seat's weapon: 'pc gemma4:12b'. */
  ai: Maker[]; by: string[]
  /** Who painted each seat's weapon: 'cloud flux-2-klein-4b', '...' while it is being painted, '' if nobody. pics: addresses of finished pictures, so screens can load them early. */
  art: string[]; pics: string[]
  theme: string; boss: number; teams: number[] }
export type ToServer = { t: 'join'; token: string; name: string; watch?: boolean; look?: unknown } | { t: 'add'; name: string; look?: unknown } | { t: 'look'; i: number; look: unknown } | { t: 'bot' } | { t: 'kick'; i: number } | { t: 'start' } | { t: 'weapon'; i: number; text: string } | { t: 'done'; round: number; winner: number } | { t: 'vote'; i: number; k: number } | { t: 'next' } | { t: 'mode'; id: string } | { t: 'leave' } | { t: 'ping' }
export type ToClient = { t: 'state'; s: State; me: number[] } | { t: 'no'; why: string } | { t: 'pong' }
