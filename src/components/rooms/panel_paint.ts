/**
 * Paints the console panels' worn wrinkle paint into pictures a panel lays under its rivets: the wrinkle tile, shared
 * by every panel, and each panel's own wear. A panel's wear picture is kept for a while after the panel goes, so
 * walking back into a room doesn't paint it again.
 */
import {colorChannels, colorWithAlpha, tokenColor} from '@/components/displays/canvas_support'
import {panelWear, TEXTURE_TILE_SIZE, wornSpans, wrinkleTileSteps, type Chip, type ControlSpot, type PaintSurface, type PanelWear, type Scratch, type Streak} from '@/components/rooms/panel_wear'

export const WEAR_PICTURES_KEPT = 48 // wear pictures kept once no panel shows them, the most recently used first
const MOST_PIXELS_PER_CSS_PIXEL = 2 // sharper screens get the wear at this density, to keep it quick to paint
const GRIME_STEP = 4 // CSS pixels between grime samples: grime is soft, so it is worked out coarse and smoothed
const SURFACE_PIXELS_PER_CSS_PIXEL = 1 // the rubbed and worn paint is soft, so it is worked out at most this finely
const PIECE_SIZE = 192 // CSS pixels a side, at most, of each piece a wear picture is cut into: making one big picture stalls a frame
const FRAME_SHARE_MS = 8 // the most painting takes of a frame before it waits for the next, so the game never stalls

/** Each kind of control the panels hold, by the class of the element that holds it */
const CONTROL_KINDS: [string, ControlSpot['kind']][] = [
  [
    '.valve-wheel',
    'wheel',
  ],
  [
    '.crank-wheel',
    'wheel',
  ],
  [
    '.control-lever',
    'lever',
  ],
  [
    '.hold-button',
    'button',
  ],
  [
    '.ping-button',
    'button',
  ],
  [
    '.tool-cabinet-slot',
    'button',
  ],
]

/** The worn paint's colours, from the tokens */
interface Palette {
  panel: string // the paint
  light: string // light on the paint
  dark: string // shade on it
  steel: string // bare steel through it
  rust: string
  grime: string
}

/** One piece of a panel's wear picture, laid edge to edge with the others */
interface Piece {
  url: string // the piece's blob: address
  x: number // its left side on the panel, in CSS pixels
  y: number // its top
  width: number
  height: number
}

/** A panel's wear picture, kept while panels show it and for a while after */
interface KeptPicture {
  pieces: Promise<Piece[] | null> // the picture's pieces, once painted; null where the browser can't paint
  users: number // panels showing it now
}

/** A panel's hold on its wear picture: the picture stays while the panel holds it */
export interface WearHold {
  layers: string | null // the picture's pieces as background layers, or null where the browser can't paint
  release: () => void // lets go of the picture once the panel no longer shows it
}

const wearPictures = new Map<string, KeptPicture>() // by panel, size and controls, the least recently used first
const texturePictures = new Map<number, Promise<string | null>>() // the wrinkle tile, by pixel density
let paintings = 0 // paintings under way or waiting their turn
let line: Promise<unknown> = Promise.resolve() // the paintings, one after another
let sliceStart = 0 // when the painting's share of the current frame began

/**
 * Paints in turn, one picture after another, sharing each frame's slice of time between them.
 * @param work The painting.
 */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (paintings === 0) {
    sliceStart = performance.now()
  }
  paintings++
  const turn = line.then(work).finally(() => {
    paintings--
  })
  line = turn.catch(() => undefined)
  return turn
}

/**
 * Waits for the next frame once the painting has used its slice of this one.
 */
async function breathe(): Promise<void> {
  if (performance.now() - sliceStart < FRAME_SHARE_MS) {
    return
  }
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve()
    })
  })
  sliceStart = performance.now()
}

/**
 * Device pixels per CSS pixel for the pictures.
 */
function pixelRatio(): number {
  return Math.min(MOST_PIXELS_PER_CSS_PIXEL, window.devicePixelRatio || 1)
}

/**
 * The radius of the panels' rounded corners in CSS pixels, half a rem as the panel draws them, which is also how far
 * in its rivets sit; it grows with the browser's font size.
 */
