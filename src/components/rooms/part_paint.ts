/**
 * Paints the worn look of every part beyond the panels and the walls: a drawn control, a box such as a name plate or
 * a button, or a screen's glass. A part is read as it is drawn (a drawing with its styles, or a box from its
 * background, border and corners), its wear is worked out pixel by pixel, painted to its outline in pieces on the
 * panels' painting line, and kept a while after the part goes, so walking back into a room doesn't paint it again.
 * A drawing lays its wear inside itself, its moving parts each carrying their own; a box under its contents; a
 * screen over its picture.
 */
import {onBeforeUnmount, onMounted, ref, watch, type Directive, type Ref} from 'vue'
import {colorChannels, colorWithAlpha, tokenColor} from '@/components/displays/canvas_support'
import {blankCanvas, breathe, drawStreak, inLesserTurn, noPiecesYet, paintPieces, paintTextureTile, piecesReady, pixelRatio, traceChip, traceScratch, type PiecesUnderWay} from '@/components/rooms/panel_paint'
import {seedOf} from '@/components/rooms/panel_wear'
import {MATERIALS, partWearSteps, PART_FINISH, TOKEN_MATERIALS, type Channels, type Material, type MaterialReading, type PartChip, type PartColors, type PartWear} from '@/components/rooms/part_wear'
import {PictureShelf, type Piece, type WearHold} from '@/components/rooms/picture_shelf'

export const PART_PICTURES_KEPT = 256 // part pictures kept once nothing shows them: every room's, so walking back never paints one again
const SETTLE_MS = 200 // a resized part is repainted once it has kept its size this long, not on every frame of a drag
const SMALLEST_WORN = 4 // CSS pixels: a part narrower or shorter than this, not yet laid out, stays as it is
const GLASS_FINENESS = 0.25 // device pixels per CSS pixel a screen's smudges are worked out at: soft, so a quarter-size copy is enough

/** Styles that decide how a drawing looks, copied onto each of its elements so it can be drawn away from the page */
const DRAWN_STYLES = [
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'stroke-dashoffset',
  'opacity',
  'display',
  'visibility',
  'stop-color',
  'stop-opacity',
  'transform',
  'transform-origin',
  'transform-box',
  'clip-path',
  'mask',
  'filter',
  'r',
  'rx',
  'ry',
  'cx',
  'cy',
]

/** A piece of a part's wear, placed in its drawing's own units */
export interface WearImage {
  url: string // the piece's blob: address
  x: number // its left side
  y: number // its top
  width: number
  height: number
}

/** The wear of a drawing: of its fixed parts, and of each moving part, at rest */
export interface DrawingWear {
  fixed: WearImage[]
  moving: WearImage[][] // in the order the moving parts were named
}

/** A moving part of a drawing, which carries its own wear so the wear moves with it */
export interface MovingPart {
  part: string // finds it in the drawing
  rest?: string // the CSS transform it is worn in, inside the drawing's view box; none by default. The drawing lays its wear with the opposite transform
}

/** Where a drawing's parts are, by the classes of its own elements */
export interface DrawingParts {
  moving?: MovingPart[] // in the order the drawing lays their wear
  leftOut?: string // parts the wear leaves alone: needles, cables, glints and lamp light, which come and go
  reading?: MaterialReading // how to read its materials where its colours say too little
}

/** A part as drawn, for its wear: read pixel by pixel at one density, cut to its outline at the pictures' own */
interface DrawnPart {
  worked: HTMLCanvasElement // read pixel by pixel to work its wear out
  workedRatio: number // device pixels per CSS pixel of worked
  shape: HTMLCanvasElement // the outline the wear is cut to, at the pictures' density
}

/** The units of a drawing, and its size on the page */
interface DrawingFrame {
  x: number // the drawing's view box, in its own units
  y: number
  width: number
  height: number
  scale: number // CSS pixels per unit
}

const partPictures = new PictureShelf(PART_PICTURES_KEPT) // by part, size and pixel density

/**
 * Reads the wear's colours and the tokens' materials.
 */
