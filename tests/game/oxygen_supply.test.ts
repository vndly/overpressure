import {describe, it, expect} from 'vitest'
import {resolveBalance} from '@/game/balance'
import {OxygenSupply} from '@/game/oxygen_supply'

const balance = resolveBalance(1)

describe('OxygenSupply', () => {
  describe('step', () => {
    it('should drain on its own and faster while fires burn', () => {
      const calm = new OxygenSupply(balance)
      const burning = new OxygenSupply(balance)

      calm.step(10, 0)
      burning.step(10, 1)

      expect(calm.level).toBeCloseTo(100 - balance.oxygenDrainPerSecond * 10)
      expect(burning.level).toBeLessThan(calm.level)
    })

    it('should not drop below 0', () => {
      const oxygen = new OxygenSupply(balance)

      oxygen.step(100_000, 0)

      expect(oxygen.level).toBe(0)
    })
  })

  describe('generate', () => {
    it('should refill up to 100', () => {
      const oxygen = new OxygenSupply(balance)
      oxygen.level = 50

      oxygen.generate(1)
      expect(oxygen.level).toBe(50 + balance.oxygenFillPerSecond)

      oxygen.generate(1000)
      expect(oxygen.level).toBe(100)
    })
  })

  describe('generatorDraw', () => {
    it('should cost more the later the generator runs', () => {
      const oxygen = new OxygenSupply(balance)
      oxygen.level = 90
      const early = oxygen.generatorDraw

      oxygen.level = 20

      expect(oxygen.generatorDraw).toBeGreaterThan(early)
    })
  })
})
