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

      expect(fontSizes(calls)).toEqual([11])
    })

    it('should shrink its lettering with the chart on a narrow screen', () => {
      const calls = enableDrawing()
      screenIsNarrow(true)
      mountChart(reactiveMission())

      drawFrame(calls)

      expect(fontSizes(calls)).toEqual([7])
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

  it('should plot the boat only while the chart table has power', async () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    const wrapper = mountChart(mission)

    drawFrame(calls)
    expect(callsOf(calls, 'arc').some((args) => args[2] === 9)).toBe(true)

    mission.breakers.tripped.push({
      system: 'chart',
      puzzleSeed: 1,
    })
    await wrapper.vm.$nextTick()
    drawFrame(calls)

    expect(callsOf(calls, 'arc').some((args) => args[2] === 9)).toBe(false)
    expect(callsOf(calls, 'fillText').map((args) => args[0])).toContain('Dock')
  })

  it('should add a mark to the plotted track every two seconds of mission time', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    mountChart(mission)
    /**
     * The track marks drawn in the last frame.
     */
    const marks = (): number => callsOf(calls, 'fillRect').filter((args) => args[2] === 2 && args[3] === 2).length

    drawFrame(calls)
    expect(marks()).toBe(1)

    mission.time = 1
    drawFrame(calls)
    expect(marks()).toBe(1)

    mission.time = 2.5
    drawFrame(calls)
    expect(marks()).toBe(2)
  })
})
