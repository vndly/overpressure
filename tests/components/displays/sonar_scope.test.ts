import {describe, it, expect, vi, afterEach, beforeEach} from 'vitest'
import {reactive} from 'vue'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import SonarScope from '@/components/displays/sonar_scope.vue'
import {ROOMS_BOW_TO_STERN, type ResourceKind} from '@/game/catalog'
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
 * How many lines the last frame traced: the seabed's outlines take hundreds, the scope's own marks a handful.
 * @param calls The recorded calls.
 */
function linesTraced(calls: CanvasCall[]): number {
  return calls.filter((call) => call.method === 'lineTo').length
}

/**
 * Moves the boat right over the first deposit of a resource, 20 m above it, held still.
 * @param mission The mission.
 * @param resource The resource.
 */
function hoverOver(mission: Mission, resource: ResourceKind): void {
  const deposit = mission.deposits.find((candidate) => candidate.resource === resource)
  if (deposit === undefined) {
    throw new Error(`No ${resource} on the map`)
  }
  mission.body.x = deposit.x
  mission.body.y = deposit.y - 20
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
    expect(calls.some((call) => call.method === 'bezierCurveTo')).toBe(true)

    mission.breakers.tripped.push({
      system: 'sonar',
      puzzleSeed: 1,
    })
    await wrapper.vm.$nextTick()
    drawFrame(calls)

    expect(calls.some((call) => call.method === 'bezierCurveTo')).toBe(false)
  })

  it('should light the seabed once the ping\'s ring sweeps out, and fade it out before the next ping', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    hoverOver(mission, 'gold')
    mountScope(mission)

    expect(mission.ping()).toBe(true)
    drawFrame(calls)
    const marksOnly = linesTraced(calls)

    mission.time += 0.1
    drawFrame(calls)
    expect(linesTraced(calls)).toBeGreaterThan(marksOnly + 50)

    mission.time += mission.balance.sonarFadeSeconds
    drawFrame(calls)
    expect(linesTraced(calls)).toBe(marksOnly)
  })

  it('should name each deposit by its resource once the ring reaches it', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    hoverOver(mission, 'gold')
    mountScope(mission)

    expect(mission.ping()).toBe(true)
    drawFrame(calls)
    expect(calls.some((call) => call.method === 'fillText')).toBe(false)

    mission.time += 0.2
    drawFrame(calls)
    expect(calls.some((call) => call.method === 'fillText' && call.args[0] === 'Gold')).toBe(true)
  })

  it('should rest each deposit\'s ring on the seabed\'s line under it', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    hoverOver(mission, 'gold')
    mountScope(mission)
    const deposit = mission.deposits.find((candidate) => candidate.resource === 'gold')
    if (deposit === undefined) {
      throw new Error('No gold on the map')
    }

    expect(mission.ping()).toBe(true)
    mission.time += 0.2
    drawFrame(calls)

    const scale = (240 / 2 - 2) / mission.balance.sonarRange
    const seabed = (deposit.y + mission.map.cellSize / 2 - mission.body.y) * scale
    const ring = calls.find((call) => call.method === 'arc' && call.args[2] === 6 && call.args[0] === 0)
    expect(Number(ring?.args[1]) + 6).toBeCloseTo(seabed)
  })

  it('should circle the arm\'s reach round the boat, to the scope\'s scale', () => {
    const calls = enableDrawing()
    const mission = reactiveMission()
    mountScope(mission)

    drawFrame(calls)

    const radius = 240 / 2 - 2
    const reach = (mission.balance.armReach / mission.balance.sonarRange) * radius
    expect(calls.some((call) => call.method === 'arc' && call.args[0] === 0 && call.args[1] === 0 && Math.abs(Number(call.args[2]) - reach) < 0.01)).toBe(true)
  })
})