function panelCorner(): number {
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
  return (Number.isFinite(rem) && rem > 0 ? rem : 16) / 2
}

/**
 * Reads the worn paint's colours from the tokens.
 */
function palette(): Palette {
  return {
    panel: tokenColor('--color-panel'),
    light: tokenColor('--color-engraving'),
    dark: tokenColor('--color-plate'),
    steel: tokenColor('--color-bare-steel'),
    rust: tokenColor('--color-rust'),
    grime: tokenColor('--color-grime'),
  }
}

/**
 * Turns a canvas into a picture at a blob: address.
 * @param canvas The painted canvas.
 */
function pictureOf(canvas: HTMLCanvasElement): Promise<string | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(blob === null ? null : URL.createObjectURL(blob))
    }, 'image/png')
  })
}

/**
 * A blank canvas of a size in device pixels, with its context, or null where the browser can't paint.
 * @param width Device pixels across.
 * @param height Device pixels down.
 */
function blankCanvas(width: number, height: number): {canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D} | null {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  // Kept in memory rather than on the graphics card, so turning it into a picture doesn't stall the page
  const ctx = canvas.getContext('2d', {
    willReadFrequently: true,
  })
  return ctx === null ? null : {
    canvas: canvas,
    ctx: ctx,
  }
}

/**
 * Finds a panel's controls by the drawings they are made of, measured from the panel's top left corner in the
 * panel's own CSS pixels, however the room is magnified on screen.
 * @param panel The panel.
 */
export function controlSpots(panel: HTMLElement): ControlSpot[] {
  const box = panel.getBoundingClientRect()
  const magnified = panel.offsetWidth > 0 ? box.width / panel.offsetWidth : 1
  const spots: ControlSpot[] = []
  for (const [
    selector,
    kind,
  ] of CONTROL_KINDS) {
    for (const control of panel.querySelectorAll(selector)) {
      const drawing = control.querySelector('svg') ?? control
      const rect = drawing.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        spots.push({
          kind: kind,
          x: (rect.left - box.left) / magnified,
          y: (rect.top - box.top) / magnified,
          width: rect.width / magnified,
          height: rect.height / magnified,
        })
      }
    }
  }
  return spots
}

/**
 * The wrinkle tile, painted once for the screen's pixel density and shared by every panel; null where the browser
 * can't paint.
 */
export function paintTexture(): Promise<string | null> {
  const ratio = pixelRatio()
  let picture = texturePictures.get(ratio)
  if (picture === undefined) {
    picture = inTurn(() => drawTexture(ratio))
    texturePictures.set(ratio, picture)
    // Where it couldn't be painted, a later panel tries again
    void picture.then((url) => {
      if (url === null) {
        texturePictures.delete(ratio)
      }
    })
  }
  return picture
}

/**
 * Paints the wrinkle tile: light where the paint catches the light, shade where it doesn't, clear elsewhere.
 * @param ratio Device pixels per CSS pixel.
 */
async function drawTexture(ratio: number): Promise<string | null> {
  const size = Math.round(TEXTURE_TILE_SIZE * ratio)
  const surface = blankCanvas(size, size)
  if (surface === null) {
    return null
  }
  const steps = wrinkleTileSteps(size)
  let step = steps.next()
  while (!step.done) {
    await breathe()
    step = steps.next()
  }
  const tones = step.value
  const [
    lightRed,
    lightGreen,
    lightBlue,
  ] = colorChannels(tokenColor('--color-engraving'))
  const [
    darkRed,
    darkGreen,
    darkBlue,
  ] = colorChannels(tokenColor('--color-plate'))
  const image = surface.ctx.createImageData(size, size)
  for (let i = 0; i < tones.length; i++) {
    const tone = tones[i] ?? 0
    const lit = tone > 0
    image.data[i * 4] = lit ? lightRed : darkRed
    image.data[i * 4 + 1] = lit ? lightGreen : darkGreen
    image.data[i * 4 + 2] = lit ? lightBlue : darkBlue
    image.data[i * 4 + 3] = Math.min(235, Math.abs(tone) * 255)
  }
  surface.ctx.putImageData(image, 0, 0)
  return await pictureOf(surface.canvas)
}