function partColors(): PartColors {
  /**
   * A token's red, green and blue.
   * @param name The token.
   */
  const channels = (name: string): Channels => {
    const [
      red,
      green,
      blue,
    ] = colorChannels(tokenColor(name))
    return [
      red,
      green,
      blue,
    ]
  }
  return {
    light: channels('--color-engraving'),
    dark: channels('--color-plate'),
    steel: channels('--color-bare-steel'),
    grime: channels('--color-grime'),
    bakeliteLight: channels('--color-bakelite-light'),
    ironLight: channels('--color-cast-iron-light'),
    aged: channels('--color-aged'),
    engraving: channels('--color-engraving'),
    tokens: Object.entries(TOKEN_MATERIALS).map(([
      token,
      material,
    ]) => ({
      channels: channels(token),
      material: material,
    })),
  }
}

/**
 * Holds a part's wear picture for its size, painting it unless it is kept from before.
 * @param name Names the part, so each part wears its own way.
 * @param width The part's width, in CSS pixels.
 * @param height Its height.
 * @param read Draws the part as it is now, at a pixel density, onto a canvas of its size; null where it can't.
 * @param reading How to read its materials where its colours say too little.
 * @param wanted Whether the picture is still wanted.
 * @param fineness The most device pixels per CSS pixel its wear is worked out at: soft wear needs fewer.
 */
export async function holdPartWear(
  name: string,
  width: number,
  height: number,
  read: (ratio: number) => Promise<HTMLCanvasElement | null>,
  reading: MaterialReading = {},
  wanted: () => boolean = () => true,
  fineness = Number.POSITIVE_INFINITY,
): Promise<WearHold> {
  const ratio = pixelRatio()
  const key = [
    name,
    Math.round(width),
    Math.round(height),
    ratio,
  ].join('|')
  // Fetched before the turn: the tile is painted in a turn of its own, which would wait behind this one
  const tile = PART_FINISH.relief > 0 ? await paintTextureTile() : null
  // After the panels and walls: a room's panels never wait behind the many parts on them
  return await partPictures.hold(key, async (stillWanted) => {
    const pieces = await inLesserTurn(async () => {
      if (!stillWanted()) {
        return null
      }
      const workedRatio = Math.min(ratio, fineness)
      const worked = await read(workedRatio)
      // Read again at full density where the wear is worked out coarser, so it keeps the part's sharp outline
      const shape = worked === null || workedRatio === ratio ? worked : await read(ratio)
      return worked === null || shape === null ? null : await paintPart({
        worked: worked,
        workedRatio: workedRatio,
        shape: shape,
      }, width, height, ratio, name, reading, tile)
    })
    // Out of turn: the next part paints while the browser makes this one's pictures
    return pieces === null ? null : await piecesReady(pieces)
  }, wanted)
}

/**
 * Paints a part's wear from its drawing, in pieces whose pictures are still being made when it is done; none for a
 * part too small to wear, null where the browser can't paint.
 * @param drawn The part as drawn.
 * @param width The part's width, in CSS pixels.
 * @param height Its height.
 * @param ratio Device pixels per CSS pixel of the pictures.
 * @param name Names the part.
 * @param reading How to read its materials.
 * @param tile The wrinkle tile, or null where there is none.
 */
async function paintPart(
  drawn: DrawnPart,
  width: number,
  height: number,
  ratio: number,
  name: string,
  reading: MaterialReading,
  tile: HTMLCanvasElement | null,
): Promise<PiecesUnderWay | null> {
  const drawing = drawn.worked
  const source = drawing.getContext('2d', {
    willReadFrequently: true,
  })
  if (source === null) {
    return null
  }
  const colors = partColors()
  const steps = partWearSteps({
    pixels: source.getImageData(0, 0, drawing.width, drawing.height).data,
    width: drawing.width,
    height: drawing.height,
    ratio: drawn.workedRatio,
  }, name, colors, reading)
  let step = steps.next()
  while (!step.done) {
    await breathe()
    step = steps.next()
  }
  const wear = step.value
  if (wear === null) {
    return noPiecesYet()
  }
  const worn = blankCanvas(drawing.width, drawing.height)
  const wrinkle = tile === null ? null : wrinkleOf(wear, tile, drawing.width, drawing.height, drawn.workedRatio, name)
  if (worn === null) {
    return null
  }
  const image = worn.ctx.createImageData(drawing.width, drawing.height)
  image.data.set(wear.pixels)
  worn.ctx.putImageData(image, 0, 0)
  return await paintPieces(width, height, ratio, (ctx) => {
    if (wrinkle !== null) {
      ctx.drawImage(wrinkle, 0, 0, width, height)
    }
    ctx.drawImage(worn.canvas, 0, 0, width, height)
    drawMarks(ctx, wear, colors)
    // Only on the part itself
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(drawn.shape, 0, 0, width, height)
    ctx.globalCompositeOperation = 'source-over'
  })
}

