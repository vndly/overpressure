import {describe, it, expect} from 'vitest'
import {resolveBalance} from '@/game/balance'
import {Sonar} from '@/game/sonar'

const balance = resolveBalance(1)

describe('Sonar', () => {
  describe('ping', () => {
    it('should echo off mines and deposits within range, lighting up as the ring reaches them, each deposit telling its resource', () => {
      const sonar = new Sonar(balance)

      sonar.ping(10, {
        x: 150,
        y: 50,
      }, [
        {
          x: 200,
          y: 50,
        },
      ], [
        {
          id: 1,
          resource: 'gold',
          x: 150,
          y: 80,
        },
        {
          id: 2,
          resource: 'uranium',
          x: 150,
          y: 50 + balance.sonarRange + 1,
        },
      ])

      expect(sonar.returns).toHaveLength(2)
      const mine = sonar.returns.find((echo) => echo.kind === 'mine')
      expect(mine?.appearsAt).toBeCloseTo(10 + 50 / balance.sonarRingSpeed)
      const deposit = sonar.returns.find((echo) => echo.kind === 'deposit')
      expect(deposit?.kind === 'deposit' ? deposit.resource : null).toBe('gold')
      expect(deposit?.appearsAt).toBeCloseTo(10 + 30 / balance.sonarRingSpeed)
      expect(sonar.ready).toBe(false)
    })
  })

  describe('step', () => {
    it('should fade returns and be ready again after the cooldown', () => {
      const sonar = new Sonar(balance)
      sonar.ping(0, {
        x: 150,
        y: 50,
      }, [], [])

      sonar.step(balance.sonarCooldown, balance.sonarCooldown)
      expect(sonar.ready).toBe(true)

      sonar.step(1, balance.sonarFadeSeconds + 1)
      expect(sonar.returns).toHaveLength(0)
    })
  })
})
