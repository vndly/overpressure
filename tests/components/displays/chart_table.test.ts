import {describe, it, expect, vi, afterEach, beforeEach} from 'vitest'
import {reactive} from 'vue'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import ChartTable from '@/components/displays/chart_table.vue'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

/** A call made on the drawing context */
interface CanvasCall {
  method: string // the method called
  args: unknown[] // what it was called with
}

/**
 * A reactive solo mission on the Kestrel trench, as the game screen makes it.
 */
function reactiveMission(): Mission {
  return reactive(new Mission({
    layout: KESTREL_TRENCH,
    crewSize: 1,
    seed: 1,
  })) as Mission
}

/**
 * A stand-in 2D context that takes every drawing call and records it.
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
    set: (_, property, value) => {
      calls.push({
        method: `set ${String(property)}`,
        args: [value],
      })
      return true
    },
  })
  return context as CanvasRenderingContext2D
}

/**
 * Lets canvases draw, recording every call, and lays them out at 320 × 160 CSS pixels.
 */
function enableDrawing(): CanvasCall[] {
  const calls: CanvasCall[] = []
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recordingContext(calls))
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(160)
  return calls
}

/**
 * Mounts the chart of a mission.
 * @param mission The mission whose chart it is.
 */
function mountChart(mission: Mission) {
  return mount(ChartTable, {
    props: {
      mission: mission,
    },
  })
}

/**
 * Runs the next animation frame, forgetting the calls made before it.
 * @param calls The recorded calls.
 */
function drawFrame(calls: CanvasCall[]): void {
  calls.length = 0
  vi.advanceTimersToNextFrame()
}

/**
 * The calls of one method.
 * @param calls The recorded calls.
 * @param method The method's name.
 */
function callsOf(calls: CanvasCall[], method: string): unknown[][] {
  return calls.filter((call) => call.method === method).map((call) => call.args)
}

/**
 * Where the boat's cursor, a small submarine drawn round the boat's place on the 320 px chart, was drawn in the last frame,
 * or -1 if it wasn't.
 * @param calls The recorded calls.
 * @param mission The mission whose boat it marks.
 */
function cursorAt(calls: CanvasCall[], mission: Mission): number {
  const scale = 320 / mission.map.width
  return calls.findIndex((call) => call.method === 'translate' && call.args[0] === mission.body.x * scale && call.args[1] === mission.body.y * scale)
}

