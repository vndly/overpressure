import {describe, it, expect} from 'vitest'
import {resolveBalance} from '@/game/balance'
import {MissionMap} from '@/game/mission_map'
import {Sonar} from '@/game/sonar'

const balance = resolveBalance(1)

const map = new MissionMap({
  name: 'Wall',
  cellSize: 100,
  rows: ['A.#B'],
  zones: [],
})

describe('Sonar', () => {
  describe('ping', () => {
    it('should echo off rock, mines and deposits within range, lighting up as the ring reaches them', () => {
      const sonar = new Sonar(balance)

      sonar.ping(10, {
        x: 150,
        y: 50,
      }, map, [
        {
          x: 200,
          y: 50,
        },
      ], [
        {
          x: 150,
          y: 50 + balance.sonarRange + 1,
        },
      ])

      const kinds = sonar.returns.map((echo) => echo.kind)
      expect(kinds).toContain('rock')
      expect(kinds).toContain('mine')
      expect(kinds).not.toContain('deposit')
      const mine = sonar.returns.find((echo) => echo.kind === 'mine')
      expect(mine?.appearsAt).toBeCloseTo(10 + 50 / balance.sonarRingSpeed)
      expect(sonar.ready).toBe(false)
    })
  })

  describe('step', () => {
    it('should fade returns and be ready again after the cooldown', () => {
      const sonar = new Sonar(balance)
      sonar.ping(0, {
        x: 150,
        y: 50,
      }, map, [], [])

      sonar.step(balance.sonarCooldown, balance.sonarCooldown)
      expect(sonar.ready).toBe(true)

      sonar.step(1, balance.sonarFadeSeconds + 1)
      expect(sonar.returns).toHaveLength(0)
    })
  })
})
