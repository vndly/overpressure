import {describe, it, expect} from 'vitest'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {MissionMap, type MapLayout} from '@/game/mission_map'

const TINY: MapLayout = {
  name: 'Tiny',
  cellSize: 10,
  rows: [
    'A..*',
    '..%m',
    '##BB',
  ],
  zones: [
    {
      label: 'Seep',
      resource: 'methane',
      column: 3,
      row: 1,
      columns: 1,
      rows: 1,
    },
  ],
}

describe('MissionMap', () => {
  it('should place the start, destination, mines, deposits and zones in metres', () => {
    const map = new MissionMap(TINY)

    expect(map.start).toEqual({
      x: 5,
      y: 5,
    })
    expect(map.destination).toEqual({
      x: 20,
      y: 20,
      width: 20,
      height: 10,
    })
    expect(map.mines).toEqual([
      {
        id: 1,
        x: 35,
        y: 5,
      },
    ])
    expect(map.deposits).toEqual([
      {
        id: 2,
        resource: 'methane',
        x: 35,
        y: 15,
      },
    ])
    expect(map.zones[0]).toEqual({
      label: 'Seep',
      resource: 'methane',
      x: 30,
      y: 10,
      width: 10,
      height: 10,
    })
    expect(map.width).toBe(40)
    expect(map.height).toBe(30)
  })

  describe('isSolid', () => {
    it('should treat charted and uncharted rock as solid, and water, mines and deposits as open', () => {
      const map = new MissionMap(TINY)

      expect(map.isSolid(5, 25)).toBe(true)
      expect(map.isSolid(25, 15)).toBe(true)
      expect(map.isSolid(15, 15)).toBe(false)
      expect(map.isSolid(35, 5)).toBe(false)
      expect(map.isSolid(35, 15)).toBe(false)
    })

    it('should treat everything beyond the map edges as rock, but not above the surface', () => {
      const map = new MissionMap(TINY)

      expect(map.isSolid(-1, 5)).toBe(true)
      expect(map.isSolid(41, 5)).toBe(true)
      expect(map.isSolid(5, 31)).toBe(true)
      expect(map.isSolid(15, -5)).toBe(false)
    })
  })

  describe('cellKind', () => {
    it('should tell charted rock from rock the chart is missing', () => {
      const map = new MissionMap(TINY)

      expect(map.cellKind(0, 2)).toBe('rock')
      expect(map.cellKind(2, 1)).toBe('hiddenRock')
      expect(map.cellKind(1, 1)).toBe('water')
    })
  })

  it('should put a sonar point on every rock face that borders water', () => {
    const map = new MissionMap({
      ...TINY,
      rows: [
        'A..B',
        '.#..',
        '....',
      ],
    })

    expect(map.rockFaces).toHaveLength(4)
    expect(map.rockFaces).toContainEqual({
      x: 15,
      y: 10,
    })
  })

  it('should refuse a map with rows of different widths', () => {
    expect(() => new MissionMap({
      ...TINY,
      rows: [
        'A..B',
        '..',
      ],
    })).toThrow('row 1')
  })

  it('should refuse a map without a start or a destination', () => {
    expect(() => new MissionMap({
      ...TINY,
      rows: ['...B'],
    })).toThrow('no start')
    expect(() => new MissionMap({
      ...TINY,
      rows: ['A...'],
    })).toThrow('no destination')
  })

  describe('Kestrel trench', () => {
    it('should parse with deposits of every resource and a start in open water', () => {
      const map = new MissionMap(KESTREL_TRENCH)
      const resources = new Set(map.deposits.map((deposit) => deposit.resource))

      expect(resources).toEqual(new Set([
        'methane',
        'manganese',
        'cobalt',
        'gold',
      ]))
      expect(map.isSolid(map.start.x, map.start.y)).toBe(false)
      expect(map.mines.length).toBeGreaterThan(5)
    })

    it('should put the gold below the depth limit and the manganese just above it', () => {
      const map = new MissionMap(KESTREL_TRENCH)
      const gold = map.deposits.filter((deposit) => deposit.resource === 'gold')
      const manganese = map.deposits.filter((deposit) => deposit.resource === 'manganese')

      expect(gold.every((deposit) => deposit.y > 450)).toBe(true)
      expect(manganese.every((deposit) => deposit.y > 400 && deposit.y < 450)).toBe(true)
    })
  })
})
