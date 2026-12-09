/**
 * Paints the bulkhead's worn paint: a room's whole wall for the size it is shown at, plates, seams and rivets
 * included, into pictures laid over the plain plates, as the panels' wear is. The wall is painted a piece at a time,
 * each piece in its own turn in the panels' line, so walking into a room never stalls the game and the room's panels
 * never wait for the whole wall. A wall the bulkhead no longer wants, as the crew turns for another room, is given up.
 * The walls shown most recently are kept, so walking back into a room doesn't paint it again.
 */
import {colorChannels, colorWithAlpha, tokenColor} from '@/components/displays/canvas_support'
import {COURSE_HEIGHT, GRIME_CELL, lowGrime, PLATE_WIDTH, plateWear, platesIn, reaches, SEAM_WASH, type LowGrime, type PlateWear, type Smear, type WallChip} from '@/components/rooms/bulkhead_wear'
import {blankCanvas, breathe, drawStreak, inTurn, paintTextureTile, piecesInTurns, pixelRatio, traceChip, traceScratch} from '@/components/rooms/panel_paint'
import {TEXTURE_TILE_SIZE, type Streak} from '@/components/rooms/panel_wear'
import {PictureShelf, type Piece, type WearHold} from '@/components/rooms/picture_shelf'
import {ROOMS_BOW_TO_STERN, type RoomId} from '@/game/catalog'

export const WALLS_KEPT = ROOMS_BOW_TO_STERN.length // walls kept once no bulkhead shows them, the most recently shown last: every room's, so walking back never paints one again

/** The wall's colours, from the tokens */
interface Palette {
  wall: string // the paint
  fresh: string // a fresher coat of it, lighter
  light: string // light catching the paint
  dark: string // shade, dirt and the seams
  steel: string // bare steel through the paint
  rust: string
  grime: string
}

const walls = new PictureShelf(WALLS_KEPT) // by room, size and pixel density

/**
 * Reads the wall's colours from the tokens.
 */
function palette(): Palette {
  return {
    wall: tokenColor('--color-background'),
    fresh: tokenColor('--color-panel'),
    light: tokenColor('--color-engraving'),
    dark: tokenColor('--color-plate'),
    steel: tokenColor('--color-bare-steel'),
    rust: tokenColor('--color-rust'),
    grime: tokenColor('--color-grime'),
  }
}

/**
 * Holds a room's worn wall for a size, painting it unless it is kept from before.
 * @param width The wall's width, in CSS pixels.
 * @param height Its height.
 * @param room The room whose wall it is.
 * @param wanted Whether the wall is still wanted: once no hold on it wants it, its painting is given up.
 */
export async function holdWall(width: number, height: number, room: RoomId, wanted: () => boolean = () => true): Promise<WearHold> {
  const ratio = pixelRatio()
  const key = [
    room,
    Math.round(width),
    Math.round(height),
    ratio,
  ].join('|')
  return await walls.hold(key, (stillWanted) => {
    // Asked for first, so the wrinkle tile is painted before the wall that waits for it
    return drawWall(width, height, room, ratio, paintTextureTile(), stillWanted)
  }, wanted)
}

/**
 * Paints a room's whole wall: works out each plate's wear and the grime at the wall's foot in one turn, then paints
 * the wall a piece at a time, each in a turn of its own. On each piece, layer by layer across every plate whose wear
 * reaches it, so wear running from one plate onto the next lies in the right order: the paint's shades and its
 * wrinkle, the grime at the wall's foot and in the seams, water streaks, scuffs, chips and rust, then the seams and
 * rivets over all. Null where the browser can't paint, or once the wall is no longer wanted.
 * @param width The wall's width, in CSS pixels.
 * @param height Its height.
 * @param room The room whose wall it is.
 * @param ratio Device pixels per CSS pixel.
 * @param tile The wrinkle tile, once painted; null where it couldn't be.
 * @param wanted Whether the wall is still wanted.
 */