/**
 * Holds a panel's wear picture for its size and controls, painting it unless it is kept from before.
 * @param width The panel's width, in CSS pixels.
 * @param height Its height.
 * @param controls Where its controls are.
 * @param name Names the panel, so each panel wears its own way.
 */
export async function holdWear(width: number, height: number, controls: ControlSpot[], name: string): Promise<WearHold> {
  const ratio = pixelRatio()
  const corner = panelCorner()
  const key = [
    name,
    width,
    height,
    ratio,
    corner,
    ...controls.map((spot) => [
      spot.kind,
      spot.x,
      spot.y,
      spot.width,
      spot.height,
    ].map((part) => typeof part === 'number' ? Math.round(part) : part).join(',')),
  ].join('|')
  let kept = wearPictures.get(key)
  if (kept === undefined) {
    kept = {
      pieces: inTurn(() => drawWear(width, height, controls, name, corner, ratio)),
      users: 0,
    }
  } else {
    // Back to the end of the line: the most recently taken or shown are freed last
    wearPictures.delete(key)
  }
  wearPictures.set(key, kept)
  kept.users++
  const held = kept
  const pieces = await held.pieces
  if (pieces === null && wearPictures.get(key) === held) {
    // Where it couldn't be painted, a later panel tries again
    wearPictures.delete(key)
  }
  let released = false
  return {
    layers: pieces === null ? null : pieces.map((piece) => `url("${piece.url}") ${piece.x}px ${piece.y}px / ${piece.width}px ${piece.height}px no-repeat`).join(', '),
    release: () => {
      if (!released) {
        released = true
        held.users--
        // Shown until now, so back to the end of the line: freed after the pictures shown less recently
        if (wearPictures.get(key) === held) {
          wearPictures.delete(key)
          wearPictures.set(key, held)
        }
        freeUnused()
      }
    },
  }
}

/**
 * Frees the least recently used pictures no panel shows, until no more than WEAR_PICTURES_KEPT are kept.
 */
function freeUnused(): void {
  let excess = wearPictures.size - WEAR_PICTURES_KEPT
  for (const [
    key,
    kept,
  ] of wearPictures) {
    if (excess <= 0) {
      return
    }
    if (kept.users === 0) {
      wearPictures.delete(key)
      excess--
      void kept.pieces.then(freePieces)
    }
  }
}

/**
 * Frees the pictures of a wear picture's pieces.
 * @param pieces The pieces, or null when there are none.
 */
function freePieces(pieces: Piece[] | null): void {
  for (const piece of pieces ?? []) {
    URL.revokeObjectURL(piece.url)
  }
}

/**
 * Paints a panel's wear a piece at a time, each at most PIECE_SIZE CSS pixels a side, and turns each into a picture,
 * a frame apart when need be: painting the whole panel and turning it into one picture at once stalls the game.
 * @param width The panel's width, in CSS pixels.
 * @param height Its height.
 * @param ratio Device pixels per CSS pixel.
 * @param paint Paints the panel's wear, in CSS pixels, onto a piece's canvas moved so it shows its own part.
 */
async function piecesOf(width: number, height: number, ratio: number, paint: (ctx: CanvasRenderingContext2D) => void): Promise<Piece[] | null> {
  const pieces: Piece[] = []
  for (let y = 0; y < height; y += PIECE_SIZE) {
    for (let x = 0; x < width; x += PIECE_SIZE) {
      await breathe()
      const pieceWidth = Math.min(PIECE_SIZE, width - x)
      const pieceHeight = Math.min(PIECE_SIZE, height - y)
      const piece = blankCanvas(pieceWidth * ratio, pieceHeight * ratio)
      if (piece === null) {
        freePieces(pieces)
        return null
      }
      piece.ctx.setTransform(ratio, 0, 0, ratio, -x * ratio, -y * ratio)
      paint(piece.ctx)
      const url = await pictureOf(piece.canvas)
      if (url === null) {
        freePieces(pieces)
        return null
      }
      pieces.push({
        url: url,
        x: x,
        y: y,
        width: pieceWidth,
        height: pieceHeight,
      })
    }
  }
  return pieces
}