/**
 * The panels' wrinkle on a part's paint, at the depth picked for the parts; null where the browser can't paint.
 * @param wear The part's wear, which says where it is painted.
 * @param tile The wrinkle tile.
 * @param width The part's width, in device pixels.
 * @param height Its height.
 * @param ratio Device pixels per CSS pixel.
 * @param name Names the part, so each part shows its own stretch of the wrinkle.
 */
function wrinkleOf(wear: PartWear, tile: HTMLCanvasElement, width: number, height: number, ratio: number, name: string): HTMLCanvasElement | null {
  if (!wear.painted.includes(1)) {
    return null
  }
  const wrinkle = blankCanvas(width, height)
  const keep = blankCanvas(width, height)
  const pattern = wrinkle?.ctx.createPattern(tile, 'repeat') ?? null
  if (wrinkle === null || keep === null || pattern === null) {
    return null
  }
  // Each part shows its own stretch of the tile
  const shift = seedOf(name) % 256 * ratio
  // Over the panels' tile, at the share of the review's relief (0.6) the parts are set to, as the wear lab laid it
  wrinkle.ctx.globalAlpha = Math.min(1, PART_FINISH.relief / 0.6)
  wrinkle.ctx.fillStyle = pattern
  wrinkle.ctx.translate(-shift, -shift)
  wrinkle.ctx.fillRect(shift, shift, width, height)
  wrinkle.ctx.setTransform(1, 0, 0, 1, 0, 0)
  const mask = keep.ctx.createImageData(width, height)
  for (let index = 0; index < wear.painted.length; index++) {
    if (wear.painted[index] === 1) {
      mask.data[index * 4 + 3] = 255
    }
  }
  keep.ctx.putImageData(mask, 0, 0)
  wrinkle.ctx.globalAlpha = 1
  wrinkle.ctx.globalCompositeOperation = 'destination-in'
  wrinkle.ctx.drawImage(keep.canvas, 0, 0)
  return wrinkle.canvas
}

/**
 * Paints a part's chips, scratches, spots and streaks, in CSS pixels.
 * @param ctx The piece's canvas, in CSS pixels.
 * @param wear The part's wear.
 * @param colors The wear's colours.
 */
function drawMarks(ctx: CanvasRenderingContext2D, wear: PartWear, colors: PartColors): void {
  /**
   * A colour as CSS.
   * @param channels Its red, green and blue.
   * @param alpha Its opacity.
   */
  const css = (channels: Channels, alpha: number): string => `rgba(${channels[0]}, ${channels[1]}, ${channels[2]}, ${alpha})`
  const rust = tokenColor('--color-rust')
  const cores: Record<PartChip['core'], string> = {
    steel: css(colors.steel, 0.92),
    rust: colorWithAlpha(rust, 0.92),
    core: css(colors.engraving, 0.92),
    bakelite: css(colors.bakeliteLight, 0.92),
  }
  for (const {
    chip,
    core,
  } of wear.chips) {
    traceChip(ctx, chip, chip.size, 0.4)
    ctx.fillStyle = css(colors.light, 0.3)
    ctx.fill()
    traceChip(ctx, chip, chip.size, 0)
    ctx.fillStyle = css(colors.dark, 0.55)
    ctx.fill()
    traceChip(ctx, chip, chip.size * 0.85, Math.min(0.5, chip.size * 0.2))
    ctx.fillStyle = cores[core]
    ctx.fill()
    if (chip.rusty && chip.weep > 0) {
      drawStreak(ctx, {
        x: chip.x,
        y: chip.y + chip.size * 0.6,
        length: chip.weep,
        width: chip.size * 0.9,
        drift: 0,
        tone: 'rust',
        alpha: 0.35,
      }, rust)
    }
  }
  ctx.lineCap = 'round'
  for (const scratch of wear.scratches) {
    ctx.save()
    ctx.translate(0, -0.4)
    traceScratch(ctx, scratch)
    ctx.strokeStyle = css(colors.dark, scratch.deep ? 0.3 : 0.12)
    ctx.lineWidth = 0.6
    ctx.stroke()
    ctx.restore()
    traceScratch(ctx, scratch)
    ctx.strokeStyle = scratch.deep ? css(colors.steel, 0.65) : css(colors.light, 0.2)
    ctx.lineWidth = scratch.deep ? 0.6 : 0.5
    ctx.stroke()
  }
  for (const spot of wear.spots) {
    const glow = ctx.createRadialGradient(spot.x, spot.y, 0, spot.x, spot.y, spot.radius)
    glow.addColorStop(0, css(colors.aged, 0.5))
    glow.addColorStop(1, css(colors.aged, 0))
    ctx.fillStyle = glow
    ctx.fillRect(spot.x - spot.radius, spot.y - spot.radius, spot.radius * 2, spot.radius * 2)
  }
  const tones: Record<'rust' | 'washed' | 'stain', string> = {
    rust: rust,
    washed: css(colors.light, 1),
    stain: css(colors.grime, 1),
  }
  for (const streak of wear.streaks) {
    drawStreak(ctx, streak, tones[streak.tone])
  }
}

