import {describe, it, expect} from 'vitest'
import {drawOre, type OrePalette} from '@/components/displays/ore_sprites'
import {RESOURCES} from '@/game/catalog'

/** A call made on the drawing context, or a property set on it */
interface CanvasCall {
  method: string // the method called, or the property set
  args: unknown[] // what it was called with, or the value set
}

const PALETTE: OrePalette = {
  fill: 'rgba(1, 1, 1, 1)',
  edge: 'rgba(2, 2, 2, 1)',
  glint: 'rgba(3, 3, 3, 1)',
  shadow: 'rgba(4, 4, 4, 1)',
  host: 'rgba(5, 5, 5, 1)',
}

/**
 * A stand-in 2D context that records every method called on it, and every property set on it.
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
    set: (_, property, value: unknown) => {
      calls.push({
        method: String(property),
        args: [value],
      })
      return true
    },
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

/**
 * The value a property held at each call of a method.
 * @param calls The recorded calls.
 * @param method The method's name, such as stroke.
 * @param property The property's name, such as strokeStyle.
 */
function valuesAt(calls: CanvasCall[], method: string, property: string): unknown[] {
  const values: unknown[] = []
  let value: unknown = undefined
  for (const call of calls) {
    if (call.method === property) {
      value = call.args[0]
    } else if (call.method === method) {
      values.push(value)
    }
  }
  return values
}

/**
 * Every point the paths drawn pass through or curve towards, in pixels from the deposit's foot.
 * @param calls The recorded calls.
 */
function pathPoints(calls: CanvasCall[]): [number, number][] {
  const points: [number, number][] = []
  for (const call of calls) {
    if (call.method === 'moveTo' || call.method === 'lineTo' || call.method === 'quadraticCurveTo') {
      for (let i = 0; i + 1 < call.args.length; i += 2) {
        points.push([
          Number(call.args[i]),
          Number(call.args[i + 1]),
        ])
      }
    }
  }
  return points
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

    it('should draw uranium as a dark lump split by veins of light that stay inside it', () => {
      const calls: CanvasCall[] = []

      drawOre(recordingContext(calls), 'uranium', 0, 0, 1, PALETTE, 0, 1)

      // The strokes after the lump's outline cuts the drawing off at its edge are the veins
      const clipAt = calls.findIndex((call) => call.method === 'clip')
      const outlines = count(calls.slice(0, clipAt), 'stroke')
      const strokeStyles = valuesAt(calls, 'stroke', 'strokeStyle')
      const glows = valuesAt(calls, 'stroke', 'shadowColor')
      expect(valuesAt(calls, 'fill', 'fillStyle')).toEqual([
        PALETTE.shadow,
        PALETTE.fill,
      ])
      expect(clipAt).toBeGreaterThan(-1)
      expect(strokeStyles.slice(0, outlines)).toEqual([PALETTE.edge])
      expect(strokeStyles.length - outlines).toBeGreaterThan(1)
      expect(strokeStyles.slice(outlines).every((style) => style === PALETTE.glint)).toBe(true)
      expect(glows.slice(outlines).every((glow) => glow === PALETTE.glint)).toBe(true)
    })

    it('should draw uranium within its footprint, every point to scale', () => {
      /**
       * Every point of a uranium deposit's paths.
       * @param unit Pixels per metre of deposit.
       */
      const pointsAt = (unit: number): [number, number][] => {
        const calls: CanvasCall[] = []
        drawOre(recordingContext(calls), 'uranium', 0, 0, unit, PALETTE, 0, 1)
        return pathPoints(calls)
      }
      const metres = pointsAt(1)

      expect(metres.length).toBeGreaterThan(0)
      for (const [
        x,
        y,
      ] of metres) {
        expect(Math.abs(x)).toBeLessThanOrEqual(8)
        expect(y).toBeLessThanOrEqual(0)
        expect(y).toBeGreaterThanOrEqual(-6.5)
      }
      expect(pointsAt(3)).toEqual(metres.map(([
        x,
        y,
      ]) => [
        x * 3,
        y * 3,
      ]))
    })
  })
})
