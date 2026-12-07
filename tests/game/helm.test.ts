import {describe, it, expect} from 'vitest'
import {Helm} from '@/game/helm'

describe('Helm', () => {
  it('should start with the ballast lever at the tanks\' fill', () => {
    const helm = new Helm(0.7)

    expect(helm.ballast).toBe(0.7)
    expect(helm.actualBallast).toBe(0.7)
  })

  it('should clamp the levers to their range', () => {
    const helm = new Helm(0.5)

    helm.setThrust(3)
    helm.setBallast(-3)

    expect(helm.thrust).toBe(1)
    expect(helm.ballast).toBe(0)

    helm.setBallast(3)
    expect(helm.ballast).toBe(1)
  })

  describe('step', () => {
    it('should move the thrust and fill the tanks towards their levers, each at its own speed', () => {
      const helm = new Helm(0.5)
      helm.setThrust(1)
      helm.setBallast(0.55)

      expect(helm.step(1, 0.5, 0.1, true)).toBe(true)
      expect(helm.actualThrust).toBe(0.5)
      expect(helm.actualBallast).toBe(0.55)

      helm.setBallast(1)
      helm.step(1, 0.5, 0.1, true)
      expect(helm.actualThrust).toBe(1)
      expect(helm.actualBallast).toBeCloseTo(0.65)
    })

    it('should report no steering once the levers are reached, or while frozen', () => {
      const helm = new Helm(0.5)

      expect(helm.step(1, 0.5, 0.1, true)).toBe(false)

      helm.setThrust(1)
      helm.setBallast(0)
      expect(helm.step(1, 0, 0, true)).toBe(false)
      expect(helm.actualThrust).toBe(0)
      expect(helm.actualBallast).toBe(0.5)
    })

    it('should blow the tanks only with power, but flood them without', () => {
      const helm = new Helm(0.5)
      helm.setBallast(0.2)

      expect(helm.step(1, 0.5, 0.1, false)).toBe(false)
      expect(helm.actualBallast).toBe(0.5)

      helm.setBallast(0.8)
      helm.step(1, 0.5, 0.1, false)
      expect(helm.actualBallast).toBeCloseTo(0.6)

      helm.setBallast(0.2)
      helm.step(1, 0.5, 0.1, true)
      expect(helm.actualBallast).toBeCloseTo(0.5)
    })
  })
})
