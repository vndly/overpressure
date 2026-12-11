/**
 * The maths of the smoke over a burning room: how far down it hangs, and where each billow drifts under the ceiling.
 */
import {Random} from '@/game/random'

/** One billow of smoke, in the room's CSS pixels */
export interface Billow {
  x: number // its centre, from the room's left edge
  y: number // its centre, from the room's top edge
  size: number // the width and height of its picture
}

/** Where a billow starts and how it moves, in shares of the room */
interface BillowSeed {
  x: number // where it starts across the room and the overhang beyond its edges, from 0 to 1
  depth: number // how far down the smoke it hangs, from 0 (the ceiling) to 1 (the smoke's lower edge)
  size: number // its size against an average billow
  speed: number // how fast it drifts against the others, negative drifting left
  phase: number // where its slow bob up and down starts, in radians
}

const BILLOW_COUNT = 34 // billows over one room
const DRIFT_PIXELS_PER_SECOND = 18 // how fast an average billow drifts along the ceiling
const OVERHANG = 0.2 // share of the room's width the billows drift past each side before coming round again, at least
const SHALLOWEST = 0.35 // share of its full reach the smoke hangs down to while barely there
const BOB = 0.05 // share of the smoke's depth a billow bobs up and down by
const BOB_RADIANS_PER_SECOND = 0.35 // how fast it bobs
const BILLOW_HEIGHT_SHARE = 0.42 // an average billow's size, as a share of the room's height, in the thickest smoke
const THIN_BILLOW_SIZE = 0.6 // a billow's size in barely-there smoke, against its size in the thickest
const WRAP_CLEARANCE = 0.6 // the least overhang, against the biggest billow's size: more than its half, to spare

// The same billows every time, so the smoke never jumps from one visit to the next
const SEEDS: readonly BillowSeed[] = (() => {
  const random = new Random(3)
  return Array.from({
    length: BILLOW_COUNT,
  }, (): BillowSeed => {
    const x = random.next()
    // Squared towards the ceiling, where hot smoke gathers
    const depth = random.next() ** 1.6
    const size = 0.6 + random.next() * 0.8
    // Most drift one way; a few eddy back the other, more slowly
    const speed = (0.5 + random.next()) * (random.chance(0.75) ? 1 : -0.6)
    const phase = random.next() * Math.PI * 2
    return {
      x: x,
      depth: depth,
      size: size,
      speed: speed,
      phase: phase,
    }
  })
})()
const LARGEST_SEED_SIZE = Math.max(...SEEDS.map((seed) => seed.size)) // the biggest billow against an average one

/**
 * How far down the room the smoke hangs, in CSS pixels: a little below the ceiling while barely there, down to its
 * full reach in the thickest smoke.
 * @param roomHeight The room's height.
 * @param smoke How thick the smoke is, from 0 to 1.
 * @param reach The share of the room's height the thickest smoke fills down to.
 */
export function smokeDepth(roomHeight: number, smoke: number, reach: number): number {
  return roomHeight * reach * (SHALLOWEST + (1 - SHALLOWEST) * smoke)
}

/**
 * Where every billow is at a moment, drifting along the ceiling and coming round again past the room's edges.
 * @param width The room's width.
 * @param height The room's height.
 * @param depth How far down the smoke hangs.
 * @param smoke How thick the smoke is, from 0 to 1: thicker smoke rolls in bigger billows.
 * @param seconds The time the billows have drifted for; the same time always gives the same billows.
 */
export function billowsAt(width: number, height: number, depth: number, smoke: number, seconds: number): Billow[] {
  const sizeShare = THIN_BILLOW_SIZE + (1 - THIN_BILLOW_SIZE) * smoke
  // Far enough past each edge that even the biggest billow is wholly out of sight before it comes round again, as in
  // a room taller than it is wide: past half its size, with room to spare for the drift between two frames
  const overhang = Math.max(width * OVERHANG, LARGEST_SEED_SIZE * height * BILLOW_HEIGHT_SHARE * sizeShare * WRAP_CLEARANCE)
  const span = width + 2 * overhang
  return SEEDS.map((seed) => {
    const travelled = seed.x * span + seconds * seed.speed * DRIFT_PIXELS_PER_SECOND
    return {
      x: (((travelled % span) + span) % span) - overhang,
      y: depth * (seed.depth * (1 - BOB) + BOB * Math.sin(seconds * BOB_RADIANS_PER_SECOND + seed.phase)),
      size: seed.size * height * BILLOW_HEIGHT_SHARE * sizeShare,
    }
  })
}
