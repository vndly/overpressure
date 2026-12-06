/**
 * The layout of a tripped breaker's wire puzzle: which colours it uses, their order down the wires and their order
 * down the terminals. Repeatable from a seed, and kept out of the component so every seed can be checked quickly.
 */

/** The insulation colour of a wire, each with its --color-wire-* token */
export type WireColor = 'red' | 'yellow' | 'blue' | 'white' | 'green' | 'orange' | 'violet' | 'grey'

/** A puzzle's colours down each side of the box */
export interface WireLayout {
  wires: WireColor[] // the wires coming in on the left, top to bottom
  terminals: WireColor[] // the terminals on the right, top to bottom; the same colours, never in the same order
}

/** Every wire colour a puzzle can use */
const ALL_COLORS: readonly WireColor[] = [
  'red',
  'yellow',
  'blue',
  'white',
  'green',
  'orange',
  'violet',
  'grey',
]

/**
 * Mulberry32: a small, fast generator of repeatable numbers in [0, 1) from a 32-bit seed
 */
function createRandom(seed: number): () => number {
  let state = seed >>> 0

  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Returns a shuffled copy of a list (Fisher–Yates)
 */
function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items]

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const item = result[i]
    const other = result[j]
    if (item !== undefined && other !== undefined) {
      result[i] = other
      result[j] = item
    }
  }

  return result
}

/**
 * Lays out a puzzle: picks its colours and orders the wires and the terminals, never in the same order.
 * @param wireCount How many wires, rounded and kept between 2 and 8.
 * @param seed Picks the colours and both orders.
 */
export function wireLayout(wireCount: number, seed: number): WireLayout {
  const count = Math.min(ALL_COLORS.length, Math.max(2, Math.round(wireCount)))
  const random = createRandom(seed)
  const wires = shuffled(ALL_COLORS, random).slice(0, count)
  let terminals = shuffled(wires, random)
  if (terminals.every((color, i) => color === wires[i])) {
    terminals = [
      ...terminals.slice(1),
      ...terminals.slice(0, 1),
    ]
  }

  return {
    wires: wires,
    terminals: terminals,
  }
}