async function drawWall(
  width: number,
  height: number,
  room: RoomId,
  ratio: number,
  tile: Promise<HTMLCanvasElement | null>,
  wanted: () => boolean,
): Promise<Piece[] | null> {
  const colors = palette()
  const wrinkleTile = await tile
  const worked = await inTurn(async () => {
    if (!wanted()) {
      return null
    }
    const wears: PlateWear[] = []
    for (const plate of platesIn(width, height)) {
      await breathe()
      wears.push(plateWear(plate, room, height))
    }
    await breathe()
    const grime = lowGrimeOf(room, width, height, colors)
    return grime === null ? null : {
      wears: wears,
      grime: grime,
    }
  })
  if (worked === null) {
    return null
  }
  const {
    wears, grime,
  } = worked
  return await piecesInTurns(width, height, ratio, (ctx, area) => {
    const here = wears.filter((wear) => reaches(wear.plate, area))
    ctx.fillStyle = colors.wall
    ctx.fillRect(area.x, area.y, area.width, area.height)
    for (const wear of here) {
      paintShade(ctx, wear, colors)
    }
    const wrinkle = wrinkleTile === null ? null : ctx.createPattern(wrinkleTile, 'repeat')
    if (wrinkle !== null && wrinkleTile !== null) {
      for (const wear of here) {
        paintWrinkle(ctx, wear, wrinkle, TEXTURE_TILE_SIZE / wrinkleTile.width)
      }
    }
    // Worked out coarse and smoothed as it is laid on, the same on every piece, so the pieces meet without a seam
    ctx.save()
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    for (const layer of grime) {
      ctx.drawImage(layer, -GRIME_CELL, -GRIME_CELL, layer.width * GRIME_CELL, layer.height * GRIME_CELL)
    }
    ctx.restore()
    for (const wear of here) {
      paintSeamGrime(ctx, wear, colors)
    }
    for (const wear of here) {
      for (const streak of wear.streaks) {
        drawStreak(ctx, streak, streakColor(streak, colors))
      }
    }
    for (const wear of here) {
      paintScuffs(ctx, wear, colors)
    }
    for (const wear of here) {
      for (const chip of wear.chips) {
        paintChip(ctx, chip, colors)
      }
    }
    for (const wear of here) {
      paintRust(ctx, wear, colors)
    }
    for (const wear of here) {
      paintSeams(ctx, wear, colors)
    }
    for (const wear of here) {
      paintRivets(ctx, wear, colors)
    }
  }, wanted)
}

/**
 * The colour a streak is painted in on the wall.
 * @param streak The streak.
 * @param colors The wall's colours.
 */
function streakColor(streak: Streak, colors: Palette): string {
  if (streak.tone === 'rust') {
    return colors.rust
  }
  return streak.tone === 'washed' ? colors.light : colors.dark
}

/**
 * A plate's own shade of the paint, and a rust wash over one gone warm with old grease.
 * @param ctx A piece of the wall's canvas, in the wall's CSS pixels.
 * @param wear The plate's wear.
 * @param colors The wall's colours.
 */
function paintShade(ctx: CanvasRenderingContext2D, wear: PlateWear, colors: Palette): void {
  const {
    plate,
  } = wear
  ctx.fillStyle = colorWithAlpha(wear.shade.tone === 'fresh' ? colors.fresh : colors.dark, wear.shade.alpha)
  ctx.fillRect(plate.x, plate.y, PLATE_WIDTH, COURSE_HEIGHT)
  if (wear.warmth > 0) {
    ctx.fillStyle = colorWithAlpha(colors.rust, wear.warmth)
    ctx.fillRect(plate.x, plate.y, PLATE_WIDTH, COURSE_HEIGHT)
  }
}

/**
 * The panels' wrinkle paint on a plate, shifted so neighbouring plates don't line up.
 * @param ctx A piece of the wall's canvas, in the wall's CSS pixels.
 * @param wear The plate's wear.
 * @param pattern The wrinkle tile as a pattern.
 * @param scale CSS pixels per pixel of the tile.
 */
function paintWrinkle(ctx: CanvasRenderingContext2D, wear: PlateWear, pattern: CanvasPattern, scale: number): void {
  const {
    plate,
  } = wear
  pattern.setTransform(new DOMMatrix().translate(wear.wrinkle.x, wear.wrinkle.y).scale(scale))
  ctx.save()
  ctx.globalAlpha = wear.wrinkle.alpha
  ctx.fillStyle = pattern
  ctx.fillRect(plate.x, plate.y, PLATE_WIDTH, COURSE_HEIGHT)
  ctx.restore()
}

/**
 * The grime gathered at the wall's foot, each of its layers worked out coarse, one sample every GRIME_CELL CSS pixels
 * from a sample beyond the wall's top left corner, as a small canvas to be smoothed over the wall; null where the
 * browser can't paint.
 * @param room The room whose wall it is.
 * @param width The wall's width, in CSS pixels.
 * @param height Its height.
 * @param colors The wall's colours.
 */
