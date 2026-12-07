/**
 * Helpers shared by the canvas displays: colours from the design tokens, crisp sizing and a frame loop.
 */
import {onBeforeUnmount, onMounted} from 'vue'

/** A canvas ready to draw on in CSS pixels */
export interface DrawingSurface {
  ctx: CanvasRenderingContext2D // drawing context, scaled to CSS pixels
  width: number // CSS pixels across
  height: number // CSS pixels down
}

/**
 * Reads a colour token from :root, such as '--color-phosphor'.
 * @param name The custom property's name.
 */
export function tokenColor(name: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value === '' ? 'rgba(0, 0, 0, 1)' : value
}

/**
 * Reads a colour written as rgb(), rgba() or hex into red, green, blue (0–255) and opacity (0–1). Token colours
 * can come back either way: the production build rewrites opaque rgba() colours as hex. A colour it doesn't
 * understand reads as opaque black.
 * @param color The colour.
 */
export function colorChannels(color: string): [number, number, number, number] {
  const text = color.trim()
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(text)?.[1]
  if (hex !== undefined) {
    const digits = hex.length <= 4 ? [...hex].map((digit) => digit + digit).join('') : hex
    /**
     * One channel of the hex colour, from 0 to 255.
     * @param index The channel's position: 0 red, 1 green, 2 blue, 3 opacity.
     */
    const channel = (index: number): number => Number.parseInt(digits.slice(index * 2, index * 2 + 2), 16)
    return [
      channel(0),
      channel(1),
      channel(2),
      digits.length === 8 ? channel(3) / 255 : 1,
    ]
  }
  const numbers = /^rgba?\(([^)]*)\)$/i.exec(text)?.[1]?.split(/[\s,/]+/).filter((part) => part !== '').map(Number) ?? []
  const [
    red,
    green,
    blue,
    alpha = 1,
  ] = numbers
  if (red === undefined || green === undefined || blue === undefined || numbers.some((value) => Number.isNaN(value))) {
    return [
      0,
      0,
      0,
      1,
    ]
  }
  return [
    red,
    green,
    blue,
    alpha,
  ]
}

/**
 * Writes a colour as rgba(), channels rounded and opacity kept between 0 and 1.
 * @param red From 0 to 255.
 * @param green From 0 to 255.
 * @param blue From 0 to 255.
 * @param alpha From 0 to 1.
 */
function rgbaText(red: number, green: number, blue: number, alpha: number): string {
  const opacity = Number(Math.min(1, Math.max(0, alpha)).toFixed(3))
  return `rgba(${Math.round(red)}, ${Math.round(green)}, ${Math.round(blue)}, ${opacity})`
}

/**
 * The same colour at another opacity, such as a token colour for a glow.
 * @param color The colour, as rgb(), rgba() or hex.
 * @param alpha The opacity, from 0 to 1.
 */
export function colorWithAlpha(color: string, alpha: number): string {
  const [
    red,
    green,
    blue,
  ] = colorChannels(color)
  return rgbaText(red, green, blue, alpha)
}

/**
 * A blend of two colours, opacity included.
 * @param first The colour at no share.
 * @param second The colour at a full share.
 * @param share How far towards the second, from 0 to 1.
 */
export function mixColors(first: string, second: string, share: number): string {
  const from = colorChannels(first)
  const to = colorChannels(second)
  /**
   * One channel of the blend.
   * @param index The channel's position: 0 red, 1 green, 2 blue, 3 opacity.
   */
  const blend = (index: 0 | 1 | 2 | 3): number => from[index] + (to[index] - from[index]) * share
  return rgbaText(blend(0), blend(1), blend(2), blend(3))
}

/**
 * Whether the player asked for less motion, so a display holds still what would flicker, roll or blink.
 */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Matches a canvas's pixel buffer to its size on screen and the display's pixel density.
 * Returns null where canvases can't draw, such as in tests.
 * @param canvas The canvas to prepare.
 */
export function prepareCanvas(canvas: HTMLCanvasElement): DrawingSurface | null {
  const ctx = canvas.getContext('2d')
  if (ctx === null) {
    return null
  }
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  const ratio = window.devicePixelRatio || 1
  const pixelWidth = Math.round(width * ratio)
  const pixelHeight = Math.round(height * ratio)
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth
    canvas.height = pixelHeight
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  return {
    ctx: ctx,
    width: width,
    height: height,
  }
}

/**
 * Calls a function on every animation frame while the component is mounted.
 * @param draw Called once per frame.
 */
export function useAnimationFrame(draw: () => void): void {
  let frame = 0
  /**
   * Draws, then asks for the next frame.
   */
  const loop = (): void => {
    draw()
    frame = requestAnimationFrame(loop)
  }
  onMounted(() => {
    frame = requestAnimationFrame(loop)
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
  })
}