// ==== Reading a part as drawn ====

/**
 * A drawing's view box and its size on the page; null while it isn't laid out.
 * @param svg The drawing.
 */
function frameOf(svg: SVGSVGElement): DrawingFrame | null {
  const box = svg.getBoundingClientRect()
  if (box.width < SMALLEST_WORN || box.height < SMALLEST_WORN) {
    return null
  }
  const [
    x = 0,
    y = 0,
    width = 0,
    height = 0,
  ] = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number)
  const frame = width > 0 && height > 0 ? {
    x: x,
    y: y,
    width: width,
    height: height,
  } : {
    x: 0,
    y: 0,
    width: box.width,
    height: box.height,
  }
  return {
    ...frame,
    scale: Math.min(box.width / frame.width, box.height / frame.height),
  }
}

/**
 * Draws a drawing onto a canvas away from the page, with the styles it has there: only the elements `keep` lets
 * through, the wear and any text left out, an element `keep` gives a transform drawn with it in place of its own.
 * @param svg The drawing.
 * @param frame Its view box and size.
 * @param ratio Device pixels per CSS pixel.
 * @param keep Whether to keep an element, leave it out, or keep it with another transform.
 */
async function drawingOnCanvas(svg: SVGSVGElement, frame: DrawingFrame, ratio: number, keep: (element: Element) => 'keep' | 'drop' | {transform: string}): Promise<HTMLCanvasElement | null> {
  const copy = svg.cloneNode(true) as SVGSVGElement
  const originals = [
    svg,
    ...svg.querySelectorAll('*'),
  ]
  const copies = [
    copy,
    ...copy.querySelectorAll('*'),
  ]
  const dropped: Element[] = []
  originals.forEach((original, index) => {
    const element = copies[index]
    if (element === undefined) {
      return
    }
    const verdict = original.closest('.part-wear') !== null || original.tagName.toLowerCase() === 'text' ? 'drop' : keep(original)
    if (verdict === 'drop') {
      dropped.push(element)
      return
    }
    const style = getComputedStyle(original)
    const declarations = DRAWN_STYLES.map((property) => [
      property,
      style.getPropertyValue(property),
    ]).filter(([
      ,
      value,
    ]) => value !== '' && value !== 'auto').map(([
      property,
      value,
    ]) => `${property}: ${value}`)
    if (typeof verdict === 'object') {
      declarations.push(`transform: ${verdict.transform}`)
    }
    element.setAttribute('style', declarations.join('; '))
    element.removeAttribute('class')
  })
  for (const element of dropped) {
    element.remove()
  }
  const width = frame.width * frame.scale
  const height = frame.height * frame.scale
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copy.setAttribute('viewBox', `${frame.x} ${frame.y} ${frame.width} ${frame.height}`)
  copy.setAttribute('preserveAspectRatio', 'none')
  copy.setAttribute('width', String(width))
  copy.setAttribute('height', String(height))
  const address = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], {
    type: 'image/svg+xml',
  }))
  try {
    const picture = new Image()
    picture.src = address
    await picture.decode()
    const surface = blankCanvas(width * ratio, height * ratio)
    surface?.ctx.drawImage(picture, 0, 0, surface.canvas.width, surface.canvas.height)
    return surface?.canvas ?? null
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(address)
  }
}