/**
 * Paints a panel's wear: grime, then the paint rubbed and worn through, then rust and water streaks, chips and
 * scratches; clear where the paint is untouched, so the wrinkle and the paint show through.
 * @param width The panel's width, in CSS pixels.
 * @param height Its height.
 * @param controls Where its controls are.
 * @param name Names the panel.
 * @param corner The radius of the panel's rounded corners, in CSS pixels.
 * @param ratio Device pixels per CSS pixel.
 */
async function drawWear(
  width: number,
  height: number,
  controls: ControlSpot[],
  name: string,
  corner: number,
  ratio: number,
): Promise<Piece[] | null> {
  const wear = panelWear(width, height, controls, name, corner)
  const colors = palette()
  const grime = await grimeOf(wear, width, height, colors)
  const surface = await surfaceOf(wear, controls, width, height, ratio, colors)
  if (grime === null || surface === null) {
    return null
  }
  const tones: Record<Streak['tone'], string> = {
    rust: colors.rust,
    washed: colors.light,
    stain: colors.grime,
  }
  return await piecesOf(width, height, ratio, (ctx) => {
    // Both worked out coarser than the picture, so smoothed as they are laid on
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'low'
    ctx.drawImage(grime, 0, 0, grime.width * GRIME_STEP, grime.height * GRIME_STEP)
    ctx.drawImage(surface, 0, 0, width, height)
    for (const bloom of wear.blooms) {
      const glow = ctx.createRadialGradient(bloom.x, bloom.y, 1, bloom.x, bloom.y, bloom.radius)
      glow.addColorStop(0, colorWithAlpha(colors.rust, bloom.alpha))
      glow.addColorStop(1, colorWithAlpha(colors.rust, 0))
      ctx.fillStyle = glow
      ctx.fillRect(bloom.x - bloom.radius, bloom.y - bloom.radius, bloom.radius * 2, bloom.radius * 2)
    }
    for (const streak of wear.streaks) {
      drawStreak(ctx, streak, tones[streak.tone])
    }
    for (const chip of wear.chips) {
      drawChip(ctx, chip, colors)
    }
    for (const scratch of wear.scratches) {
      drawScratch(ctx, scratch, colors)
    }
  })
}

/**
 * Works the grime out coarse, one point every GRIME_STEP CSS pixels, as a small canvas to be smoothed over the panel;
 * null where the browser can't paint.
 * @param wear The panel's wear.
 * @param width The panel's width, in CSS pixels.
 * @param height Its height.
 * @param colors The worn paint's colours.
 */
async function grimeOf(wear: PanelWear, width: number, height: number, colors: Palette): Promise<HTMLCanvasElement | null> {
  const across = Math.ceil(width / GRIME_STEP)
  const down = Math.ceil(height / GRIME_STEP)
  const coarse = blankCanvas(across, down)
  if (coarse === null) {
    return null
  }
  const [
    red,
    green,
    blue,
  ] = colorChannels(colors.grime)
  const image = coarse.ctx.createImageData(across, down)
  for (let row = 0; row < down; row++) {
    await breathe()
    for (let column = 0; column < across; column++) {
      const offset = (row * across + column) * 4
      image.data[offset] = red
      image.data[offset + 1] = green
      image.data[offset + 2] = blue
      image.data[offset + 3] = wear.grimeAt(column * GRIME_STEP, row * GRIME_STEP) * 255
    }
  }
  coarse.ctx.putImageData(image, 0, 0)
  return coarse.canvas
}

/**
 * Works out the paint rubbed smooth and thin round the controls, and worn through to the steel there and along the
 * edges, point by point only where the paint may be worn, at most once per CSS pixel, as a canvas to be smoothed over
 * the panel; null where the browser can't paint.
 * @param wear The panel's wear.
 * @param controls Where the panel's controls are.
 * @param width The panel's width, in CSS pixels.
 * @param height Its height.
 * @param ratio Device pixels per CSS pixel.
 * @param colors The worn paint's colours.
 */
