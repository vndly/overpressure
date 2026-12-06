import {describe, it, expect} from 'vitest'
import {resolveBalance} from '@/game/balance'
import {Hull} from '@/game/hull'

const balance = resolveBalance(1)

describe('Hull', () => {
  describe('step', () => {
    it('should flood through every open leak', () => {
      const hull = new Hull(balance)
      hull.openLeak('engine')
      hull.openLeak('pilot')

      hull.step(10, 100, 0.99)

      expect(hull.flood).toBeCloseTo(balance.floodPerLeakPerSecond * 20)
      expect(hull.waterMass).toBeGreaterThan(0)
    })

    it('should weaken the hull below the depth limit, faster the deeper it goes', () => {
      const shallow = new Hull(balance)
      const slightlyDeep = new Hull(balance)
      const veryDeep = new Hull(balance)

      shallow.step(1, balance.depthLimit, 0.99)
      slightlyDeep.step(1, balance.depthLimit + 10, 0.99)
      veryDeep.step(1, balance.depthLimit + 100, 0.99)

      expect(shallow.strength).toBe(100)
      expect(slightlyDeep.strength).toBeLessThan(100)
      expect(veryDeep.strength).toBeLessThan(slightlyDeep.strength)
    })

    it('should open a seam below the depth limit when the roll comes up', () => {
      const hull = new Hull(balance)

      expect(hull.step(1, balance.depthLimit + 10, 0)).toBe(true)
      expect(hull.step(1, balance.depthLimit + 10, 0.99)).toBe(false)
      expect(hull.step(1, balance.depthLimit - 10, 0)).toBe(false)
    })
  })

  describe('weld', () => {
    it('should seal a leak after the weld time', () => {
      const hull = new Hull(balance)
      const leak = hull.openLeak('engine')

      expect(hull.weld(leak.id, balance.weldSeconds / 2)).toBe(false)
      expect(hull.weld(leak.id, balance.weldSeconds / 2)).toBe(true)
      expect(hull.leaks).toHaveLength(0)
    })

    it('should ignore a leak that is already sealed', () => {
      expect(new Hull(balance).weld(99, 10)).toBe(false)
    })
  })

  describe('pump', () => {
    it('should lower the flood level by stroke, never below 0', () => {
      const hull = new Hull(balance)
      hull.flood = 20

      hull.pump(1)
      expect(hull.flood).toBe(20 - balance.pumpPerStroke)

      hull.pump(100)
      expect(hull.flood).toBe(0)
    })
  })
})