/**
 * Draws a box as the page shows it, onto a canvas: its background in its rounded corners, its border, and nothing
 * where something on it wears its own way (a worn drawing, a screen, another worn box); null while it isn't laid out or
 * has no background.
 * @param element The box.
 * @param ratio Device pixels per CSS pixel.
 * @param material The box's material, where its colour says too little.
 */
function boxOnCanvas(element: HTMLElement, ratio: number, material: Material | undefined): HTMLCanvasElement | null {
  const width = element.offsetWidth
  const height = element.offsetHeight
  const style = getComputedStyle(element)
  const background = material === 'glass' ? tokenColor('--color-scope') : style.backgroundColor
  if (width < SMALLEST_WORN || height < SMALLEST_WORN || background === '' || colorChannels(background)[3] === 0) {
    return null
  }
  const surface = blankCanvas(width * ratio, height * ratio)
  if (surface === null) {
    return null
  }
  const {
    ctx,
  } = surface
  ctx.scale(ratio, ratio)
  ctx.beginPath()
  ctx.roundRect(0, 0, width, height, cornersOf(style, width, height))
  ctx.fillStyle = background
  ctx.fill()
  const border = Number.parseFloat(style.borderTopWidth)
  if (border > 0.5 && colorChannels(style.borderTopColor)[3] > 0) {
    ctx.beginPath()
    ctx.roundRect(border / 2, border / 2, width - border, height - border, cornersOf(style, width, height, border / 2))
    ctx.lineWidth = border
    ctx.strokeStyle = style.borderTopColor
    ctx.stroke()
  }
  const box = element.getBoundingClientRect()
  const magnified = box.width / width || 1
  ctx.globalCompositeOperation = 'destination-out'
  for (const inner of element.querySelectorAll('canvas, [data-worn]')) {
    const area = inner.getBoundingClientRect()
    if (area.width > 0 && area.height > 0) {
      ctx.beginPath()
      ctx.roundRect((area.left - box.left) / magnified, (area.top - box.top) / magnified, area.width / magnified, area.height / magnified, cornersOf(getComputedStyle(inner), area.width / magnified, area.height / magnified))
      ctx.fillStyle = 'rgba(0, 0, 0, 1)'
      ctx.fill()
    }
  }
  return surface.canvas
}

/**
 * A box's rounded corners as the page draws them, each across and down, shrunk where they would overlap.
 * @param style The box's computed style.
 * @param width Its width, in CSS pixels.
 * @param height Its height.
 * @param inset How far in to take them, for a border's middle.
 */
function cornersOf(style: CSSStyleDeclaration, width: number, height: number, inset = 0): DOMPointInit[] {
  /**
   * One corner's radii.
   * @param value The corner's radius as computed: one length, or across then down.
   */
  const corner = (value: string): {x: number,
    y: number} => {
    const [
      across,
      down,
    ] = value.split(' ')
    /**
     * A length in CSS pixels.
     * @param part The length, in pixels or a percentage.
     * @param whole What a percentage is of.
     */
    const length = (part: string | undefined, whole: number): number => {
      const amount = Number.parseFloat(part ?? '')
      if (!Number.isFinite(amount)) {
        return 0
      }
      return part?.endsWith('%') === true ? amount / 100 * whole : amount
    }
    return {
      x: length(across, width),
      y: down === undefined ? length(across, height) : length(down, height),
    }
  }
  const corners = [
    corner(style.borderTopLeftRadius),
    corner(style.borderTopRightRadius),
    corner(style.borderBottomRightRadius),
    corner(style.borderBottomLeftRadius),
  ]
  const [
    topLeft,
    topRight,
    bottomRight,
    bottomLeft,
  ] = corners
  let shrink = 1
  if (topLeft !== undefined && topRight !== undefined && bottomRight !== undefined && bottomLeft !== undefined) {
    shrink = Math.min(
      1,
      width / Math.max(1e-6, topLeft.x + topRight.x),
      width / Math.max(1e-6, bottomLeft.x + bottomRight.x),
      height / Math.max(1e-6, topLeft.y + bottomLeft.y),
      height / Math.max(1e-6, topRight.y + bottomRight.y),
    )
  }
  return corners.map((radius) => ({
    x: Math.max(0, radius.x * shrink - inset),
    y: Math.max(0, radius.y * shrink - inset),
  }))
}

