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
