import type { Weapon } from './weapon.ts'
export const WINS = 3, SEATS = 4, TYPE_SECONDS = 75
export interface Seat { name: string; color: number; wins: number; here: boolean; bot: boolean; ready: boolean }
export type Phase = 'lobby' | 'type' | 'forge' | 'fight' | 'over'
export interface State { code: string; phase: Phase; round: number; seats: (Seat | null)[]; host: number; left: number; seed: number; weapons: (Weapon | null)[]; winner: number; plain: boolean }
export type ToServer = { t: 'join'; token: string; name: string } | { t: 'add'; name: string } | { t: 'bot' } | { t: 'kick'; i: number } | { t: 'start' } | { t: 'weapon'; i: number; text: string } | { t: 'done'; round: number; winner: number } | { t: 'next' } | { t: 'leave' } | { t: 'ping' }
export type ToClient = { t: 'state'; s: State; me: number[] } | { t: 'no'; why: string } | { t: 'pong' }