async function surfaceOf(
  wear: PanelWear,
  controls: ControlSpot[],
  width: number,
  height: number,
  ratio: number,
  colors: Palette,
): Promise<HTMLCanvasElement | null> {
  const fineness = Math.min(ratio, SURFACE_PIXELS_PER_CSS_PIXEL)
  const pixelWidth = Math.max(1, Math.round(width * fineness))
  const pixelHeight = Math.max(1, Math.round(height * fineness))
  const layer = blankCanvas(pixelWidth, pixelHeight)
  if (layer === null) {
    return null
  }
  // Laid in this order, each over the ones before
  const layers = [
    colorChannels(colors.panel),
    colorChannels(colors.light),
    colorChannels(colors.dark),
    colorChannels(colors.steel),
  ]
  const image = layer.ctx.createImageData(pixelWidth, pixelHeight)
  for (let py = 0; py < pixelHeight; py++) {
    await breathe()
    const y = (py + 0.5) / fineness
    for (const [
      from,
      to,
    ] of wornSpans(y, width, height, controls)) {
      const last = Math.min(pixelWidth, Math.ceil(to * fineness))
      for (let px = Math.max(0, Math.floor(from * fineness)); px < last; px++) {
        paintPixel(image.data, py * pixelWidth + px, wear.surfaceAt((px + 0.5) / fineness, y), layers)
      }
    }
  }
  layer.ctx.putImageData(image, 0, 0)
  return layer.canvas
}

/**
 * Lays a worn point's coverages, in order, into one pixel of a picture.
 * @param pixels The picture's pixels.
 * @param index The pixel's place in the picture.
 * @param worn How the paint there is worn.
 * @param layers The colours of the panel's paint, light, shade and bare steel, as channels.
 */
function paintPixel(pixels: Uint8ClampedArray, index: number, worn: PaintSurface, layers: [number, number, number, number][]): void {
  const coverages = [
    worn.rub,
    worn.sheen,
    worn.rim,
    worn.bare,
  ]
  let red = 0
  let green = 0
  let blue = 0
  let alpha = 0
  for (let i = 0; i < layers.length; i++) {
    const coverage = coverages[i] ?? 0
    const color = layers[i]
    if (coverage > 0 && color !== undefined) {
      red = color[0] * coverage + red * (1 - coverage)
      green = color[1] * coverage + green * (1 - coverage)
      blue = color[2] * coverage + blue * (1 - coverage)
      alpha = coverage + alpha * (1 - coverage)
    }
  }
  if (alpha > 0) {
    pixels[index * 4] = red / alpha
    pixels[index * 4 + 1] = green / alpha
    pixels[index * 4 + 2] = blue / alpha
    pixels[index * 4 + 3] = alpha * 255
  }
}

/**
 * Paints a streak running down the paint, wide at its source and fading away.
 * @param ctx The wear canvas, in CSS pixels.
 * @param streak The streak.
 * @param color Its colour.
 */
function drawStreak(ctx: CanvasRenderingContext2D, streak: Streak, color: string): void {
  const {
    x, y, length, width, drift,
  } = streak
  const fading = ctx.createLinearGradient(x, y, x, y + length)
  fading.addColorStop(0, colorWithAlpha(color, streak.alpha))
  fading.addColorStop(0.35, colorWithAlpha(color, streak.alpha * 0.6))
  fading.addColorStop(1, colorWithAlpha(color, 0))
  ctx.fillStyle = fading
  ctx.beginPath()
  ctx.moveTo(x - width / 2, y)
  ctx.quadraticCurveTo(x - width / 2 + drift, y + length * 0.5, x + drift - width * 0.15, y + length)
  ctx.lineTo(x + drift + width * 0.15, y + length)
  ctx.quadraticCurveTo(x + width / 2 + drift, y + length * 0.5, x + width / 2, y)
  ctx.closePath()
  ctx.fill()
}

/**
 * Traces a chip's irregular outline.
 * @param ctx The wear canvas, in CSS pixels.
 * @param chip The chip.
 * @param size Its reach from the centre.
 * @param drop How far below the chip's centre to trace it.
 */
