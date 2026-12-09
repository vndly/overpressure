/**
 * The bulkhead's worn paint, worked out without drawing it: the steel plates laid like brickwork, as the plain
 * bulkhead lays them, each worn its own way. Every plate has its own shade of the paint and the panels' wrinkle
 * shifted on it. Grime packs its seams; water has run down from its top seam, washing lighter lines and leaving
 * stains and rust; it is scratched and boot-marked, most low on the wall; paint is chipped off along its seams and
 * round its rivets; rust blooms at some rivets and along stretches of seam and weeps down; and grime gathers at the
 * foot of the wall. Each room's wall wears its own way. The amounts are the ones picked in the bulkhead wear review.
 */
import {seedOf, smoothstep, type Bloom, type Chip, type Scratch, type Streak} from '@/components/rooms/panel_wear'
import type {RoomId} from '@/game/catalog'
import {Random} from '@/game/random'

/**
 * How worn the bulkhead is, each amount from 0 to 1: half the bulkhead wear review's amounts, as set for the wall in
 * the wear lab
 */
const FINISH = {
  shades: 0.125, // how differently each plate's paint has aged
  wrinkle: 0.225, // how strongly the wrinkle paint reads: 30% of the review's, as set for the wrinkle paint in the wear lab
  rust: 0.275, // rust at the rivets and seams, weeping down
  streaks: 0.225, // water run down from the seams
  chips: 0.2, // paint knocked off along the seams and round the rivets
  scuffs: 0.15, // scratches and boot marks, low on the wall most
  grime: 0.225, // dirt in the seams and gathered at the foot of the wall
} as const

export const PLATE_WIDTH = 256 // a plate's width in CSS pixels, as the plain bulkhead lays them
export const COURSE_HEIGHT = 160 // a course of plates' height
export const GRIME_CELL = 28 // CSS pixels between the samples of the grime at the wall's foot, smoothed when drawn
export const SEAM_WASH = 18 // how far down a plate the grime washed from its top seam reaches
const RIVET_PITCH = 32 // between rivets along a seam
const RIVET_INSET = 8 // from a seam to its row of rivets
const PATTERN = 1 // which wear of many; the same for every room, each room's name sets its own wall
const SEAM_STRETCH = 16 // CSS pixels of seam packed with an even amount of grime

/** How far past its own edges a plate's wear may reach, in CSS pixels: scratches run on to the right and up, water and rust down */
const REACH = {
  left: 8,
  right: 104,
  up: 72,
  down: 100,
} as const

/** One plate of the wall */
export interface Plate {
  course: number // its course, counted down from the wall's top
  column: number // its place along the course
  x: number // its left side, in CSS pixels from the wall's top left corner
  y: number // its top
}

/** An area of the wall, in CSS pixels from its top left corner */
export interface Area {
  x: number // its left side
  y: number // its top
  width: number
  height: number
}

/** A rivet's centre, in CSS pixels from the wall's top left corner */
export interface Rivet {
  x: number // across
  y: number // down
}

/** A rivet's head, as worn */
export interface RivetHead extends Rivet {
  rubbed: boolean // rubbed to bare steel on its upper side
  rusted: boolean // rusted over
}

/** A straight stroke of grime or a boot's rubber */
export interface Smear {
  x1: number // where it starts across
  y1: number // where it starts down
  x2: number // where it ends across
  y2: number // where it ends down
  width: number // how thick it is
  alpha: number // its opacity
}

/** A chip in the wall's paint, with the way its rust runs if it has rusted */
export interface WallChip extends Chip {
  drift: number // how far across its rust wanders by its foot
}

/** A rusted stretch along a plate's top seam */
export interface SeamRust {
  x: number // where it starts across
  y: number // how far down the wall it runs
  length: number // how far across it reaches
}

/** The wear of one plate, in CSS pixels from the wall's top left corner */
export interface PlateWear {
  plate: Plate
  shade: {tone: 'fresh' | 'faded',
    alpha: number} // its paint, fresher and lighter or faded darker than the rest
  warmth: number // the opacity of a rust wash over a plate gone warm with old grease; 0 for most
  wrinkle: {x: number,
    y: number,
    alpha: number} // where the wrinkle tile starts on it, and how strongly it reads
  seamGrime: Smear[] // grime packed along its top and left seams
  seamWash: number // the opacity of the grime washed a little down the plate from its top seam
  streaks: Streak[] // water run down from its top seam: washed lines, stains and rust
  scratches: Scratch[] // light scuffs and deep scratches
  marks: Smear[] // black boot and crate marks, low on the wall only
  chips: WallChip[] // paint knocked off
  blooms: Bloom[] // rust round its rivets
  seamRust: SeamRust[] // rusted stretches of its top seam
  weeps: Streak[] // rust weeping from its rivets and rusted seam
  rivets: RivetHead[] // its rivets' heads
}