function lowGrimeOf(room: RoomId, width: number, height: number, colors: Palette): HTMLCanvasElement[] | null {
  // A sample beyond each side, so the smoothing reaches the wall's edges evenly
  const columns = Math.ceil(width / GRIME_CELL) + 2
  const rows = Math.ceil(height / GRIME_CELL) + 2
  const samples: LowGrime[] = []
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      samples.push(lowGrime(room, height, column - 1, row - 1))
    }
  }
  const layers: [keyof LowGrime, string][] = [
    [
      'dark',
      colors.dark,
    ],
    [
      'grime',
      colors.grime,
    ],
    [
      'rust',
      colors.rust,
    ],
  ]
  const canvases: HTMLCanvasElement[] = []
  for (const [
    layer,
    color,
  ] of layers) {
    const coarse = blankCanvas(columns, rows)
    if (coarse === null) {
      return null
    }
    const [
      red,
      green,
      blue,
    ] = colorChannels(color)
    const image = coarse.ctx.createImageData(columns, rows)
    samples.forEach((sample, index) => {
      image.data[index * 4] = red
      image.data[index * 4 + 1] = green
      image.data[index * 4 + 2] = blue
      image.data[index * 4 + 3] = sample[layer] * 255
    })
    coarse.ctx.putImageData(image, 0, 0)
    canvases.push(coarse.canvas)
  }
  return canvases
}

/**
 * Draws a straight smear with round ends.
 * @param ctx A piece of the wall's canvas, in the wall's CSS pixels.
 * @param smear The smear.
 * @param color Its colour.
 */
function drawSmear(ctx: CanvasRenderingContext2D, smear: Smear, color: string): void {
  ctx.lineCap = 'round'
  ctx.strokeStyle = colorWithAlpha(color, smear.alpha)
  ctx.lineWidth = smear.width
  ctx.beginPath()
  ctx.moveTo(smear.x1, smear.y1)
  ctx.lineTo(smear.x2, smear.y2)
  ctx.stroke()
}

/**
 * Grime packed along a plate's top and left seams, and washed a little down the plate from its top seam.
 * @param ctx A piece of the wall's canvas, in the wall's CSS pixels.
 * @param wear The plate's wear.
 * @param colors The wall's colours.
 */
function paintSeamGrime(ctx: CanvasRenderingContext2D, wear: PlateWear, colors: Palette): void {
  const {
    plate,
  } = wear
  for (const smear of wear.seamGrime) {
    drawSmear(ctx, smear, colors.dark)
  }
  const washed = ctx.createLinearGradient(0, plate.y, 0, plate.y + SEAM_WASH)
  washed.addColorStop(0, colorWithAlpha(colors.grime, wear.seamWash))
  washed.addColorStop(1, colorWithAlpha(colors.grime, 0))
  ctx.fillStyle = washed
  ctx.fillRect(plate.x, plate.y, PLATE_WIDTH, SEAM_WASH)
}

/**
 * A plate's black boot marks, then its scratches: a light one only scuffs the paint, a deep one cuts a dark groove
 * with bare steel at its bottom.
 * @param ctx A piece of the wall's canvas, in the wall's CSS pixels.
 * @param wear The plate's wear.
 * @param colors The wall's colours.
 */
function paintScuffs(ctx: CanvasRenderingContext2D, wear: PlateWear, colors: Palette): void {
  for (const mark of wear.marks) {
    drawSmear(ctx, mark, colors.dark)
  }
  ctx.lineCap = 'round'
  for (const scratch of wear.scratches) {
    traceScratch(ctx, scratch)
    if (scratch.deep) {
      ctx.strokeStyle = colorWithAlpha(colors.dark, 0.45)
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.strokeStyle = colorWithAlpha(colors.steel, 0.32)
      ctx.lineWidth = 0.8
      ctx.stroke()
    } else {
      ctx.strokeStyle = colorWithAlpha(colors.light, 0.07)
      ctx.lineWidth = 1
      ctx.stroke()
    }
  }
}

/**
 * A chip in the wall's dark paint: a faint lit lower lip, a dark hole, and dim bare steel or rust in it; a rusted
 * chip weeps rust down the wall.
 * @param ctx A piece of the wall's canvas, in the wall's CSS pixels.
 * @param chip The chip.
 * @param colors The wall's colours.
 */
