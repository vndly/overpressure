import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest'
import {chooseMap, chosenMap, loadChosenMap} from '@/settings/chosen_map'

describe('chosen map', () => {
  beforeEach(() => {
    window.localStorage.clear()
    loadChosenMap()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    window.localStorage.clear()
  })

  describe('chooseMap', () => {
    it('should keep the choice for this visit and the next', () => {
      expect(chosenMap.value).toBe('kestrel')

      chooseMap('harrier')
      expect(chosenMap.value).toBe('harrier')

      loadChosenMap()
      expect(chosenMap.value).toBe('harrier')
    })

    it('should keep the choice for this visit when the browser won\'t store it', () => {
      const setItem = vi.fn(() => {
        throw new Error('QuotaExceededError')
      })
      vi.stubGlobal('localStorage', {
        getItem: () => null,
        setItem: setItem,
      })

      chooseMap('petrel')
      expect(setItem).toHaveBeenCalled()
      expect(chosenMap.value).toBe('petrel')
    })
  })

  describe('loadChosenMap', () => {
    it('should fall back to Kestrel trench for a map that no longer exists', () => {
      window.localStorage.setItem('underpressure.map', 'atlantis')
      loadChosenMap()
      expect(chosenMap.value).toBe('kestrel')
    })

    it('should fall back to Kestrel trench when the browser won\'t let the page read its storage', () => {
      chooseMap('petrel')
      vi.stubGlobal('localStorage', {
        getItem: () => {
          throw new Error('SecurityError')
        },
      })

      loadChosenMap()
      expect(chosenMap.value).toBe('kestrel')
    })
  })
})