/** The grime at a point near the wall's foot: the opacity of each of its layers, laid in this order */
export interface LowGrime {
  dark: number // dirt darkening the paint
  grime: number // brown grease
  rust: number // rust from water standing at the foot of the wall
}

/**
 * Turns a name into a seed, mixed once more than the panels' seeds, so plates whose names differ only at their end
 * still start their streams far apart.
 * @param name Any text.
 */
function mixedSeedOf(name: string): number {
  let hash = seedOf(name)
  hash ^= hash >>> 16
  hash = Math.imul(hash, 0x85EBCA6B)
  hash ^= hash >>> 13
  hash = Math.imul(hash, 0xC2B2AE35)
  hash ^= hash >>> 16
  return hash >>> 0
}

/**
 * A seeded stream of numbers for one kind of wear on one plate of a room's wall.
 * @param room The room.
 * @param plate The plate.
 * @param kind The kind of wear.
 */
function streamOf(room: RoomId, plate: Plate, kind: string): Random {
  return new Random(mixedSeedOf(`${PATTERN}:${room}:${plate.course}:${plate.column}:${kind}`))
}

/**
 * The plates whose wear shows on a wall of a size: those on it, and those just off it whose scratches and streaks run
 * onto it, in the order they are painted.
 * @param width The wall's width, in CSS pixels.
 * @param height Its height.
 */
export function platesIn(width: number, height: number): Plate[] {
  const wall: Area = {
    x: 0,
    y: 0,
    width: width,
    height: height,
  }
  const plates: Plate[] = []
  const lastCourse = Math.floor((height + REACH.up) / COURSE_HEIGHT)
  for (let course = Math.floor(-(COURSE_HEIGHT + REACH.down) / COURSE_HEIGHT); course <= lastCourse; course++) {
    // Every other course is offset by half a plate
    const offset = ((course % 2) + 2) % 2 === 1 ? PLATE_WIDTH / 2 : 0
    const lastColumn = Math.floor((width + REACH.left - offset) / PLATE_WIDTH)
    for (let column = Math.floor(-(PLATE_WIDTH + REACH.right + offset) / PLATE_WIDTH); column <= lastColumn; column++) {
      const plate = {
        course: course,
        column: column,
        x: offset + column * PLATE_WIDTH,
        y: course * COURSE_HEIGHT,
      }
      if (reaches(plate, wall)) {
        plates.push(plate)
      }
    }
  }
  return plates
}

/**
 * The area a plate's wear may reach: the plate, and past its edges where scratches and streaks run on.
 * @param plate The plate.
 */
export function wearArea(plate: Plate): Area {
  return {
    x: plate.x - REACH.left,
    y: plate.y - REACH.up,
    width: REACH.left + PLATE_WIDTH + REACH.right,
    height: REACH.up + COURSE_HEIGHT + REACH.down,
  }
}

/**
 * Whether any of a plate's wear may show in an area of the wall.
 * @param plate The plate.
 * @param area The area.
 */
export function reaches(plate: Plate, area: Area): boolean {
  const worn = wearArea(plate)
  return worn.x < area.x + area.width && worn.x + worn.width > area.x && worn.y < area.y + area.height && worn.y + worn.height > area.y
}

/**
 * A plate's rivets: a row under its top seam and a column beside its left end, as the plain bulkhead presses them.
 * @param plate The plate.
 */
export function rivetsOf(plate: Plate): Rivet[] {
  const rivets: Rivet[] = []
  for (let along = RIVET_PITCH / 2; along < PLATE_WIDTH; along += RIVET_PITCH) {
    rivets.push({
      x: plate.x + along,
      y: plate.y + RIVET_INSET,
    })
  }
  for (let along = RIVET_PITCH / 2; along + RIVET_PITCH / 4 < COURSE_HEIGHT; along += RIVET_PITCH) {
    rivets.push({
      x: plate.x + RIVET_INSET + 1,
      y: plate.y + along + RIVET_PITCH / 4,
    })
  }
  return rivets
}