function paintChip(ctx: CanvasRenderingContext2D, chip: WallChip, colors: Palette): void {
  traceChip(ctx, chip, chip.size, 0.6)
  ctx.fillStyle = colorWithAlpha(colors.light, 0.1)
  ctx.fill()
  traceChip(ctx, chip, chip.size, 0)
  ctx.fillStyle = colorWithAlpha(colors.dark, 0.6)
  ctx.fill()
  traceChip(ctx, chip, chip.size * 0.82, 0.3)
  ctx.fillStyle = chip.rusty ? colorWithAlpha(colors.rust, 0.7) : colorWithAlpha(colors.steel, 0.24)
  ctx.fill()
  if (chip.rusty) {
    drawStreak(ctx, {
      x: chip.x,
      y: chip.y + chip.size * 0.5,
      length: chip.weep,
      width: chip.size * 1.2,
      drift: chip.drift,
      tone: 'rust',
      alpha: 0.3,
    }, colors.rust)
  }
}

/**
 * Rust blooming round a plate's rivets and along stretches of its top seam, and weeping down the wall.
 * @param ctx A piece of the wall's canvas, in the wall's CSS pixels.
 * @param wear The plate's wear.
 * @param colors The wall's colours.
 */
function paintRust(ctx: CanvasRenderingContext2D, wear: PlateWear, colors: Palette): void {
  for (const bloom of wear.blooms) {
    const glow = ctx.createRadialGradient(bloom.x, bloom.y, 0, bloom.x, bloom.y, bloom.radius)
    glow.addColorStop(0, colorWithAlpha(colors.rust, bloom.alpha))
    glow.addColorStop(1, colorWithAlpha(colors.rust, 0))
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(bloom.x, bloom.y, bloom.radius, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.lineCap = 'butt'
  ctx.strokeStyle = colorWithAlpha(colors.rust, 0.3)
  ctx.lineWidth = 2
  for (const stretch of wear.seamRust) {
    ctx.beginPath()
    ctx.moveTo(stretch.x, stretch.y)
    ctx.lineTo(stretch.x + stretch.length, stretch.y)
    ctx.stroke()
  }
  for (const weep of wear.weeps) {
    drawStreak(ctx, weep, colors.rust)
  }
}

/**
 * A plate's top and left seams with the light edge their lips catch, as the plain bulkhead draws them.
 * @param ctx A piece of the wall's canvas, in the wall's CSS pixels.
 * @param wear The plate's wear.
 * @param colors The wall's colours.
 */
function paintSeams(ctx: CanvasRenderingContext2D, wear: PlateWear, colors: Palette): void {
  const {
    plate,
  } = wear
  ctx.lineCap = 'butt'
  ctx.strokeStyle = colorWithAlpha(colors.dark, 0.42)
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(plate.x, plate.y + 0.75)
  ctx.lineTo(plate.x + PLATE_WIDTH, plate.y + 0.75)
  ctx.moveTo(plate.x + 0.75, plate.y)
  ctx.lineTo(plate.x + 0.75, plate.y + COURSE_HEIGHT)
  ctx.stroke()
  ctx.strokeStyle = colorWithAlpha(colors.light, 0.06)
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(plate.x, plate.y + 2.25)
  ctx.lineTo(plate.x + PLATE_WIDTH, plate.y + 2.25)
  ctx.moveTo(plate.x + 2.25, plate.y)
  ctx.lineTo(plate.x + 2.25, plate.y + COURSE_HEIGHT)
  ctx.stroke()
}

/**
 * A plate's rivets as the plain bulkhead draws them, with the heads rubbed bare or rusted over.
 * @param ctx A piece of the wall's canvas, in the wall's CSS pixels.
 * @param wear The plate's wear.
 * @param colors The wall's colours.
 */
function paintRivets(ctx: CanvasRenderingContext2D, wear: PlateWear, colors: Palette): void {
  for (const rivet of wear.rivets) {
    ctx.fillStyle = colorWithAlpha(colors.dark, 0.45)
    ctx.beginPath()
    ctx.arc(rivet.x, rivet.y, 2.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = colorWithAlpha(colors.light, 0.13)
    ctx.beginPath()
    ctx.arc(rivet.x - 0.5, rivet.y - 0.6, 0.9, 0, Math.PI * 2)
    ctx.fill()
    if (rivet.rusted) {
      ctx.fillStyle = colorWithAlpha(colors.rust, 0.55)
      ctx.beginPath()
      ctx.arc(rivet.x, rivet.y, 2.3, 0, Math.PI * 2)
      ctx.fill()
    } else if (rivet.rubbed) {
      ctx.strokeStyle = colorWithAlpha(colors.steel, 0.4)
      ctx.lineWidth = 0.9
      ctx.beginPath()
      ctx.arc(rivet.x, rivet.y, 1.7, Math.PI * 0.95, Math.PI * 1.75)
      ctx.stroke()
    }
  }
}