// ==== Laying the wear on ====

/** A painted wear a part shows, let go of once the part no longer shows it */
interface Shown {
  release: () => void
}

/** What keeps a part worn */
interface KeptWorn {
  repaint: () => void // paints the part again, on the next frame
  observe: (element: Element) => void // repaints the part once a new size has held a moment
  stop: () => void // lets go of the part's wear, once it goes
}

/**
 * Keeps a part worn: paints it when asked, again once a new size has held a moment, and lets go of its picture when
 * it goes; a painting overtaken by a newer one is dropped.
 * @param paint Paints the part, given whether the painting is still the newest; resolves to what to show, or null
 * when there is nothing to paint.
 * @param show Shows the painted wear, or nothing.
 */
function keepWorn<T extends Shown>(paint: (current: () => boolean) => Promise<T | null>, show: (shown: T | null) => void): KeptWorn {
  let hold: T | null = null
  let painting = 0
  let frame = 0
  let settling = 0
  let resizes: ResizeObserver | null = null
  /**
   * Paints on the next frame, once however many changes come before it.
   */
  const repaint = (): void => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      const turn = ++painting
      void paint(() => turn === painting).then((next) => {
        if (turn !== painting) {
          next?.release()
          return
        }
        hold?.release()
        hold = next
        show(next)
      })
    })
  }
  return {
    repaint: repaint,
    observe: (element) => {
      if (typeof ResizeObserver !== 'undefined') {
        resizes = new ResizeObserver(() => {
          window.clearTimeout(settling)
          settling = window.setTimeout(repaint, SETTLE_MS)
        })
        resizes.observe(element)
      }
    },
    stop: () => {
      painting++
      cancelAnimationFrame(frame)
      window.clearTimeout(settling)
      resizes?.disconnect()
      hold?.release()
      hold = null
    },
  }
}

/**
 * Pieces of a picture, moved into a drawing's own units.
 * @param pieces The pieces, in CSS pixels from the drawing's corner.
 * @param frame The drawing's view box and size.
 */
function inDrawingUnits(pieces: Piece[] | null, frame: DrawingFrame): WearImage[] {
  return (pieces ?? []).map((piece) => ({
    url: piece.url,
    x: frame.x + piece.x / frame.scale,
    y: frame.y + piece.y / frame.scale,
    width: piece.width / frame.scale,
    height: piece.height / frame.scale,
  }))
}

/**
 * Wears a drawing: its fixed parts, and each moving part at rest, which carries its own wear so the wear moves with
 * it. The component lays each as images where it belongs: the fixed wear under the moving parts, each moving part's
 * last inside it.
 * @param drawing The drawing.
 * @param name Names the drawing, so each wears its own way; a drawing that changes its look (a cabinet door opened)
 * gives a new name.
 * @param parts Where its moving parts are, and what the wear leaves alone.
 */