/**
 * How one plate of a room's wall is worn. Each kind of wear draws from its own seeds, so the same plate always wears
 * the same way.
 * @param plate The plate.
 * @param room The room whose wall it is.
 * @param wallHeight The wall's height in CSS pixels: scuffs gather low on it.
 */
export function plateWear(plate: Plate, room: RoomId, wallHeight: number): PlateWear {
  const tones = streamOf(room, plate, 'tone')
  const tone = tones.next() * 2 - 1
  const warm = tones.chance(0.3) ? tones.next() : 0
  const shifts = streamOf(room, plate, 'wrinkle')
  const rivets = rivetsOf(plate)
  const rust = rustOf(room, plate, rivets)
  return {
    plate: plate,
    shade: tone > 0 ? {
      tone: 'fresh',
      alpha: tone * 0.075 * FINISH.shades,
    } : {
      tone: 'faded',
      alpha: -tone * 0.34 * FINISH.shades,
    },
    warmth: warm * 0.07 * FINISH.shades,
    wrinkle: {
      x: plate.x + shifts.next() * PLATE_WIDTH,
      y: plate.y + shifts.next() * PLATE_WIDTH,
      alpha: FINISH.wrinkle * 0.9,
    },
    seamGrime: seamGrimeOf(room, plate),
    seamWash: 0.35 * FINISH.grime,
    streaks: streaksOf(room, plate),
    ...scuffsOf(room, plate, wallHeight),
    chips: chipsOf(room, plate, rivets),
    blooms: rust.blooms,
    seamRust: rust.seamRust,
    weeps: rust.weeps,
    rivets: rivetHeadsOf(room, plate, rivets),
  }
}

/**
 * Grime packed along a plate's top and left seams, heavier in some stretches than others.
 * @param room The room whose wall it is.
 * @param plate The plate.
 */
function seamGrimeOf(room: RoomId, plate: Plate): Smear[] {
  const random = streamOf(room, plate, 'seam-grime')
  const smears: Smear[] = []
  for (let along = 0; along < PLATE_WIDTH; along += SEAM_STRETCH) {
    const weight = random.next()
    smears.push({
      x1: plate.x + along,
      y1: plate.y + 1,
      x2: plate.x + along + SEAM_STRETCH,
      y2: plate.y + 1,
      width: 4 + weight * 4,
      alpha: (0.1 + weight * 0.22) * FINISH.grime,
    })
  }
  for (let along = 0; along < COURSE_HEIGHT; along += SEAM_STRETCH) {
    const weight = random.next()
    smears.push({
      x1: plate.x + 1,
      y1: plate.y + along,
      x2: plate.x + 1,
      y2: plate.y + along + SEAM_STRETCH,
      width: 3 + weight * 4,
      alpha: (0.08 + weight * 0.18) * FINISH.grime,
    })
  }
  return smears
}

/**
 * Water run down from a plate's top seam: lighter lines where it washed the grime away, darker stains where it
 * dried, and rust where it carried the seam's rust with it. Some run on past the seam below.
 * @param room The room whose wall it is.
 * @param plate The plate.
 */
function streaksOf(room: RoomId, plate: Plate): Streak[] {
  const random = streamOf(room, plate, 'streaks')
  const streaks: Streak[] = []
  for (let i = 0; i < 9; i++) {
    const rank = random.next()
    const x = plate.x + 6 + random.next() * (PLATE_WIDTH - 12)
    const length = 24 + random.next() ** 1.6 * 210
    const width = 2.5 + random.next() * 8
    const drift = (random.next() - 0.5) * 9
    const kind = random.next()
    const alpha = 0.6 + random.next() * 0.4
    if (kind < 0.72) {
      const washed = kind < 0.32
      if (rank < FINISH.streaks * 0.85) {
        streaks.push({
          x: x,
          y: plate.y + 2,
          length: length,
          width: width,
          drift: drift,
          tone: washed ? 'washed' : 'stain',
          alpha: (washed ? 0.05 : 0.34) * alpha,
        })
      }
    } else if (rank < FINISH.rust * 0.9) {
      streaks.push({
        x: x,
        y: plate.y + 2,
        length: length * 0.7,
        width: width * 0.7,
        drift: drift,
        tone: 'rust',
        alpha: 0.32 * alpha,
      })
    }
  }
  return streaks
}

/**
 * Scratches and black boot marks, few high on the wall and many low, where crew, tools and crates brush past.
 * @param room The room whose wall it is.
 * @param plate The plate.
 * @param wallHeight The wall's height.
 */
