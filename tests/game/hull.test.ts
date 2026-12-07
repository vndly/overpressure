import {describe, it, expect} from 'vitest'
import {resolveBalance} from '@/game/balance'
import {Hull} from '@/game/hull'

const balance = resolveBalance(1)

describe('Hull', () => {
  it('should give the weight of the water standing in each room', () => {
    const hull = new Hull(balance)
    hull.water.engine = 10
    hull.water.mining = 5

    expect(hull.waterMassIn('engine')).toBeCloseTo(0.1 * balance.waterMassAtFull)
    expect(hull.waterMasses.mining).toBeCloseTo(0.05 * balance.waterMassAtFull)
    expect(hull.waterMasses.control).toBe(0)
    expect(hull.waterMass).toBeCloseTo(0.15 * balance.waterMassAtFull)
  })

  describe('step', () => {
    it('should let each leak flood its own room, the flood level being every room\'s water together', () => {
      const hull = new Hull(balance)
      hull.openLeak('engine')
      hull.openLeak('engine')
      hull.openLeak('pilot')

      hull.step(10, 100, 0.99)

      expect(hull.water.engine).toBeCloseTo(balance.floodPerLeakPerSecond * 20)
      expect(hull.water.pilot).toBeCloseTo(balance.floodPerLeakPerSecond * 10)
      expect(hull.water.control).toBe(0)
      expect(hull.flood).toBeCloseTo(balance.floodPerLeakPerSecond * 30)
      expect(hull.waterMass).toBeGreaterThan(0)
    })

    it('should let no more water in once the boat is full', () => {
      const hull = new Hull(balance)
      hull.water.engine = 99.5
      hull.openLeak('pilot')

      hull.step(10, 100, 0.99)

      expect(hull.flood).toBeCloseTo(100)
      expect(hull.water.pilot).toBeCloseTo(0.5)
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

    it('should weld slower the deeper the water in the leak\'s room, at half speed at the half-speed level', () => {
      const hull = new Hull(balance)
      const leak = hull.openLeak('engine')
      hull.water.engine = balance.weldHalfSpeedWater
      hull.water.pilot = 100

      expect(hull.weld(leak.id, balance.weldSeconds)).toBe(false)
      expect(leak.weldSeconds).toBeCloseTo(balance.weldSeconds / 2)
      expect(hull.weld(leak.id, balance.weldSeconds)).toBe(true)
    })

    it('should never stop welding, however deep the water', () => {
      const hull = new Hull(balance)
      const leak = hull.openLeak('engine')
      hull.water.engine = 100

      hull.weld(leak.id, 1)

      expect(leak.weldSeconds).toBeGreaterThan(0)
    })

    it('should ignore a leak that is already sealed', () => {
      expect(new Hull(balance).weld(99, 10)).toBe(false)
    })
  })

  describe('pump', () => {
    it('should pump water out of the given room only, never below 0', () => {
      const hull = new Hull(balance)
      hull.water.engine = 20
      hull.water.pilot = 10

      hull.pump('engine', 1)
      expect(hull.water.engine).toBeCloseTo(20 - balance.pumpPerSecond)
      expect(hull.water.pilot).toBe(10)

      hull.pump('engine', 100)
      expect(hull.water.engine).toBe(0)
      expect(hull.flood).toBe(10)
    })
  })
})