export function useDrawingWear(drawing: Readonly<Ref<SVGSVGElement | null>>, name: () => string, parts: DrawingParts = {}): Ref<DrawingWear> {
  const wear = ref<DrawingWear>({
    fixed: [],
    moving: [],
  })
  const moving = parts.moving ?? []
  const leftOut = parts.leftOut ?? ''
  /**
   * Whether an element is one of the parts the wear leaves alone.
   * @param element The element.
   */
  const isLeftOut = (element: Element): boolean => leftOut !== '' && element.matches(leftOut)
  const worn = keepWorn(async (current) => {
    const svg = drawing.value
    const frame = svg === null ? null : frameOf(svg)
    if (svg === null || frame === null) {
      return null
    }
    const movers = moving.map((part) => svg.querySelector(part.part))
    const width = frame.width * frame.scale
    const height = frame.height * frame.scale
    const named = name()
    /**
     * Draws the drawing for its wear, unless its look or size has changed since the wear was asked for: its picture
     * would be kept under the old name and size. Its repaint is on its way.
     * @param ratio Device pixels per CSS pixel.
     * @param keep Which elements to draw, and how.
     */
    const read = (ratio: number, keep: Parameters<typeof drawingOnCanvas>[3]): Promise<HTMLCanvasElement | null> => {
      const now = frameOf(svg)
      const unchanged = name() === named && now !== null && now.width * now.scale === width && now.height * now.scale === height
      return unchanged ? drawingOnCanvas(svg, frame, ratio, keep) : Promise.resolve(null)
    }
    const fixed = holdPartWear(`${named}-fixed`, width, height, (ratio) => read(ratio, (element) => isLeftOut(element) || movers.includes(element) ? 'drop' : 'keep'), parts.reading, current)
    const moved = movers.map((mover, index) => mover === null ? null : holdPartWear(`${named}-moving-${index}`, width, height, (ratio) => read(ratio, (element) => {
      if (isLeftOut(element)) {
        return 'drop'
      }
      if (element === mover) {
        return {
          transform: moving[index]?.rest ?? 'none',
        }
      }
      return element === svg || element.closest('defs') !== null || element.contains(mover) || mover.contains(element) ? 'keep' : 'drop'
    }), parts.reading, current))
    const all = await Promise.all([
      fixed,
      ...moved,
    ])
    const [
      fixedHold,
      ...movedHolds
    ] = all
    return {
      release: () => {
        for (const hold of all) {
          hold?.release()
        }
      },
      wear: {
        fixed: inDrawingUnits(fixedHold?.pieces ?? null, frame),
        moving: movedHolds.map((hold) => inDrawingUnits(hold?.pieces ?? null, frame)),
      },
    }
  }, (shown) => {
    wear.value = shown?.wear ?? {
      fixed: [],
      moving: [],
    }
  })
  onMounted(() => {
    worn.repaint()
    if (drawing.value !== null) {
      // Marked as wearing its own way, so a worn box it sits on leaves it out
      drawing.value.dataset.worn = ''
      worn.observe(drawing.value)
    }
  })
  watch(name, worn.repaint)
  onBeforeUnmount(worn.stop)
  return wear
}

/** What a worn box keeps while it shows */
interface WornBox {
  worn: KeptWorn
  name: string // the name it wears by
}

const wornBoxes = new WeakMap<HTMLElement, WornBox>()

/**
 * The name a box wears by: the one it is given, else its text.
 * @param element The box.
 * @param given The name it is given, if any.
 */
function boxName(element: HTMLElement, given: string | undefined): string {
  return given ?? `${element.classList[0] ?? element.tagName}-${element.textContent.trim()}`
}

/**
 * Wears a box, such as a name plate, a button or a card: its wear lies under its contents, among its own
 * backgrounds. The value names it, else its text does; the argument says its material where its colour says too
 * little (`v-worn:glass`).
 */
export const vWorn: Directive<HTMLElement, string | undefined> = {
  mounted: (element, binding) => {
    element.dataset.worn = ''
    const material = MATERIALS.find((candidate) => candidate === binding.arg)
    const kept: WornBox = {
      name: boxName(element, binding.value),
      worn: keepWorn(async (current) => {
        const width = element.offsetWidth
        const height = element.offsetHeight
        if (width < SMALLEST_WORN || height < SMALLEST_WORN) {
          return null
        }
        const named = kept.name
        // A box changed since its wear was asked for is not drawn: its picture would be kept under the old name and size
        const unchanged = (): boolean => kept.name === named && element.offsetWidth === width && element.offsetHeight === height
        return await holdPartWear(named, width, height, (ratio) => Promise.resolve(unchanged() ? boxOnCanvas(element, ratio, material) : null), material === undefined ? {} : {
          forced: material,
        }, current)
      }, (hold) => {
        const pieces = hold?.pieces ?? []
        element.style.backgroundImage = pieces.map((piece) => `url("${piece.url}")`).join(', ')
        element.style.backgroundPosition = pieces.map((piece) => `${piece.x}px ${piece.y}px`).join(', ')
        element.style.backgroundSize = pieces.map((piece) => `${piece.width}px ${piece.height}px`).join(', ')
        element.style.backgroundRepeat = pieces.length > 0 ? 'no-repeat' : ''
        element.style.backgroundOrigin = pieces.length > 0 ? 'border-box' : ''
      }),
    }
    wornBoxes.set(element, kept)
    kept.worn.repaint()
    kept.worn.observe(element)
  },
  updated: (element, binding) => {
    const kept = wornBoxes.get(element)
    const name = boxName(element, binding.value)
    if (kept !== undefined && kept.name !== name) {
      kept.name = name
      kept.worn.repaint()
    }
  },
  beforeUnmount: (element) => {
    wornBoxes.get(element)?.worn.stop()
    wornBoxes.delete(element)
  },
}

