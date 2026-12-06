import {describe, it, expect} from 'vitest'
import {drawOre, type OrePalette} from '@/components/displays/ore_sprites'
import {RESOURCES} from '@/game/catalog'

/** A call made on the drawing context */
interface CanvasCall {
  method: string // the method called
  args: unknown[] // what it was called with
}

const PALETTE: OrePalette = {
  fill: 'rgba(1, 1, 1, 1)',
  edge: 'rgba(2, 2, 2, 1)',
  glint: 'rgba(3, 3, 3, 1)',
  shadow: 'rgba(4, 4, 4, 1)',
  host: 'rgba(5, 5, 5, 1)',
}

/**
 * A stand-in 2D context that records every method called on it.
 * @param calls Where the calls are recorded.
 */
function recordingContext(calls: CanvasCall[]): CanvasRenderingContext2D {
  const context: object = new Proxy({}, {
    get: (_, property) => (...args: unknown[]) => {
      calls.push({
        method: String(property),
        args: args,
      })
      return context
    },
    set: () => true,
  })
  return context as CanvasRenderingContext2D
}

/**
 * How many times a method was called.
 * @param calls The recorded calls.
 * @param method The method's name.
 */
function count(calls: CanvasCall[], method: string): number {
  return calls.filter((call) => call.method === method).length
}

describe('ore_sprites', () => {
  describe('drawOre', () => {
    it('should draw every resource standing at its place, leaving the context as it found it', () => {
      for (const resource of RESOURCES) {
        const calls: CanvasCall[] = []

        drawOre(recordingContext(calls), resource, 40, 30, 2, PALETTE, 0, 1)

        expect(calls[0]?.method).toBe('save')
        expect(calls[1]).toEqual({
          method: 'translate',
          args: [
            40,
            30,
          ],
        })
        expect(calls.at(-1)?.method).toBe('restore')
        expect(count(calls, 'save')).toBe(count(calls, 'restore'))
        expect(count(calls, 'fill')).toBeGreaterThan(1)
      }
    })

    it('should draw each resource as a different shape', () => {
      const shapes = RESOURCES.map((resource) => {
        const calls: CanvasCall[] = []
        drawOre(recordingContext(calls), resource, 0, 0, 1, PALETTE, 0, 1)
        return calls.map((call) => call.method).join(',')
      })

      expect(new Set(shapes).size).toBe(RESOURCES.length)
    })

    it('should let gold glint now and then, as time passes', () => {
      /**
       * How many strokes a gold deposit draws at a moment.
       * @param clock Seconds.
       */
      const strokesAt = (clock: number): number => {
        const calls: CanvasCall[] = []
        drawOre(recordingContext(calls), 'gold', 0, 0, 1, PALETTE, clock, 1)
        return count(calls, 'stroke')
      }
      const strokes = Array.from({
        length: 40,
      }, (_, tenth) => strokesAt(tenth / 10))

      expect(new Set(strokes).size).toBeGreaterThan(1)
    })
  })
})
