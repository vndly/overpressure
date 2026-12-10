import {describe, it, expect} from 'vitest'
import {catalogMap, isMapId, MAP_IDS, MAP_LAYOUTS, mapIdFromQuery} from '@/game/map_catalog'

describe('map catalog', () => {
  it('should list Kestrel trench, Petrel grotto and Harrier warren, in that order', () => {
    expect(MAP_IDS.map((id) => MAP_LAYOUTS[id].name)).toEqual([
      'Kestrel trench',
      'Petrel grotto',
      'Harrier warren',
    ])
  })

  describe('isMapId', () => {
    it('should know the maps by their ids, and nothing else', () => {
      expect(isMapId('petrel')).toBe(true)
      expect(isMapId('Petrel grotto')).toBe(false)
      expect(isMapId(null)).toBe(false)
    })
  })

  describe('mapIdFromQuery', () => {
    it('should read the map the address asks for', () => {
      expect(mapIdFromQuery('harrier')).toBe('harrier')
      expect(mapIdFromQuery([
        'petrel',
        'harrier',
      ])).toBe('petrel')
    })

    it('should fall back to Kestrel trench when the address names no map, or one that doesn\'t exist', () => {
      expect(mapIdFromQuery(undefined)).toBe('kestrel')
      expect(mapIdFromQuery('')).toBe('kestrel')
      expect(mapIdFromQuery('atlantis')).toBe('kestrel')
    })
  })

  describe('catalogMap', () => {
    it('should parse each map once and share it', () => {
      const map = catalogMap('petrel')

      expect(map.name).toBe('Petrel grotto')
      expect(catalogMap('petrel')).toBe(map)
    })
  })
})