/**
 * Wears a screen's glass, smudged and dusty over its picture; gives what draws the wear last on each frame.
 * @param screen The screen's canvas.
 * @param name Names the screen.
 * @param round Whether the glass is round, as the sonar scope's is.
 * @returns Draws the wear over the screen, in CSS pixels, once it is painted for the screen's size.
 */
export function useScreenWear(screen: Readonly<Ref<HTMLCanvasElement | null>>, name: string, round = false): (ctx: CanvasRenderingContext2D, width: number, height: number) => void {
  let pictures: {image: HTMLImageElement,
    piece: Piece}[] = []
  let size = ''
  const worn = keepWorn(async (current) => {
    const canvas = screen.value
    if (canvas === null) {
      return null
    }
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    // A screen resized since its wear was asked for is not drawn: its picture would be kept under the old size
    const unchanged = (): boolean => canvas.clientWidth === width && canvas.clientHeight === height
    const hold = await holdPartWear(name, width, height, (ratio) => Promise.resolve(unchanged() ? glassOnCanvas(canvas, ratio, round) : null), {
      forced: 'glass',
    }, current, GLASS_FINENESS)
    return {
      ...hold,
      size: `${width}x${height}`,
    }
  }, (hold) => {
    // The size the wear was painted for, so it is drawn only there, never out of place while a new size is painted
    size = hold?.size ?? ''
    pictures = (hold?.pieces ?? []).map((piece) => {
      const image = new Image()
      image.src = piece.url
      return {
        image: image,
        piece: piece,
      }
    })
  })
  onMounted(() => {
    worn.repaint()
    if (screen.value !== null) {
      worn.observe(screen.value)
    }
  })
  onBeforeUnmount(worn.stop)
  return (ctx, width, height) => {
    if (size !== `${width}x${height}`) {
      return
    }
    // Plainly over the picture, whatever glow or fading the picture left set
    ctx.save()
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    ctx.shadowBlur = 0
    for (const {
      image,
      piece,
    } of pictures) {
      if (image.complete && image.naturalWidth > 0) {
        ctx.drawImage(image, piece.x, piece.y, piece.width, piece.height)
      }
    }
    ctx.restore()
  }
}

/**
 * A screen's glass on a canvas: its shape filled, round or in the screen's own corners; null where the browser can't
 * paint.
 * @param screen The screen.
 * @param ratio Device pixels per CSS pixel.
 * @param round Whether the glass is round.
 */
function glassOnCanvas(screen: HTMLCanvasElement, ratio: number, round: boolean): HTMLCanvasElement | null {
  const width = screen.clientWidth
  const height = screen.clientHeight
  if (width < SMALLEST_WORN || height < SMALLEST_WORN) {
    return null
  }
  const surface = blankCanvas(width * ratio, height * ratio)
  if (surface === null) {
    return null
  }
  surface.ctx.scale(ratio, ratio)
  surface.ctx.beginPath()
  if (round) {
    surface.ctx.arc(width / 2, height / 2, Math.min(width, height) / 2 - 2, 0, Math.PI * 2)
  } else {
    surface.ctx.roundRect(0, 0, width, height, cornersOf(getComputedStyle(screen), width, height))
  }
  surface.ctx.fillStyle = tokenColor('--color-scope')
  surface.ctx.fill()
  return surface.canvas
}
