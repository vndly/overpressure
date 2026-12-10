import {describe, it, expect} from 'vitest'
import {BreakerBox} from '@/game/breaker_box'
import {Random} from '@/game/random'

describe('BreakerBox', () => {
  it('should cut a system off when its breaker trips and restore it on reset', () => {
    const breakers = new BreakerBox()

    expect(breakers.trip('sonar', new Random(1))).toBe(true)
    expect(breakers.isOn('sonar')).toBe(false)
    expect(breakers.isOn('helm')).toBe(true)

    breakers.reset('sonar')
    expect(breakers.isOn('sonar')).toBe(true)
  })

  it('should not trip a breaker twice', () => {
    const breakers = new BreakerBox()
    const random = new Random(1)

    breakers.trip('sonar', random)

    expect(breakers.trip('sonar', random)).toBe(false)
    expect(breakers.tripped).toHaveLength(1)
  })

  describe('trippedIn', () => {
    it('should list only the tripped breakers whose box is in the room', () => {
      const breakers = new BreakerBox()
      const random = new Random(1)
      breakers.trip('sonar', random)
      breakers.trip('helm', random)
      breakers.trip('alarmPanel', random)

      expect(breakers.trippedIn('control').map((breaker) => breaker.system)).toEqual([
        'sonar',
        'alarmPanel',
      ])
    })
  })
})
