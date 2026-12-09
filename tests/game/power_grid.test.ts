import {describe, it, expect} from 'vitest'
import {resolveBalance} from '@/game/balance'
import {PowerGrid} from '@/game/power_grid'

const balance = resolveBalance(1)

describe('PowerGrid', () => {
  describe('step', () => {
    it('should charge the battery with what the reactor makes, less what the systems draw', () => {
      const grid = new PowerGrid(balance)

      grid.step(1, 3, 1, 0)

      expect(grid.battery).toBeCloseTo(balance.batteryStart + 2)
      expect(grid.load).toBe(1)
    })

    it('should waste what a full battery cannot store, without tripping anything', () => {
      const grid = new PowerGrid(balance)
      grid.battery = balance.batteryCapacity

      const tripped = grid.step(1, 3, 0, 0)

      expect(grid.battery).toBe(balance.batteryCapacity)
      expect(grid.wasted).toBeCloseTo(3)
      expect(tripped).toBe(false)
    })

    it('should black out when the battery cannot pay, and restart once it recharges', () => {
      const grid = new PowerGrid(balance)
      grid.battery = 0.5

      grid.step(1, 0, 2, 0)
      expect(grid.blackout).toBe(true)
      expect(grid.live).toBe(false)
      expect(grid.battery).toBe(0)

      grid.step(1, balance.blackoutRecovery - 1, 0, 0)
      expect(grid.blackout).toBe(true)

      grid.step(1, 1, 0, 0)
      expect(grid.blackout).toBe(false)
    })

    it('should trip a breaker only after the load stays above the limit for the grace time', () => {
      const grid = new PowerGrid(balance)
      const overload = balance.breakerLoadLimit + 1
      const step = balance.overloadGraceSeconds / 3

      expect(grid.step(step, 0, 0, overload)).toBe(false)
      expect(grid.step(step, 0, 0, overload)).toBe(false)
      expect(grid.step(step * 1.01, 0, 0, overload)).toBe(true)
    })

    it('should forget a short overload once the load drops', () => {
      const grid = new PowerGrid(balance)
      const overload = balance.breakerLoadLimit + 1
      const step = balance.overloadGraceSeconds * 0.6

      grid.step(step, 0, 0, overload)
      grid.step(step, 0, 0, 0)

      expect(grid.step(step, 0, 0, overload)).toBe(false)
    })
  })

  describe('emergencyLit', () => {
    it('should light the emergency lamps below the warning mark, and not at it', () => {
      const grid = new PowerGrid(balance)

      grid.battery = balance.batteryWarning - 1
      expect(grid.emergencyLit).toBe(true)

      grid.battery = balance.batteryWarning
      expect(grid.emergencyLit).toBe(false)
    })

    it('should put the emergency lamps out in a blackout', () => {
      const grid = new PowerGrid(balance)
      grid.battery = 0.5

      grid.step(1, 0, 2, 0)

      expect(grid.blackout).toBe(true)
      expect(grid.emergencyLit).toBe(false)
    })
  })

  describe('nearOverload', () => {
    it('should be near overload once the load reaches the dip share of the breaker limit', () => {
      const grid = new PowerGrid(balance)
      const share = balance.brownoutLoadShare * balance.breakerLoadLimit

      grid.step(0.01, 0, 0, share)
      expect(grid.nearOverload).toBe(true)

      grid.step(0.01, 0, 0, share - 0.01)
      expect(grid.nearOverload).toBe(false)

      grid.battery = 0.01
      grid.step(1, 0, 1, share)
      expect(grid.blackout).toBe(true)
      expect(grid.nearOverload).toBe(false)
    })
  })

  describe('spend', () => {
    it('should pay for a burst only when the battery holds enough', () => {
      const grid = new PowerGrid(balance)
      grid.battery = 4

      expect(grid.spend(5)).toBe(false)
      expect(grid.battery).toBe(4)
      expect(grid.spend(3)).toBe(true)
      expect(grid.battery).toBe(1)
    })

    it('should refuse to pay during a blackout', () => {
      const grid = new PowerGrid(balance)
      grid.blackout = true

      expect(grid.spend(1)).toBe(false)
    })
  })
})
