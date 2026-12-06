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

/**
 * Runs a body for a while with the levers fixed.
 * @param body The body to move.
 * @param seconds How long to run it.
 * @param thrust The thrust.
 * @param dive The dive.
 * @param mass The total mass.
 */
function run(body: SubmarineBody, seconds: number, thrust: number, dive: number, mass = balance.emptyMass): void {
  for (let time = 0; time < seconds; time += 1 / 30) {
    body.step(1 / 30, thrust, dive, mass, map, balance)
  }
}

describe('SubmarineBody', () => {
  describe('step', () => {
    it('should gather speed gradually and settle at a top speed', () => {
      const body = new SubmarineBody({
        x: 50,
        y: 150,
      })

      run(body, 1, 1, 0)
      const afterOneSecond = body.speed
      run(body, 40, 1, 0)

      expect(afterOneSecond).toBeGreaterThan(0)
      expect(afterOneSecond).toBeLessThan(body.speed / 2)
      expect(body.speed).toBeCloseTo(balance.thrustAcceleration / balance.horizontalDrag, 1)
    })

    it('should keep coasting after the thrust stops', () => {
      const body = new SubmarineBody({
        x: 50,
        y: 150,
      })
      run(body, 20, 1, 0)

      run(body, 1, 0, 0)

      expect(body.velocityX).toBeGreaterThan(1)
    })

    it('should go slower when heavier', () => {
      const light = new SubmarineBody({
        x: 50,
        y: 150,
      })
      const heavy = new SubmarineBody({
        x: 50,
        y: 150,
      })

      run(light, 10, 1, 0)
      run(heavy, 10, 1, 0, balance.emptyMass * 1.5)

      expect(heavy.speed).toBeLessThan(light.speed)
    })

    it('should not rise above the surface clearance', () => {
      const body = new SubmarineBody({
        x: 50,
        y: 50,
      })

      run(body, 30, 0, -1)

      expect(body.depth).toBe(balance.surfaceClearance)
    })

    it('should bounce off the seabed and report the impact', () => {
      const body = new SubmarineBody({
        x: 250,
        y: 292,
      })
      body.velocityY = 4

      const collision = body.step(1, 0, 0, balance.emptyMass, map, balance)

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

      const collision = body.step(1, 0, 0, balance.emptyMass, map, balance)

      expect(collision?.offset).toBeGreaterThan(SubmarineBody.HALF_LENGTH / 2)
      expect(body.velocityX).toBeLessThan(0)
    })
  })

  describe('heading', () => {
    it('should give the angle of travel, positive while diving', () => {
      const body = new SubmarineBody({
        x: 50,
        y: 150,
      })
      body.velocityX = 1
      body.velocityY = 1

      expect(body.heading).toBeCloseTo(45)
    })

    it('should read near level, not straight down, while moving astern almost level', () => {
      const body = new SubmarineBody({
        x: 50,
        y: 150,
      })
      body.velocityX = -3
      body.velocityY = 0.01

      expect(body.heading).toBeCloseTo(0, 0)
    })

    it('should give the dive angle while moving astern', () => {
      const body = new SubmarineBody({
        x: 50,
        y: 150,
      })
      body.velocityX = -1
      body.velocityY = 1

      expect(body.heading).toBeCloseTo(45)
    })
  })
})
