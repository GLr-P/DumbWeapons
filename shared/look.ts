// What a player's robot looks like. Chosen before the match, kept on the device, sent to everyone. Drawn in src/render/robot.ts, never used by the fight except dance.
export const PAINTS = ['#f4c20d', '#1fa2d8', '#78b82a', '#a45cf0', '#e2463b', '#f0772b', '#ee6fae', '#1fb5a0', '#e9e4d6', '#2f3440', '#8a5a33', '#c9f24a']
export const LIGHTS = ['#35e0ff', '#ff7a2a', '#fff04a', '#ff3b6b', '#7dff5a', '#b98cff', '#ffffff']
export const HEADS = ['Knight', 'Dome', 'Bull', 'Mask', 'TV', 'Bucket', 'Toaster', 'Diver', 'Cat', 'Pumpkin', 'Light bulb', 'Microwave'] as const
export const BODIES = ['Classic', 'Tank', 'Barrel', 'Bones'] as const
export const FACES = ['Its own', 'Grin', 'Angry', 'Tired', 'Hearts', 'Dizzy', 'One eye', 'Crying'] as const
export const SKINS = ['Plain', 'Stripes', 'Dots', 'Flames', 'Camo', 'Rusty', 'Gold', 'Checkers'] as const
export const DANCES = ['Jump', 'The chicken', 'Disco', 'The twist', 'Take a bow', 'The monkey'] as const
export interface Look { paint: number; light: number; head: number; body: number; face: number; skin: number; dance: number }
const LIMITS: Record<keyof Look, number> = { paint: PAINTS.length, light: LIGHTS.length, head: HEADS.length, body: BODIES.length, face: FACES.length, skin: SKINS.length, dance: DANCES.length }
export const KEYS = Object.keys(LIMITS) as (keyof Look)[]
export const count = (k: keyof Look) => LIMITS[k]
export const random = (): Look => Object.fromEntries(KEYS.map((k) => [k, Math.floor(Math.random() * LIMITS[k])])) as unknown as Look
/** Anything from outside becomes a valid look; what is missing comes from the seat number. */
export function tidyLook(v: unknown, seat = 0): Look { const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, own: Record<string, number> = { paint: seat, light: seat, head: seat }; return Object.fromEntries(KEYS.map((k) => { const n = o[k]; return [k, typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < LIMITS[k] ? n : own[k] ?? 0] })) as unknown as Look }