function scuffsOf(room: RoomId, plate: Plate, wallHeight: number): {scratches: Scratch[],
  marks: Smear[]} {
  const random = streamOf(room, plate, 'scuffs')
  const scratches: Scratch[] = []
  const marks: Smear[] = []
  for (let i = 0; i < 12; i++) {
    const rank = random.next()
    const x = plate.x + random.next() * PLATE_WIDTH
    const y = plate.y + 6 + random.next() * (COURSE_HEIGHT - 12)
    const low = smoothstep(wallHeight * 0.25, wallHeight * 0.95, y)
    const kind = random.next()
    const length = 10 + random.next() ** 1.5 * 90
    const spread = random.next() - 0.5
    // Most run nearly level, as things brush along the wall; a few cut across at a steeper slant
    const angle = spread * (random.next() < 0.75 ? 0.35 : 1.6)
    const bend = (random.next() - 0.5) * 8
    const lines = random.next() < 0.7 ? 1 : 2
    const gap = 1.5 + random.next() * 1.5
    const deep = random.next() < 0.35
    if (rank >= FINISH.scuffs * (0.15 + 0.85 * low)) {
      continue
    }
    const dx = Math.cos(angle) * length
    const dy = Math.sin(angle) * length
    if (kind < 0.25 && low > 0.4) {
      // A boot or crate mark: short smudged strokes
      for (let stroke = 0; stroke < 4; stroke++) {
        const width = 2.5 + random.next() * 4
        const shift = (random.next() - 0.5) * 6
        marks.push({
          x1: x + shift,
          y1: y + shift * 0.5,
          x2: x + shift + dx * 0.3,
          y2: y + shift * 0.5 + dy * 0.3 + (random.next() - 0.5) * 3,
          width: width,
          alpha: 0.14,
        })
      }
      continue
    }
    for (let line = 0; line < lines; line++) {
      const offset = line * gap
      const share = line === 0 ? 1 : 0.4 + random.next() * 0.4
      scratches.push({
        shape: 'curve',
        x1: x,
        y1: y + offset,
        bendX: x + dx * share / 2,
        bendY: y + dy * share / 2 + offset + bend,
        x2: x + dx * share,
        y2: y + dy * share + offset,
        deep: deep,
      })
    }
  }
  return {
    scratches: scratches,
    marks: marks,
  }
}

/**
 * Paint knocked off a plate, most along its seams where things bang into the edges, the bottom one above all, some
 * round its rivets; the bigger chips rust and weep.
 * @param room The room whose wall it is.
 * @param plate The plate.
 * @param rivets Its rivets.
 */
function chipsOf(room: RoomId, plate: Plate, rivets: Rivet[]): WallChip[] {
  const random = streamOf(room, plate, 'chips')
  const chips: WallChip[] = []
  for (let i = 0; i < 16; i++) {
    const rank = random.next()
    const where = random.next()
    let x = plate.x + random.next() * PLATE_WIDTH
    let y = plate.y + random.next() * COURSE_HEIGHT
    const side = random.next()
    const inset = 3 + random.next() * 12
    if (where < 0.6) {
      if (side < 0.45) {
        y = plate.y + COURSE_HEIGHT - inset
      } else if (side < 0.7) {
        y = plate.y + inset + 10
      } else if (side < 0.85) {
        x = plate.x + inset + 12
      } else {
        x = plate.x + PLATE_WIDTH - inset
      }
    } else if (where < 0.85) {
      const rivet = rivets[Math.floor(random.next() * rivets.length)] ?? {
        x: x,
        y: y,
      }
      const angle = random.next() * Math.PI * 2
      x = rivet.x + Math.cos(angle) * 4.5
      y = rivet.y + Math.sin(angle) * 4.5
    }
    const size = 0.8 + random.next() ** 2.4 * 4.5
    const corners = Array.from({
      length: 7,
    }, () => 0.6 + random.next() * 0.55)
    const squash = 0.3 + random.next() * 0.45
    const turn = random.next() * Math.PI
    const rusty = random.next() < FINISH.rust * 0.7 && size > 2
    const weep = 10 + random.next() * 50
    if (rank >= FINISH.chips * 0.9) {
      continue
    }
    chips.push({
      x: x,
      y: y,
      size: size,
      squash: squash,
      turn: turn,
      corners: corners,
      rusty: rusty,
      weep: rusty ? weep : 0,
      drift: rusty ? (random.next() - 0.5) * 3 : 0,
    })
  }
  return chips
}