describe('ChartTable', () => {
  enableAutoUnmount(afterEach)

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'requestAnimationFrame',
        'cancelAnimationFrame',
      ],
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  describe('lettering', () => {
    /**
     * Pretends the screen is narrow (64rem or less) or not.
     * @param narrow Whether the narrow-screen media query matches.
     */
    function screenIsNarrow(narrow: boolean): void {
      vi.spyOn(window, 'matchMedia').mockReturnValue({
        matches: narrow,
      } as MediaQueryList)
    }

    /**
     * The font sizes set during a frame, in pixels.
     * @param calls The recorded calls.
     */
    function fontSizes(calls: CanvasCall[]): number[] {
      return callsOf(calls, 'set font').map((args) => Number.parseFloat(String(args[0])))
    }

    it('should keep its desktop lettering on a wide screen, however narrow the chart', () => {
      const calls = enableDrawing()
      screenIsNarrow(false)
      mountChart(reactiveMission())

      drawFrame(calls)

      expect(fontSizes(calls)).toEqual([16])
    })

    it('should shrink its lettering with the chart on a narrow screen', () => {
      const calls = enableDrawing()
      screenIsNarrow(true)
      mountChart(reactiveMission())

      drawFrame(calls)

      expect(fontSizes(calls)).toEqual([9])
    })

    it('should leave the zone names off a phone screen, keeping the rest of its lettering', () => {
      const calls = enableDrawing()
      const mission = reactiveMission()
      vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
        matches: query === '(max-width: 64rem)' || query === '(max-width: 40rem)',
      } as MediaQueryList))
      mountChart(mission)

      drawFrame(calls)

      const texts = callsOf(calls, 'fillText').map((args) => args[0])
      expect(texts).not.toContain('Methane seeps')
      expect(texts).toEqual(expect.arrayContaining([
        '100 m',
        `Depth limit ${mission.balance.depthLimit} m`,
        'Start',
        'Dock',
      ]))
    })

    it('should keep the zone names on a tablet screen', () => {
      const calls = enableDrawing()
      vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
        matches: query === '(max-width: 64rem)',
      } as MediaQueryList))
      mountChart(reactiveMission())

      drawFrame(calls)

      expect(callsOf(calls, 'fillText').map((args) => args[0])).toContain('Methane seeps')
    })

    it('should ask the browser for its screen font as soon as it appears, at the size it letters with', () => {
      const load = vi.fn(() => Promise.resolve([]))
      Object.defineProperty(document, 'fonts', {
        value: {
          load: load,
        },
        configurable: true,
      })
      const calls = enableDrawing()
      screenIsNarrow(false)

      mountChart(reactiveMission())
      expect(load).toHaveBeenCalledTimes(1)

      drawFrame(calls)
      expect(load).toHaveBeenCalledWith(callsOf(calls, 'set font')[0]?.[0])
      Reflect.deleteProperty(document, 'fonts')
    })
  })

  it('should be an image named after the map and shaped like it', () => {
    const mission = reactiveMission()
    const canvas = mountChart(mission).get('canvas')

    expect(canvas.attributes('role')).toBe('img')
    expect(canvas.attributes('aria-label')).toBe('Chart of Kestrel trench')
    expect(canvas.element.style.aspectRatio).toBe(`${mission.map.width} / ${mission.map.height}`)
  })

  it('should keep running its frames where canvases cannot draw', () => {
    mountChart(reactiveMission())

    expect(() => {
      vi.advanceTimersToNextFrame()
      vi.advanceTimersToNextFrame()
    }).not.toThrow()
  })

  it('should mark the depths, the zones, the depth limit, the start and the dock', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    mountChart(mission)

    drawFrame(calls)

    const texts = callsOf(calls, 'fillText').map((args) => args[0])
    expect(texts).toEqual(expect.arrayContaining([
      '100 m',
      'Methane seeps',
      `Depth limit ${mission.balance.depthLimit} m`,
      'Start',
      'Dock',
    ]))
  })

  it('should hatch the water below the depth limit', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    mountChart(mission)

    drawFrame(calls)

    const limit = mission.balance.depthLimit * (320 / mission.map.width)
    const bandAt = calls.findIndex((call) => call.method === 'rect' && call.args[0] === 0 && call.args[1] === limit && call.args[3] === 160 - limit)
    expect(bandAt).toBeGreaterThanOrEqual(0)
    expect(calls[bandAt + 1]?.method).toBe('clip')
  })

  it('should plot the boat only while the chart table has power', async () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    const wrapper = mountChart(mission)

    drawFrame(calls)
    expect(cursorAt(calls, mission)).toBeGreaterThanOrEqual(0)

    mission.breakers.tripped.push({
      system: 'chart',
      puzzleSeed: 1,
    })
    await wrapper.vm.$nextTick()
    drawFrame(calls)

    expect(cursorAt(calls, mission)).toBe(-1)
    expect(callsOf(calls, 'fillText').map((args) => args[0])).toContain('Dock')
  })

  describe('boat cursor', () => {
    /**
     * Pretends the player asked for reduced motion or not; the screen stays wide either way.
     * @param reduced Whether the reduced-motion media query matches.
     */
    function motionIsReduced(reduced: boolean): void {
      vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
        matches: reduced && query.includes('reduced-motion'),
      } as MediaQueryList))
    }

    /**
     * The opacity of the colour the cursor was drawn in, during the last frame.
     * @param calls The recorded calls.
     * @param mission The mission whose boat it marks.
     */
    function cursorOpacity(calls: CanvasCall[], mission: Mission): number {
      const at = cursorAt(calls, mission)
      if (at < 0) {
        throw new Error('No cursor drawn')
      }
      const before = calls.slice(0, at)
      const stroke = before.filter((call) => call.method === 'set strokeStyle').at(-1)
      const channels = String(stroke?.args[0]).match(/[\d.]+/g) ?? []
      return Number(channels[3])
    }

    it('should blink between bright and dim as real time passes', () => {
      const calls = enableDrawing()
      motionIsReduced(false)
      const now = vi.spyOn(performance, 'now').mockReturnValue(0)
      const mission = reactiveMission()
      mountChart(mission)

      drawFrame(calls)
      expect(cursorOpacity(calls, mission)).toBe(1)

      now.mockReturnValue(400)
      drawFrame(calls)
      expect(cursorOpacity(calls, mission)).toBeLessThan(1)
      expect(cursorOpacity(calls, mission)).toBeGreaterThan(0)
    })

    it('should hold steady and bright when the player asked for reduced motion', () => {
      const calls = enableDrawing()
      motionIsReduced(true)
      const now = vi.spyOn(performance, 'now').mockReturnValue(0)
      const mission = reactiveMission()
      mountChart(mission)

      drawFrame(calls)
      expect(cursorOpacity(calls, mission)).toBe(1)

      now.mockReturnValue(400)
      drawFrame(calls)
      expect(cursorOpacity(calls, mission)).toBe(1)
    })
  })

  it('should add a mark to the plotted track every two seconds of mission time, dotting the way between marks', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    mountChart(mission)
    const scale = 320 / mission.map.width
    const startX = mission.body.x
    /**
     * Where the track's dots were drawn in the last frame, across the chart in CSS pixels.
     */
    const dots = (): number[] => callsOf(calls, 'arc').filter((args) => args[2] === 1.1).map((args) => Number(args[0]))

    drawFrame(calls)
    expect(dots()).toEqual([])

    mission.body.x = startX + 100
    mission.time = 1
    drawFrame(calls)
    expect(dots()).toEqual([])

    mission.time = 2.5
    drawFrame(calls)
    const firstStretch = dots()
    expect(firstStretch.length).toBeGreaterThan(0)
    for (const x of firstStretch) {
      expect(x).toBeGreaterThanOrEqual(startX * scale)
      expect(x).toBeLessThanOrEqual((startX + 100) * scale)
    }

    mission.body.x = startX + 200
    mission.time = 4.5
    drawFrame(calls)
    expect(dots().length).toBeGreaterThan(firstStretch.length)
    expect(Math.max(...dots())).toBeGreaterThan((startX + 100) * scale)
  })
})
