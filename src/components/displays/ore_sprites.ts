/**
 * Deposits drawn as the things they are: methane as pointed ice crystals, lithium as round nodules, gold as flecks
 * in a lump of rock, platinum as flat crust plates, uranium as a bulging lump of pitchblende split by bright veins.
 * Sizes are in metres of deposit.
 */
import type {ResourceKind} from '@/game/catalog'

/** The colours one deposit is drawn in */
export interface OrePalette {
  fill: string // the ore
  edge: string // its outline and shaded side
  glint: string // light catching it
  shadow: string // its shadow on the seabed
  host: string // the rock gold sits in
}

/**
 * Draws a deposit standing on the seabed, leaving the context as it found it.
 * @param ctx The drawing context.
 * @param resource What it is.
 * @param x The foot of the deposit, in pixels from the left.
 * @param y The foot of the deposit, in pixels from the top.
 * @param unit Pixels per metre of deposit.
 * @param palette Its colours.
 * @param clock Seconds, for the gold's glints.
 * @param seed Varies the glints between deposits.
 */
export function drawOre(ctx: CanvasRenderingContext2D, resource: ResourceKind, x: number, y: number, unit: number, palette: OrePalette, clock: number, seed: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = palette.shadow
  ctx.beginPath()
  ctx.ellipse(0, 0.4 * unit, 8 * unit, 1.6 * unit, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineJoin = 'round'
  switch (resource) {
    case 'methane':
      drawCrystals(ctx, unit, palette)
      break
    case 'lithium':
      drawNodules(ctx, unit, palette)
      break
    case 'gold':
      drawFlecks(ctx, unit, palette, clock, seed)
      break
    case 'platinum':
      drawCrust(ctx, unit, palette)
      break
    case 'uranium':
      drawVeins(ctx, unit, palette)
      break
    default: {
      // Every resource has its drawing: a new one stops the build here until it gets one. No throw: one error would
      // end the camera's frames for good
      const undrawn: never = resource
      void undrawn
    }
  }
  ctx.restore()
}

/**
 * Pointed ice columns leaning out of a seep.
 * @param ctx The drawing context, its origin at the deposit's foot.
 * @param unit Pixels per metre of deposit.
 * @param palette The deposit's colours.
 */
function drawCrystals(ctx: CanvasRenderingContext2D, unit: number, palette: OrePalette): void {
  // Each crystal: offset along the seabed, width, height and lean, in metres and radians
  const crystals: [number, number, number, number][] = [
    [
      -4.2,
      3,
      6,
      -0.32,
    ],
    [
      3.8,
      2.6,
      5,
      0.4,
    ],
    [
      0,
      3.6,
      8.5,
      0.04,
    ],
    [
      -1.8,
      2.2,
      4.2,
      -0.62,
    ],
    [
      1.9,
      2,
      3.6,
      0.7,
    ],
  ]
  ctx.lineWidth = 1
  for (const [
    dx,
    crystalWidth,
    crystalHeight,
    lean,
  ] of crystals) {
    ctx.save()
    ctx.translate(dx * unit, 0)
    ctx.rotate(lean)
    const halfWidth = (crystalWidth * unit) / 2
    const tip = crystalHeight * unit
    ctx.beginPath()
    ctx.moveTo(-halfWidth, 0)
    ctx.lineTo(-halfWidth, -tip * 0.72)
    ctx.lineTo(0, -tip)
    ctx.lineTo(halfWidth, -tip * 0.72)
    ctx.lineTo(halfWidth, 0)
    ctx.closePath()
    ctx.fillStyle = palette.fill
    ctx.fill()
    ctx.strokeStyle = palette.edge
    ctx.stroke()
    // The shaded facet
    ctx.beginPath()
    ctx.moveTo(0, -tip)
    ctx.lineTo(halfWidth, -tip * 0.72)
    ctx.lineTo(halfWidth, 0)
    ctx.lineTo(0, 0)
    ctx.closePath()
    ctx.globalAlpha = 0.28
    ctx.fillStyle = palette.edge
    ctx.fill()
    ctx.globalAlpha = 1
    // Light down the leading edge
    ctx.strokeStyle = palette.glint
    ctx.beginPath()
    ctx.moveTo(-halfWidth + 1, -tip * 0.68)
    ctx.lineTo(-1, -tip + 2)
    ctx.stroke()
    ctx.restore()
  }
}

/**
 * Round nodules lying on the mud.
 * @param ctx The drawing context, its origin at the deposit's foot.
 * @param unit Pixels per metre of deposit.
 * @param palette The deposit's colours.
 */
function drawNodules(ctx: CanvasRenderingContext2D, unit: number, palette: OrePalette): void {
  // Each nodule: its centre's offset across and up, and its radius, in metres
  const nodules: [number, number, number][] = [
    [
      -5.2,
      -1.9,
      2.3,
    ],
    [
      -0.8,
      -2.6,
      3,
    ],
    [
      3.8,
      -1.8,
      2.1,
    ],
    [
      1.2,
      -1.2,
      1.5,
    ],
    [
      6.4,
      -1.2,
      1.4,
    ],
    [
      -3,
      -0.9,
      1.2,
    ],
  ]
  for (const [
    dx,
    dy,
    radius,
  ] of nodules) {
    ctx.beginPath()
    ctx.arc(dx * unit, dy * unit, radius * unit, 0, Math.PI * 2)
    ctx.fillStyle = palette.fill
    ctx.fill()
    ctx.lineWidth = 1
    ctx.strokeStyle = palette.edge
    ctx.stroke()
    ctx.beginPath()
    ctx.arc((dx - radius * 0.35) * unit, (dy - radius * 0.4) * unit, radius * 0.32 * unit, 0, Math.PI * 2)
    ctx.fillStyle = palette.glint
    ctx.fill()
  }
}

/**
 * Flat plates of crust, stacked and broken.
 * @param ctx The drawing context, its origin at the deposit's foot.
 * @param unit Pixels per metre of deposit.
 * @param palette The deposit's colours.
 */
function drawCrust(ctx: CanvasRenderingContext2D, unit: number, palette: OrePalette): void {
  // Each plate's corners, in metres across and up from the deposit's foot
  const plates: [number, number][][] = [
    [
      [
        -8,
        0,
      ],
      [
        -6.5,
        -2.6,
      ],
      [
        -1,
        -3.4,
      ],
      [
        2.5,
        -2,
      ],
      [
        3,
        0,
      ],
    ],
    [
      [
        -2,
        0,
      ],
      [
        -0.5,
        -2,
      ],
      [
        4.5,
        -3.2,
      ],
      [
        8,
        -1.4,
      ],
      [
        8.2,
        0,
      ],
    ],
    [
      [
        -4.5,
        -2.4,
      ],
      [
        -2.5,
        -5,
      ],
      [
        2,
        -5.4,
      ],
      [
        3.4,
        -3.2,
      ],
      [
        -1,
        -2.7,
      ],
    ],
  ]
  for (const plate of plates) {
    ctx.beginPath()
    plate.forEach(([
      x,
      y,
    ], i) => {
      if (i === 0) {
        ctx.moveTo(x * unit, y * unit)
      } else {
        ctx.lineTo(x * unit, y * unit)
      }
    })
    ctx.closePath()
    ctx.fillStyle = palette.fill
    ctx.fill()
    ctx.lineWidth = 1
    ctx.strokeStyle = palette.edge
    ctx.stroke()
    // The plate's lit upper rim
    const second = plate[1]
    const third = plate[2]
    const fourth = plate[3]
    if (second !== undefined && third !== undefined && fourth !== undefined) {
      ctx.beginPath()
      ctx.moveTo(second[0] * unit, second[1] * unit + 1)
      ctx.lineTo(third[0] * unit, third[1] * unit + 1)
      ctx.lineTo(fourth[0] * unit, fourth[1] * unit + 1)
      ctx.strokeStyle = palette.glint
      ctx.stroke()
    }
  }
}

/**
 * A lump of host rock with gold flecks, one of them catching the light now and then.
 * @param ctx The drawing context, its origin at the deposit's foot.
 * @param unit Pixels per metre of deposit.
 * @param palette The deposit's colours.
 * @param clock Seconds, for the glints.
 * @param seed Varies the glints between deposits.
 */
function drawFlecks(ctx: CanvasRenderingContext2D, unit: number, palette: OrePalette, clock: number, seed: number): void {
  ctx.beginPath()
  ctx.moveTo(-7 * unit, 0)
  ctx.lineTo(-5.5 * unit, -3.5 * unit)
  ctx.lineTo(-1 * unit, -5.2 * unit)
  ctx.lineTo(4 * unit, -4.2 * unit)
  ctx.lineTo(7 * unit, -1.2 * unit)
  ctx.lineTo(7.5 * unit, 0)
  ctx.closePath()
  ctx.fillStyle = palette.host
  ctx.fill()
  ctx.lineWidth = 1
  ctx.strokeStyle = palette.edge
  ctx.stroke()
  // Each fleck: its centre's offset across and up, and its size, in metres
  const flecks: [number, number, number][] = [
    [
      -4,
      -2,
      1,
    ],
    [
      -1,
      -3.6,
      1.2,
    ],
    [
      2.6,
      -2.4,
      1,
    ],
    [
      0.6,
      -1.2,
      0.8,
    ],
    [
      5,
      -1.4,
      0.9,
    ],
    [
      -2.4,
      -0.9,
      0.7,
    ],
  ]
  flecks.forEach(([
    dx,
    dy,
    size,
  ], i) => {
    const fleckX = dx * unit
    const fleckY = dy * unit
    const radius = size * unit
    ctx.beginPath()
    ctx.moveTo(fleckX, fleckY - radius)
    ctx.lineTo(fleckX + radius * 0.8, fleckY)
    ctx.lineTo(fleckX, fleckY + radius * 0.7)
    ctx.lineTo(fleckX - radius * 0.8, fleckY)
    ctx.closePath()
    ctx.fillStyle = palette.fill
    ctx.fill()
    // A four-point glint that comes and goes
    const sparkle = Math.max(0, Math.sin(clock * 2.4 + i * 1.9 + seed))
    if (sparkle > 0.75) {
      const length = radius * 2.8 * (sparkle - 0.75) * 4
      ctx.strokeStyle = palette.glint
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(fleckX - length, fleckY)
      ctx.lineTo(fleckX + length, fleckY)
      ctx.moveTo(fleckX, fleckY - length)
      ctx.lineTo(fleckX, fleckY + length)
      ctx.stroke()
    }
  })
}

/**
 * Pitchblende: a dark lump of rounded swellings, like a bunch of grapes, split by branching veins of light.
 * @param ctx The drawing context, its origin at the deposit's foot.
 * @param unit Pixels per metre of deposit.
 * @param palette The deposit's colours.
 */
function drawVeins(ctx: CanvasRenderingContext2D, unit: number, palette: OrePalette): void {
  // Each swelling over the lump, from its left foot round to its right: the point it ends at, in metres across and up
  // from the deposit's foot, and how far it swells out past the straight line from where it starts, in metres
  const swellings: [number, number, number][] = [
    [
      -6,
      -2.6,
      0.6,
    ],
    [
      -3.2,
      -4.3,
      0.9,
    ],
    [
      0.6,
      -4.7,
      1,
    ],
    [
      3.9,
      -3.7,
      0.9,
    ],
    [
      6.3,
      -1.7,
      0.7,
    ],
    [
      7.4,
      0,
      0.5,
    ],
  ]
  let fromX = -7.4
  let fromY = 0
  ctx.beginPath()
  ctx.moveTo(fromX * unit, fromY * unit)
  for (const [
    toX,
    toY,
    swell,
  ] of swellings) {
    // A curve rises halfway to its control point, so that point sits twice the swell out from the middle of the line
    const length = Math.hypot(toX - fromX, toY - fromY)
    const outX = (toY - fromY) / length
    const outY = (fromX - toX) / length
    const controlX = (fromX + toX) / 2 + outX * swell * 2
    const controlY = (fromY + toY) / 2 + outY * swell * 2
    ctx.quadraticCurveTo(controlX * unit, controlY * unit, toX * unit, toY * unit)
    fromX = toX
    fromY = toY
  }
  ctx.closePath()
  ctx.fillStyle = palette.fill
  ctx.fill()
  ctx.lineWidth = 1
  ctx.strokeStyle = palette.edge
  ctx.stroke()
  // Each vein: the points it runs through, in metres across and up from the deposit's foot, the seam that splits the
  // lump first and the veins branching off it after. They run out past the lump, whose outline cuts them off
  const veins: [number, number][][] = [
    [
      [
        -0.6,
        0,
      ],
      [
        -0.2,
        -1.4,
      ],
      [
        -1.3,
        -2.8,
      ],
      [
        -0.7,
        -4.2,
      ],
      [
        -1.5,
        -6.2,
      ],
    ],
    [
      [
        -0.2,
        -1.4,
      ],
      [
        2,
        -2.2,
      ],
      [
        3,
        -3.6,
      ],
      [
        4.6,
        -5,
      ],
    ],
    [
      [
        -1.3,
        -2.8,
      ],
      [
        -3.4,
        -3,
      ],
      [
        -4.8,
        -4.8,
      ],
    ],
    [
      [
        2,
        -2.2,
      ],
      [
        4.4,
        -1.5,
      ],
      [
        7.6,
        -2,
      ],
    ],
  ]
  ctx.save()
  ctx.clip()
  // The veins glow in their own light, wherever the screen draws a glow round its lines
  ctx.shadowColor = palette.glint
  ctx.strokeStyle = palette.glint
  veins.forEach((vein, veinIndex) => {
    ctx.beginPath()
    vein.forEach(([
      x,
      y,
    ], i) => {
      if (i === 0) {
        ctx.moveTo(x * unit, y * unit)
      } else {
        ctx.lineTo(x * unit, y * unit)
      }
    })
    ctx.lineWidth = veinIndex === 0 ? 1.6 : 1
    ctx.stroke()
  })
  ctx.restore()
}
