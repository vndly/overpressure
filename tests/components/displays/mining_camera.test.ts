import {describe, it, expect, vi, afterEach, beforeEach} from 'vitest'
import {reactive} from 'vue'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import MiningCamera from '@/components/displays/mining_camera.vue'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission, type Deposit} from '@/game/mission'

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
 * The text the last frame wrote on the picture.
 * @param calls The recorded calls.
 */
function texts(calls: CanvasCall[]): string[] {
  return calls.filter((call) => call.method === 'fillText').map((call) => String(call.args[0]))
}

/**
 * The first deposit within the arm's reach.
 * @param mission The mission.
 */
function depositInReach(mission: Mission): Deposit {
  const deposit = mission.depositsInReach[0]
  if (deposit === undefined) {
    throw new Error('No deposit in reach')
  }
  return deposit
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

  it('should tag each deposit within the arm\'s reach', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    mountCamera(mission)

    drawFrame(calls)
    expect(texts(calls).filter((text) => text.endsWith(', in reach'))).toHaveLength(0)

    hoverOverMethane(mission)
    drawFrame(calls)
    expect(texts(calls).filter((text) => text.endsWith(', in reach'))).toHaveLength(mission.depositsInReach.length)
    expect(texts(calls).filter((text) => text.endsWith(', in reach'))).toHaveLength(2)
    expect(texts(calls)).toEqual(expect.arrayContaining(['Methane, in reach']))
  })

  it('should show a blank screen while the arm has no power, and the seabed again once it has power', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    hoverOverMethane(mission)
    mountCamera(mission)

    drawFrame(calls)
    expect(texts(calls)).toEqual(expect.arrayContaining(['Methane, in reach']))

    mission.breakers.tripped.push({
      system: 'miningArm',
      puzzleSeed: 1,
    })
    drawFrame(calls)
    expect(texts(calls)).toEqual([])
    expect(calls.some((call) => call.method === 'stroke')).toBe(false)

    mission.breakers.tripped = []
    mission.grid.blackout = true
    drawFrame(calls)
    expect(texts(calls)).toEqual([])

    mission.grid.blackout = false
    drawFrame(calls)
    expect(texts(calls)).toEqual(expect.arrayContaining(['Methane, in reach']))
  })

  it('should show the arm working on the deposit being extracted, with its progress', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    hoverOverMethane(mission)
    mountCamera(mission)
    const deposit = depositInReach(mission)

    drawFrame(calls)
    expect(texts(calls).some((text) => text.startsWith('Extracting'))).toBe(false)

    mission.hold({
      kind: 'extract',
      depositId: deposit.id,
    })
    drawFrame(calls)
    expect(texts(calls)).toEqual(expect.arrayContaining([
      'Extracting methane',
      '0%',
    ]))

    mission.extractDepositId = deposit.id
    mission.extractSeconds = mission.extractTime(deposit.resource) / 2
    drawFrame(calls)
    expect(texts(calls)).toContain('50%')
  })

  describe('motion', () => {
    /**
     * Sets the reduced motion setting.
     * @param reduced Whether the player asked for less motion.
     */
    function reduceMotion(reduced: boolean): void {
      vi.spyOn(window, 'matchMedia').mockReturnValue({
        matches: reduced,
      } as MediaQueryList)
    }

    /**
     * Draws two frames of the boat hovering over the methane, 0.4 s apart: one while the brackets on a worked deposit
     * would be lit, one while they would be out. Gives the calls each frame made.
     * @param calls The recorded calls.
     * @param working Whether the arm is working on a deposit.
     */
    function twoFramesApart(calls: CanvasCall[], working: boolean): [string, string] {
      const now = vi.spyOn(performance, 'now').mockReturnValue(0)
      const mission = reactiveMission()
      hoverOverMethane(mission)
      if (working) {
        mission.hold({
          kind: 'extract',
          depositId: depositInReach(mission).id,
        })
      }
      mountCamera(mission)
      now.mockReturnValue(1000)
      drawFrame(calls)
      const first = JSON.stringify(calls)
      now.mockReturnValue(1400)
      drawFrame(calls)
      return [
        first,
        JSON.stringify(calls),
      ]
    }

    it('should blink the brackets on the deposit being worked as real time passes', () => {
      const calls = enableDrawing()
      reduceMotion(false)

      const [
        first,
        second,
      ] = twoFramesApart(calls, true)

      expect(second).not.toBe(first)
    })

    it('should hold a picture steady while nothing is being worked', () => {
      const calls = enableDrawing()
      reduceMotion(false)

      const [
        first,
        second,
      ] = twoFramesApart(calls, false)

      expect(second).toBe(first)
    })

    it('should hold the picture still for a player who asked for less motion', () => {
      const calls = enableDrawing()
      reduceMotion(true)

      const [
        first,
        second,
      ] = twoFramesApart(calls, true)

      expect(second).toBe(first)
    })
  })
})
