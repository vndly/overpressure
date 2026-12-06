import {describe, it, expect} from 'vitest'
import {Random} from '@/game/random'

describe('Random', () => {
  it('should repeat the same sequence for the same seed', () => {
    const first = new Random(42)
    const second = new Random(42)

    const draws = Array.from({
      length: 5,
    }, () => first.next())

    expect(draws).toEqual(Array.from({
      length: 5,
    }, () => second.next()))
  })

  it('should draw numbers in [0, 1)', () => {
    const random = new Random(7)

    for (let i = 0; i < 1000; i++) {
      const value = random.next()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })

  describe('integer', () => {
    it('should stay within both bounds and reach each of them', () => {
      const random = new Random(3)
      const seen = new Set<number>()

      for (let i = 0; i < 500; i++) {
        seen.add(random.integer(1, 3))
      }

      expect([...seen].sort()).toEqual([
        1,
        2,
        3,
      ])
    })
  })

  describe('pick', () => {
    it('should return undefined for an empty list', () => {
      expect(new Random(1).pick([])).toBeUndefined()
    })

    it('should return an item of the list', () => {
      expect([
        'a',
        'b',
      ]).toContain(new Random(1).pick([
        'a',
        'b',
      ]))
    })
  })

  describe('chance', () => {
    it('should never pass at 0 and always pass at 1', () => {
      const random = new Random(9)

      expect(random.chance(0)).toBe(false)
      expect(random.chance(1)).toBe(true)
    })
  })
})
