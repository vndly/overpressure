import {describe, it, expect} from 'vitest'
import {resolveBalance} from '@/game/balance'
import {MissionMap} from '@/game/mission_map'
import {SubmarineBody} from '@/game/submarine_body'

const balance = resolveBalance(1)

// 100 m cells: open water over a rock floor at 300 m
const map = new MissionMap({
  name: 'Basin',
  cellSize: 100,
  rows: [
    'A....',
    '.....',
    '....B',
    '#####',
  ],
  zones: [],
})

// The boat's weight when it neither sinks nor rises, and the same weight in tests that don't care about depth
const NEUTRAL = 200

/**
 * Runs a body for a while with the thrust and the weight fixed.
 * @param body The body to move.
 * @param seconds How long to run it.
 * @param thrust The thrust.
 * @param mass The total weight, neutral by default.
 */
function run(body: SubmarineBody, seconds: number, thrust: number, mass = NEUTRAL): void {
  for (let time = 0; time < seconds; time += 1 / 30) {
    body.step(1 / 30, thrust, mass, NEUTRAL, map, balance)
  }
}

describe('SubmarineBody', () => {
  describe('step', () => {
    it('should gather speed gradually and settle at a top speed', () => {
      const body = new SubmarineBody({
        x: 50,
        y: 150,
      })

      run(body, 1, 1)
      const afterOneSecond = body.speed
      run(body, 40, 1)

      expect(afterOneSecond).toBeGreaterThan(0)
      expect(afterOneSecond).toBeLessThan(body.speed / 2)
      expect(body.speed).toBeCloseTo(balance.thrustAcceleration / balance.horizontalDrag, 1)
    })

    it('should keep coasting after the thrust stops', () => {
      const body = new SubmarineBody({
        x: 50,
        y: 150,
      })
      run(body, 20, 1)

      run(body, 1, 0)

      expect(body.velocityX).toBeGreaterThan(1)
    })

    it('should go slower when heavier than its displacement, and quicker when lighter', () => {
      const bodies = [
        NEUTRAL * 0.8,
        NEUTRAL,
        NEUTRAL * 1.2,
      ].map((mass) => {
        const body = new SubmarineBody({
          x: 50,
          y: 150,
        })
        run(body, 5, 1, mass)
        return body
      })
      const [
        light,
        neutral,
        heavy,
      ] = bodies.map((body) => body.velocityX)

      expect(light).toBeGreaterThan(neutral ?? Infinity)
      expect(heavy).toBeLessThan(neutral ?? 0)
    })

    it('should go at most a quarter quicker ahead, and rise or sink no faster than the top vertical speed', () => {
      const light = new SubmarineBody({
        x: 50,
        y: 60,
      })
      const heavy = new SubmarineBody({
        x: 50,
        y: 20,
      })

      run(light, 40, 1, NEUTRAL / 2)
      run(heavy, 40, 0, NEUTRAL * 2)

      const topSpeed = (balance.thrustAcceleration / balance.horizontalDrag) * balance.maxLightBoost
      expect(light.velocityX).toBeCloseTo(topSpeed, 1)
      expect(light.depth).toBe(balance.surfaceClearance)
      expect(heavy.velocityY).toBeCloseTo(balance.maxVerticalSpeed, 1)
      expect(heavy.velocityY).toBeLessThanOrEqual(balance.maxVerticalSpeed)
    })

    it('should rise no faster than the top vertical speed, however light', () => {
      const body = new SubmarineBody({
        x: 50,
        y: 290,
      })

      run(body, 15, 0, NEUTRAL / 2)

      expect(body.velocityY).toBeCloseTo(-balance.maxVerticalSpeed, 1)
      expect(body.velocityY).toBeGreaterThanOrEqual(-balance.maxVerticalSpeed)
    })

    it('should hold its depth while it weighs what it displaces', () => {
      const body = new SubmarineBody({
        x: 50,
        y: 150,
      })

      run(body, 30, 0)

      expect(body.depth).toBe(150)
      expect(body.speed).toBe(0)
    })

    it('should sink while heavier than its displacement, faster the heavier, and rise while lighter', () => {
      const slight = new SubmarineBody({
        x: 50,
        y: 100,
      })
      const heavy = new SubmarineBody({
        x: 50,
        y: 100,
      })
      const light = new SubmarineBody({
        x: 50,
        y: 100,
      })

      run(slight, 5, 0, NEUTRAL + 5)
      run(heavy, 5, 0, NEUTRAL + 20)
      run(light, 5, 0, NEUTRAL - 20)

      expect(slight.depth).toBeGreaterThan(100)
      expect(heavy.depth).toBeGreaterThan(slight.depth)
      expect(light.depth).toBeLessThan(100)
    })

    it('should settle at a sink speed set by its weight against its displacement', () => {
      const body = new SubmarineBody({
        x: 50,
        y: 20,
      })

      run(body, 20, 0, NEUTRAL + 20)

      const pull = (balance.sinkAcceleration * 20) / (NEUTRAL + 20)
      expect(body.velocityY).toBeCloseTo(pull / balance.verticalDrag, 1)
    })

    it('should not rise above the surface clearance', () => {
      const body = new SubmarineBody({
        x: 50,
        y: 50,
      })

      run(body, 60, 0, NEUTRAL - 40)

      expect(body.depth).toBe(balance.surfaceClearance)
    })

    it('should come to rest on the seabed without a harmful impact when it settles slowly', () => {
      const body = new SubmarineBody({
        x: 250,
        y: 291,
      })
      let hardest = 0

      for (let time = 0; time < 60; time += 1 / 30) {
        const collision = body.step(1 / 30, 0, NEUTRAL + 2, NEUTRAL, map, balance)
        hardest = Math.max(hardest, collision?.speed ?? 0)
      }

      expect(hardest).toBeGreaterThan(0)
      expect(hardest).toBeLessThan(balance.collisionMinimumSpeed)
      expect(body.speed).toBeLessThan(balance.steadySpeed)
      expect(map.isSolid(body.x, body.y + SubmarineBody.HALF_HEIGHT)).toBe(false)
      expect(body.y + SubmarineBody.HALF_HEIGHT).toBeGreaterThan(299)
    })

    it('should bounce off the seabed and report the impact', () => {
      // Its keel 2 m above the floor
      const body = new SubmarineBody({
        x: 250,
        y: 298 - SubmarineBody.HALF_HEIGHT,
      })
      body.velocityY = 4

      const collision = body.step(1, 0, NEUTRAL, NEUTRAL, map, balance)

      expect(collision?.speed).toBeGreaterThan(2)
      expect(body.velocityY).toBeLessThan(0)
      expect(map.isSolid(body.x, body.y + SubmarineBody.HALF_HEIGHT)).toBe(false)
    })

    it('should report where along the hull a bow-first hit lands', () => {
      const body = new SubmarineBody({
        x: 478,
        y: 150,
      })
      body.velocityX = 5

      const collision = body.step(1, 0, NEUTRAL, NEUTRAL, map, balance)

      expect(collision?.offset).toBeGreaterThan(SubmarineBody.HALF_LENGTH / 2)
      expect(body.velocityX).toBeLessThan(0)
    })
  })
})
