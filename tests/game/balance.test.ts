import {describe, it, expect} from 'vitest'
import {clampCrewSize, MAX_CREW, resolveBalance, TOOL_WALK_FACTORS} from '@/game/balance'
import type {Balance} from '@/game/balance'

/**
 * The energy per second the boat's panels draw all the time, with nothing running.
 * @param balance The crew's balance values.
 */
function alwaysOnDraw(balance: Balance): number {
  return balance.chartDraw
    + balance.controlPanelDraw
    + balance.alarmPanelDraw
    + balance.pilotPanelDraw
    + balance.damageBoardDraw
    + 4 * balance.engineGaugeDraw
    + balance.holdFuelGaugeDraw
}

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

  describe('lights', () => {
    it('should dip the lights for a ping at full thrust, at every crew size', () => {
      for (let crewSize = 1; crewSize <= MAX_CREW; crewSize++) {
        const balance = resolveBalance(crewSize)

        const load = alwaysOnDraw(balance) + balance.thrustDraw + balance.sonarPingEnergy / balance.sonarPingSeconds

        expect(load).toBeGreaterThanOrEqual(balance.brownoutLoadShare * balance.breakerLoadLimit)
      }
    })

    it('should never dip the lights for steady draws, at every crew size', () => {
      for (let crewSize = 1; crewSize <= MAX_CREW; crewSize++) {
        const balance = resolveBalance(crewSize)

        const oxygenAtEmptySupply = balance.oxygenDraw * (1 + 100 * balance.oxygenLateCostPerPercent)
        const biggestHeldJob = Math.max(oxygenAtEmptySupply, balance.welderDraw, balance.armDraw, balance.hydraulicPumpDraw)
        const load = alwaysOnDraw(balance) + balance.thrustDraw + balance.blowDraw + biggestHeldJob

        expect(load).toBeLessThan(balance.brownoutLoadShare * balance.breakerLoadLimit)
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

    it('should let one pump gain on the largest breach at 0% oxygen, at every crew size', () => {
      for (let crewSize = 1; crewSize <= MAX_CREW; crewSize++) {
        const balance = resolveBalance(crewSize)

        expect(balance.pumpPerSecond * balance.lowOxygenPumpSpeed).toBeGreaterThan(balance.floodPerLeakPerSecond)
      }
    })

    it('should let the extinguisher put out a fire faster than it grows at 0% oxygen, at every crew size', () => {
      for (let crewSize = 1; crewSize <= MAX_CREW; crewSize++) {
        const balance = resolveBalance(crewSize)

        // The fire's full growth, as the harder case, though a starved fire grows more slowly
        expect(balance.extinguishPerSecond * balance.lowOxygenWorkSpeed).toBeGreaterThan(balance.fireGrowthPerSecond)
      }
    })

    it('should let the farthest walk to the oxygen generator arrive before the air runs out, at every crew size', () => {
      const farthestRooms = 3 // from the control room to maintenance
      const heaviestTool = Math.max(...Object.values(TOOL_WALK_FACTORS))
      for (let crewSize = 1; crewSize <= MAX_CREW; crewSize++) {
        const balance = resolveBalance(crewSize)
        const slowestWalk = farthestRooms * balance.walkSecondsPerRoom * heaviestTool / balance.lowOxygenWorkSpeed
        // From the red mark, the crew breathing and one fully grown fire burning
        const airLeft = balance.oxygenWarning / (balance.oxygenDrainPerSecond + balance.oxygenPerFirePerSecond)

        expect(slowestWalk).toBeLessThan(airLeft)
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
