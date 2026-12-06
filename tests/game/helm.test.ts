import {describe, it, expect} from 'vitest'
import {Helm} from '@/game/helm'

describe('Helm', () => {
  it('should clamp the levers to their range', () => {
    const helm = new Helm()

    helm.setThrust(3)
    helm.setDive(-3)

    expect(helm.thrust).toBe(1)
    expect(helm.dive).toBe(-1)
  })

  describe('step', () => {
    it('should move the actual positions towards the levers at the given speed', () => {
      const helm = new Helm()
      helm.setThrust(1)
      helm.setDive(-0.1)

      expect(helm.step(1, 0.5)).toBe(true)
      expect(helm.actualThrust).toBe(0.5)
      expect(helm.actualDive).toBe(-0.1)

      helm.step(1, 0.5)
      expect(helm.actualThrust).toBe(1)
    })

    it('should report no steering once the levers are reached, or while frozen', () => {
      const helm = new Helm()

      expect(helm.step(1, 0.5)).toBe(false)

      helm.setThrust(1)
      expect(helm.step(1, 0)).toBe(false)
      expect(helm.actualThrust).toBe(0)
    })
  })
})