/**
 * Rust blooming round a plate's rivets and along stretches of its top seam, weeping down the paint.
 * @param room The room whose wall it is.
 * @param plate The plate.
 * @param rivets Its rivets.
 */
function rustOf(room: RoomId, plate: Plate, rivets: Rivet[]): {blooms: Bloom[],
  seamRust: SeamRust[],
  weeps: Streak[]} {
  const random = streamOf(room, plate, 'rivet-rust')
  const blooms: Bloom[] = []
  const seamRust: SeamRust[] = []
  const weeps: Streak[] = []
  for (const rivet of rivets) {
    const rank = random.next()
    const radius = 3.5 + random.next() * 4
    const weep = 8 + random.next() ** 1.4 * 90
    const alpha = 0.55 + random.next() * 0.45
    if (rank >= FINISH.rust * 0.26) {
      continue
    }
    blooms.push({
      x: rivet.x,
      y: rivet.y + 0.5,
      radius: radius,
      alpha: 0.45 * alpha,
    })
    weeps.push({
      x: rivet.x,
      y: rivet.y + 1.5,
      length: weep,
      width: 2.5 + radius * 0.35,
      drift: (random.next() - 0.5) * 3,
      tone: 'rust',
      alpha: 0.28 * alpha,
    })
  }
  for (let i = 0; i < 3; i++) {
    const rank = random.next()
    const from = plate.x + random.next() * (PLATE_WIDTH - 40)
    const length = 16 + random.next() * 70
    if (rank >= FINISH.rust * 0.6) {
      continue
    }
    seamRust.push({
      x: from,
      y: plate.y + 2.2,
      length: length,
    })
    const drips = 1 + Math.floor(random.next() * 3)
    for (let drip = 0; drip < drips; drip++) {
      weeps.push({
        x: from + random.next() * length,
        y: plate.y + 3,
        length: 10 + random.next() * 55,
        width: 3 + random.next() * 3,
        drift: (random.next() - 0.5) * 3,
        tone: 'rust',
        alpha: 0.3,
      })
    }
  }
  return {
    blooms: blooms,
    seamRust: seamRust,
    weeps: weeps,
  }
}

/**
 * A plate's rivet heads: some rubbed to bare steel, a few rusted over.
 * @param room The room whose wall it is.
 * @param plate The plate.
 * @param rivets Its rivets.
 */
function rivetHeadsOf(room: RoomId, plate: Plate, rivets: Rivet[]): RivetHead[] {
  const random = streamOf(room, plate, 'rivet-heads')
  return rivets.map((rivet) => {
    const rubbed = random.next() < FINISH.chips * 0.45
    const rusted = random.next() < FINISH.rust * 0.18
    return {
      x: rivet.x,
      y: rivet.y,
      rubbed: rubbed && !rusted,
      rusted: rusted,
    }
  })
}

/**
 * The grime gathered at the foot of a room's wall, at one of its samples: none in the wall's upper half, thicker
 * towards its foot and blotchy at its upper edge, the same whatever part of the wall is painted.
 * @param room The room whose wall it is.
 * @param wallHeight The wall's height, in CSS pixels.
 * @param column The sample's column, GRIME_CELL CSS pixels apart from the wall's left side.
 * @param row Its row, GRIME_CELL CSS pixels apart from the wall's top.
 */
export function lowGrime(room: RoomId, wallHeight: number, column: number, row: number): LowGrime {
  const y = (row + 0.5) * GRIME_CELL
  /**
   * One layer's opacity at the sample.
   * @param layer Names the layer, so each has its own blotches.
   * @param weight Its opacity at its thickest.
   * @param reach How far up the wall it reaches, as a share of the wall's height.
   */
  const layer = (layer: string, weight: number, reach: number): number => {
    const rise = smoothstep(wallHeight * (1 - reach), wallHeight + GRIME_CELL, y)
    if (rise <= 0) {
      return 0
    }
    const blotch = new Random(mixedSeedOf(`${PATTERN}:${room}:${layer}:grime:${column}:${row}`)).next()
    return Math.min(1, rise * rise * (0.35 + blotch * 1.1) * weight)
  }
  return {
    dark: layer('dark', FINISH.grime * 0.62, 0.5),
    grime: layer('grime', FINISH.grime * 0.5, 0.38),
    rust: layer('rust', FINISH.rust * 0.2, 0.22),
  }
}
