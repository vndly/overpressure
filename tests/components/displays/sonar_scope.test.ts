import {describe, it, expect, vi, afterEach, beforeEach} from 'vitest'
import {reactive} from 'vue'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import SonarScope from '@/components/displays/sonar_scope.vue'
import {ROOMS_BOW_TO_STERN} from '@/game/catalog'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

/** A call made on the drawing context */
interface CanvasCall {
  method: string // the method called
  args: unknown[] // what it was called with
}

/**
 * A reactive solo mission on the Kestrel trench, as the game screen makes it, with the player in the control room.
 */
function reactiveMission(): Mission {
  const mission = reactive(new Mission({
    layout: KESTREL_TRENCH,
    crewSize: 1,
    seed: 1,
  })) as Mission
  mission.crew.destination = 'control'
  mission.crew.position = ROOMS_BOW_TO_STERN.indexOf('control')
  return mission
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
    set: () => true,
  })
  return context as CanvasRenderingContext2D
}

/**
 * Lets canvases draw, recording every call, and lays them out at 240 × 240 CSS pixels.
 */
function enableDrawing(): CanvasCall[] {
  const calls: CanvasCall[] = []
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recordingContext(calls))
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(240)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(240)
  return calls
}

/**
 * Mounts the scope of a mission.
 * @param mission The mission whose sonar it is.
 */
function mountScope(mission: Mission) {
  return mount(SonarScope, {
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
 * How many echoes of rock the last frame drew, each a 3 × 3 dot.
 * @param calls The recorded calls.
 */
function rockEchoes(calls: CanvasCall[]): number {
  return calls.filter((call) => call.method === 'fillRect' && call.args[2] === 3 && call.args[3] === 3).length
}

describe('SonarScope', () => {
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

  it('should be an image named as the sonar scope', () => {
    const canvas = mountScope(reactiveMission()).get('canvas')

    expect(canvas.attributes('role')).toBe('img')
    expect(canvas.attributes('aria-label')).toBe('Sonar scope')
  })

  it('should draw nothing while it has no size, and draw again once it has one', () => {
    const calls: CanvasCall[] = []
    const recording = recordingContext(calls)
    // A browser refuses an arc with a negative radius, as a real context does
    const strict = new Proxy(recording, {
      get: (target, property, receiver) => property === 'arc'
        ? (x: number, y: number, radius: number, startAngle: number, endAngle: number) => {
          if (radius < 0) {
            throw new DOMException('The radius provided is negative.', 'IndexSizeError')
          }
          target.arc(x, y, radius, startAngle, endAngle)
        }
        : Reflect.get(target, property, receiver),
    })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(strict)
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(0)
    const height = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(0)
    mountScope(reactiveMission())

    expect(() => {
      drawFrame(calls)
    }).not.toThrow()
    expect(calls.some((call) => call.method === 'arc')).toBe(false)

    width.mockReturnValue(240)
    height.mockReturnValue(240)
    drawFrame(calls)
    expect(calls.some((call) => call.method === 'arc')).toBe(true)
  })

  it('should keep running its frames where canvases cannot draw', () => {
    const mission = reactiveMission()
    mountScope(mission)
    mission.ping()

    expect(() => {
      vi.advanceTimersToNextFrame()
      vi.advanceTimersToNextFrame()
    }).not.toThrow()
  })

  it('should show the boat on the scope only while the sonar has power', async () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    const wrapper = mountScope(mission)

    drawFrame(calls)
    expect(calls.some((call) => call.method === 'ellipse')).toBe(true)

    mission.breakers.tripped.push({
      system: 'sonar',
      puzzleSeed: 1,
    })
    await wrapper.vm.$nextTick()
    drawFrame(calls)

    expect(calls.some((call) => call.method === 'ellipse')).toBe(false)
  })

  it('should light the echoes of a ping once its ring reaches them', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    mountScope(mission)

    expect(mission.ping()).toBe(true)
    expect(mission.sonar.returns.some((echo) => echo.kind === 'rock')).toBe(true)
    drawFrame(calls)
    expect(rockEchoes(calls)).toBe(0)

    mission.time += 1
    drawFrame(calls)
    expect(rockEchoes(calls)).toBeGreaterThan(0)
  })
})
