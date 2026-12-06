import {describe, it, expect, vi, afterEach, beforeEach} from 'vitest'
import {reactive} from 'vue'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import MiningCamera from '@/components/displays/mining_camera.vue'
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
 * Stops the boat in open water just above the first two methane deposits of the shelf, within the arm's reach of both.
 * @param mission The mission.
 */
function hoverOverMethane(mission: Mission): void {
  mission.body.x = 137.5
  mission.body.y = 230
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
 * Lets canvases draw, recording every call, and lays them out at 320 × 200 CSS pixels.
 */
function enableDrawing(): CanvasCall[] {
  const calls: CanvasCall[] = []
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recordingContext(calls))
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200)
  return calls
}

/**
 * Mounts the arm camera of a mission.
 * @param mission The mission whose camera it is.
 */
function mountCamera(mission: Mission) {
  return mount(MiningCamera, {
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
 * How many circles of a radius the last frame drew.
 * @param calls The recorded calls.
 * @param radius The radius in CSS pixels.
 */
function circles(calls: CanvasCall[], radius: number): number {
  return calls.filter((call) => call.method === 'arc' && call.args[2] === radius).length
}

describe('MiningCamera', () => {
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

  it('should be an image named as the arm camera', () => {
    const canvas = mountCamera(reactiveMission()).get('canvas')

    expect(canvas.attributes('role')).toBe('img')
    expect(canvas.attributes('aria-label')).toBe('Arm camera')
  })

  it('should keep running its frames where canvases cannot draw', () => {
    mountCamera(reactiveMission())

    expect(() => {
      vi.advanceTimersToNextFrame()
      vi.advanceTimersToNextFrame()
    }).not.toThrow()
  })

  it('should ring each deposit within the arm\'s reach', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    mountCamera(mission)

    drawFrame(calls)
    expect(circles(calls, 16)).toBe(0)

    hoverOverMethane(mission)
    drawFrame(calls)
    expect(circles(calls, 16)).toBe(mission.depositsInReach.length)
    expect(circles(calls, 16)).toBe(2)
  })

  it('should show the arm working on the deposit being extracted', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    hoverOverMethane(mission)
    mountCamera(mission)
    const deposit = mission.depositsInReach[0]
    if (deposit === undefined) {
      throw new Error('No deposit in reach')
    }

    drawFrame(calls)
    expect(circles(calls, 20)).toBe(0)

    mission.hold({
      kind: 'extract',
      depositId: deposit.id,
    })
    drawFrame(calls)
    expect(circles(calls, 20)).toBe(1)
  })
})
