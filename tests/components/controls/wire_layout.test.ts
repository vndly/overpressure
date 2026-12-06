import {describe, it, expect} from 'vitest'
import {wireLayout} from '@/components/controls/wire_layout'

describe('wireLayout', () => {
  it('should never put the terminals in the same order as the wires', () => {
    for (let wireCount = 2; wireCount <= 8; wireCount++) {
      for (let seed = 0; seed < 1000; seed++) {
        const layout = wireLayout(wireCount, seed)

        expect(layout.terminals).not.toEqual(layout.wires)
      }
    }
  })

  it('should give the terminals the same colours as the wires, each colour once', () => {
    for (let seed = 0; seed < 50; seed++) {
      const layout = wireLayout(5, seed)

      expect(new Set(layout.wires).size).toBe(5)
      expect([...layout.terminals].sort()).toEqual([...layout.wires].sort())
    }
  })

  it('should round the wire count and keep it between 2 and 8', () => {
    expect(wireLayout(1, 3).wires).toHaveLength(2)
    expect(wireLayout(3.6, 3).wires).toHaveLength(4)
    expect(wireLayout(8, 3).wires).toHaveLength(8)
    expect(wireLayout(9, 3).wires).toHaveLength(8)
  })

  it('should lay out the same puzzle for the same seed, and vary it with the seed', () => {
    expect(wireLayout(6, 42)).toEqual(wireLayout(6, 42))

    const layouts = new Set(Array.from({
      length: 20,
    }, (_, seed) => JSON.stringify(wireLayout(6, seed))))
    expect(layouts.size).toBeGreaterThan(1)
  })
})