function traceChip(ctx: CanvasRenderingContext2D, chip: Chip, size: number, drop: number): void {
  const count = chip.corners.length
  ctx.beginPath()
  for (let i = 0; i <= count; i++) {
    const angle = (i / count) * Math.PI * 2
    const reach = size * (chip.corners[i % count] ?? 1)
    const localX = Math.cos(angle) * reach
    const localY = Math.sin(angle) * reach * chip.squash
    const pointX = chip.x + localX * Math.cos(chip.turn) - localY * Math.sin(chip.turn)
    const pointY = chip.y + drop + localX * Math.sin(chip.turn) + localY * Math.cos(chip.turn)
    if (i === 0) {
      ctx.moveTo(pointX, pointY)
    } else {
      ctx.lineTo(pointX, pointY)
    }
  }
  ctx.closePath()
}

/**
 * Paints a chip: a hole in the paint, lit on its lower lip and shaded under its upper one, showing bare steel, or
 * only an older, darker coat where it is tiny; a rusted chip weeps rust down the paint.
 * @param ctx The wear canvas, in CSS pixels.
 * @param chip The chip.
 * @param colors The worn paint's colours.
 */
function drawChip(ctx: CanvasRenderingContext2D, chip: Chip, colors: Palette): void {
  traceChip(ctx, chip, chip.size, 0.5)
  ctx.fillStyle = colorWithAlpha(colors.light, 0.35)
  ctx.fill()
  traceChip(ctx, chip, chip.size, 0)
  ctx.fillStyle = colorWithAlpha(colors.dark, 0.6)
  ctx.fill()
  traceChip(ctx, chip, chip.size * 0.86, Math.min(0.6, chip.size * 0.2))
  const shallow = chip.size < 1.5 && !chip.rusty
  if (shallow) {
    ctx.fillStyle = colorWithAlpha(colors.dark, 0.35)
  } else {
    ctx.fillStyle = colorWithAlpha(chip.rusty ? colors.rust : colors.steel, 0.95)
  }
  ctx.fill()
  if (chip.size > 1.8 && !chip.rusty) {
    traceChip(ctx, chip, chip.size * 0.5, 0.3)
    ctx.fillStyle = colorWithAlpha(colors.steel, 0.85)
    ctx.fill()
  }
  if (chip.rusty && chip.weep > 0) {
    drawStreak(ctx, {
      x: chip.x,
      y: chip.y + chip.size * 0.6,
      length: chip.weep,
      width: chip.size * 0.9,
      drift: 0,
      tone: 'rust',
      alpha: 0.35,
    }, colors.rust)
  }
}

/**
 * Traces a scratch.
 * @param ctx The wear canvas, in CSS pixels.
 * @param scratch The scratch.
 */
function traceScratch(ctx: CanvasRenderingContext2D, scratch: Scratch): void {
  ctx.beginPath()
  if (scratch.shape === 'arc') {
    ctx.arc(scratch.x, scratch.y, scratch.radius, scratch.start, scratch.end, scratch.end < scratch.start)
  } else {
    ctx.moveTo(scratch.x1, scratch.y1)
    ctx.quadraticCurveTo(scratch.bendX, scratch.bendY, scratch.x2, scratch.y2)
  }
}

/**
 * Paints a scratch: a bright line where the paint is cut, with its dark groove just above; a light one only scuffs
 * the paint.
 * @param ctx The wear canvas, in CSS pixels.
 * @param scratch The scratch.
 * @param colors The worn paint's colours.
 */
function drawScratch(ctx: CanvasRenderingContext2D, scratch: Scratch, colors: Palette): void {
  ctx.lineCap = 'round'
  ctx.save()
  ctx.translate(0, -0.45)
  traceScratch(ctx, scratch)
  ctx.strokeStyle = colorWithAlpha(colors.dark, scratch.deep ? 0.32 : 0.14)
  ctx.lineWidth = scratch.deep ? 0.8 : 0.6
  ctx.stroke()
  ctx.restore()
  traceScratch(ctx, scratch)
  ctx.strokeStyle = scratch.deep ? colorWithAlpha(colors.steel, 0.7) : colorWithAlpha(colors.light, 0.22)
  ctx.lineWidth = scratch.deep ? 0.7 : 0.6
  ctx.stroke()
}
