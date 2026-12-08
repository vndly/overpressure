import {describe, it, expect} from 'vitest'
import {clampCrewSize, MAX_CREW, resolveBalance} from '@/game/balance'

describe('balance', () => {
  describe('resolveBalance', () => {
    it('should give the solo values to a crew of one', () => {
      const balance = resolveBalance(1)

      expect(balance.oxygenDrainPerSecond).toBe(0.15)
      expect(balance.breakerLoadLimit).toBe(12.5)
    })

    it('should give the full-crew values to a full crew', () => {
      const balance = resolveBalance(MAX_CREW)

      expect(balance.oxygenDrainPerSecond).toBeCloseTo(0.45)
      expect(balance.breakerLoadLimit).toBe(11)
    })

    it('should make a bigger crew face a harder mission', () => {
      const solo = resolveBalance(1)
      const pair = resolveBalance(2)
      const full = resolveBalance(MAX_CREW)

      expect(pair.oxygenDrainPerSecond).toBeGreaterThan(solo.oxygenDrainPerSecond)
      expect(pair.oxygenDrainPerSecond).toBeLessThan(full.oxygenDrainPerSecond)
      expect(pair.mineHullDamage).toBeGreaterThan(solo.mineHullDamage)
      expect(pair.breakerLoadLimit).toBeLessThan(solo.breakerLoadLimit)
    })

    it('should keep unscaled values the same for every crew', () => {
      expect(resolveBalance(1).depthLimit).toBe(resolveBalance(MAX_CREW).depthLimit)
    })
  })

  describe('ballast', () => {
    it('should let fully blown tanks lift a full hold and the flooding alarm\'s water, and leave room to flood', () => {
      for (let crewSize = 1; crewSize <= MAX_CREW; crewSize++) {
        const balance = resolveBalance(crewSize)

        const lift = balance.ballastStartFill * balance.ballastCapacity
        const room = (1 - balance.ballastStartFill) * balance.ballastCapacity

        expect(lift).toBeGreaterThanOrEqual(balance.cargoCapacity + (balance.floodWarning / 100) * balance.waterMassAtFull)
        expect(room).toBeGreaterThan(balance.fuelMassAtFull)
      }
    })
  })

  describe('repairs', () => {
    it('should let one pump take water out faster than the largest breach lets it in, at every crew size', () => {
      for (let crewSize = 1; crewSize <= MAX_CREW; crewSize++) {
        const balance = resolveBalance(crewSize)

        expect(balance.pumpPerSecond).toBeGreaterThan(balance.floodPerLeakPerSecond)
      }
    })

    it('should let the extinguisher put out a fire faster than it grows, at every crew size', () => {
      for (let crewSize = 1; crewSize <= MAX_CREW; crewSize++) {
        const balance = resolveBalance(crewSize)

        expect(balance.extinguishPerSecond).toBeGreaterThan(balance.fireGrowthPerSecond)
      }
    })

    it('should open every breach between the smallest and the largest, the smallest still letting water in', () => {
      const balance = resolveBalance(1)

      expect(balance.smallestLeakSize).toBeGreaterThan(0)
      expect(balance.burstLeakSize).toBeGreaterThanOrEqual(balance.smallestLeakSize)
      expect(balance.burstLeakSize).toBeLessThanOrEqual(1)
    })
  })

  describe('clampCrewSize', () => {
    it('should keep crew sizes between one and a full crew', () => {
      expect(clampCrewSize(0)).toBe(1)
      expect(clampCrewSize(2.4)).toBe(2)
      expect(clampCrewSize(99)).toBe(MAX_CREW)
      expect(clampCrewSize(Number.NaN)).toBe(1)
    })
  })
})
