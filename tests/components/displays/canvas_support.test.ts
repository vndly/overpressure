import {describe, it, expect, vi, afterEach} from 'vitest'
import {defineComponent, h} from 'vue'
import {mount} from '@vue/test-utils'
import {colorWithAlpha, mixColors, prefersReducedMotion, prepareCanvas, tokenColor, useAnimationFrame} from '@/components/displays/canvas_support'

/**
 * A canvas laid out at a size on screen, as the browser would lay it out.
 * @param width CSS pixels across.
 * @param height CSS pixels down.
 */
function laidOutCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  Object.defineProperty(canvas, 'clientWidth', {
    value: width,
  })
  Object.defineProperty(canvas, 'clientHeight', {
    value: height,
  })
  return canvas
}

/**
 * A component that draws on every frame while mounted.
 * @param draw Called once per frame.
 */
function animatedComponent(draw: () => void) {
  return defineComponent({
    setup: function () {
      useAnimationFrame(draw)
      return () => h('div')
    },
  })
}

describe('canvas_support', () => {
  afterEach(() => {
    document.documentElement.style.removeProperty('--color-test-ink')
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  describe('tokenColor', () => {
    it('should read a colour token from the root element', () => {
      document.documentElement.style.setProperty('--color-test-ink', ' rgba(12, 34, 56, 1) ')

      expect(tokenColor('--color-test-ink')).toBe('rgba(12, 34, 56, 1)')
    })

    it('should fall back to opaque black for a token that is not set', () => {
      expect(tokenColor('--color-test-missing')).toBe('rgba(0, 0, 0, 1)')
    })
  })

  describe('colorWithAlpha', () => {
    it('should give a colour written as rgba another opacity', () => {
      expect(colorWithAlpha('rgba(12, 34, 56, 1)', 0.5)).toBe('rgba(12, 34, 56, 0.5)')
    })

    it('should read a colour the build wrote as hex, short or long', () => {
      expect(colorWithAlpha('#0c2238', 0.25)).toBe('rgba(12, 34, 56, 0.25)')
      expect(colorWithAlpha('#abc', 1)).toBe('rgba(170, 187, 204, 1)')
      expect(colorWithAlpha('#0c223880', 1)).toBe('rgba(12, 34, 56, 1)')
    })

    it('should keep the opacity between 0 and 1', () => {
      expect(colorWithAlpha('rgba(12, 34, 56, 1)', 1.4)).toBe('rgba(12, 34, 56, 1)')
      expect(colorWithAlpha('rgba(12, 34, 56, 1)', -0.2)).toBe('rgba(12, 34, 56, 0)')
    })

    it('should read a colour it does not understand as black', () => {
      expect(colorWithAlpha('papayawhip', 0.5)).toBe('rgba(0, 0, 0, 0.5)')
    })
  })

  describe('mixColors', () => {
    it('should blend two colours, whichever way each is written', () => {
      expect(mixColors('rgba(0, 0, 0, 1)', '#ffffff', 0.5)).toBe('rgba(128, 128, 128, 1)')
      expect(mixColors('rgba(10, 20, 30, 1)', 'rgba(110, 120, 130, 0)', 0.25)).toBe('rgba(35, 45, 55, 0.75)')
    })

    it('should give the first colour at no share and the second at a full share', () => {
      expect(mixColors('#102030', '#405060', 0)).toBe('rgba(16, 32, 48, 1)')
      expect(mixColors('#102030', '#405060', 1)).toBe('rgba(64, 80, 96, 1)')
    })
  })

  describe('prefersReducedMotion', () => {
    it('should follow the reduced motion setting', () => {
      const matchMedia = vi.spyOn(window, 'matchMedia').mockReturnValue({
        matches: true,
      } as MediaQueryList)
      expect(prefersReducedMotion()).toBe(true)
      expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')

      matchMedia.mockReturnValue({
        matches: false,
      } as MediaQueryList)
      expect(prefersReducedMotion()).toBe(false)
    })
  })

  describe('prepareCanvas', () => {
    it('should give nothing to draw on where canvases cannot draw', () => {
      expect(prepareCanvas(laidOutCanvas(200, 100))).toBeNull()
    })

    it('should size the pixel buffer for the display and scale drawing to CSS pixels', () => {
      const setTransform = vi.fn()
      const context = {
        setTransform: setTransform,
      } as unknown as CanvasRenderingContext2D
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context)
      vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2)
      const canvas = laidOutCanvas(200, 100)

      const surface = prepareCanvas(canvas)

      expect(surface).toEqual({
        ctx: context,
        width: 200,
        height: 100,
      })
      expect(canvas.width).toBe(400)
      expect(canvas.height).toBe(200)
      expect(setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0)
    })
  })

  describe('useAnimationFrame', () => {
    it('should draw on every frame from mounting until unmounting', () => {
      vi.useFakeTimers({
        toFake: [
          'requestAnimationFrame',
          'cancelAnimationFrame',
        ],
      })
      const draw = vi.fn()
      const wrapper = mount(animatedComponent(draw))
      expect(draw).not.toHaveBeenCalled()

      vi.advanceTimersToNextFrame()
      vi.advanceTimersToNextFrame()
      expect(draw).toHaveBeenCalledTimes(2)

      wrapper.unmount()
      vi.advanceTimersToNextFrame()
      expect(draw).toHaveBeenCalledTimes(2)
    })
  })
})
