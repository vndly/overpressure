import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest'
import {STANDARD_TWEAKS} from '@/game/mission_tweaks'
import {crewTweaks, loadCrewTweaks, saveCrewTweaks} from '@/settings/crew_tweaks'

describe('crew tweaks', () => {
  beforeEach(() => {
    window.localStorage.clear()
    loadCrewTweaks()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    window.localStorage.clear()
    loadCrewTweaks()
  })

  describe('saveCrewTweaks', () => {
    it('should keep the tweaks for this visit and the next, each on its slider', () => {
      expect(crewTweaks.value).toEqual(STANDARD_TWEAKS)

      saveCrewTweaks({
        difficulty: 50,
        fuel: 999,
        battery: 120,
        hold: 80,
      })
      expect(crewTweaks.value).toEqual({
        difficulty: 50,
        fuel: 200,
        battery: 120,
        hold: 80,
      })

      loadCrewTweaks()
      expect(crewTweaks.value).toEqual({
        difficulty: 50,
        fuel: 200,
        battery: 120,
        hold: 80,
      })
    })

    it('should keep the tweaks for this visit when the browser won\'t store them', () => {
      vi.stubGlobal('localStorage', {
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError')
        },
      })

      saveCrewTweaks({
        ...STANDARD_TWEAKS,
        difficulty: -20,
      })
      expect(crewTweaks.value.difficulty).toBe(-20)
    })
  })

  describe('loadCrewTweaks', () => {
    it('should fall back to the standard for tweaks the browser kept garbled', () => {
      window.localStorage.setItem('underpressure.tweaks', '{not json')
      loadCrewTweaks()
      expect(crewTweaks.value).toEqual(STANDARD_TWEAKS)

      window.localStorage.setItem('underpressure.tweaks', '{"difficulty":"hard","fuel":150}')
      loadCrewTweaks()
      expect(crewTweaks.value).toEqual({
        ...STANDARD_TWEAKS,
        fuel: 150,
      })
    })

    it('should fall back to the standard when the browser won\'t let the page read its storage', () => {
      saveCrewTweaks({
        ...STANDARD_TWEAKS,
        hold: 150,
      })
      vi.stubGlobal('localStorage', {
        getItem: () => {
          throw new Error('SecurityError')
        },
      })

      loadCrewTweaks()
      expect(crewTweaks.value).toEqual(STANDARD_TWEAKS)
    })
  })
})
