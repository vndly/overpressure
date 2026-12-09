import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest'
import {cleanPlayerName, loadPlayerName, PLAYER_NAME_MAX_LENGTH, playerName, savePlayerName} from '@/settings/player_name'

describe('player name', () => {
  beforeEach(() => {
    window.localStorage.clear()
    loadPlayerName()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    window.localStorage.clear()
  })

  describe('cleanPlayerName', () => {
    it('should trim the spaces at both ends', () => {
      expect(cleanPlayerName('  Ada Lovelace ')).toBe('Ada Lovelace')
    })

    it('should refuse a name with nothing but spaces', () => {
      expect(cleanPlayerName('')).toBeNull()
      expect(cleanPlayerName('   ')).toBeNull()
    })

    it('should take up to 20 characters, and refuse more', () => {
      expect(PLAYER_NAME_MAX_LENGTH).toBe(20)
      expect(cleanPlayerName('a'.repeat(20))).toBe('a'.repeat(20))
      expect(cleanPlayerName(` ${'a'.repeat(20)} `)).toBe('a'.repeat(20))
      expect(cleanPlayerName('a'.repeat(21))).toBeNull()
    })
  })

  describe('savePlayerName', () => {
    it('should keep the name for this visit and the next', () => {
      expect(playerName.value).toBeNull()

      expect(savePlayerName(' Ada ')).toBe(true)
      expect(playerName.value).toBe('Ada')

      loadPlayerName()
      expect(playerName.value).toBe('Ada')
    })

    it('should keep the old name when the new one is blank or too long', () => {
      savePlayerName('Ada')

      expect(savePlayerName('  ')).toBe(false)
      expect(savePlayerName('a'.repeat(21))).toBe(false)

      expect(playerName.value).toBe('Ada')
      loadPlayerName()
      expect(playerName.value).toBe('Ada')
    })

    it('should keep the name for this visit when the browser won\'t store it', () => {
      const setItem = vi.fn(() => {
        throw new Error('QuotaExceededError')
      })
      vi.stubGlobal('localStorage', {
        getItem: () => null,
        setItem: setItem,
      })

      expect(savePlayerName('Ada')).toBe(true)
      expect(setItem).toHaveBeenCalled()
      expect(playerName.value).toBe('Ada')
    })
  })

  describe('loadPlayerName', () => {
    it('should count a blank or too long stored name as none', () => {
      window.localStorage.setItem('underpressure.playerName', '   ')
      loadPlayerName()
      expect(playerName.value).toBeNull()

      window.localStorage.setItem('underpressure.playerName', 'a'.repeat(21))
      loadPlayerName()
      expect(playerName.value).toBeNull()
    })

    it('should count it as no name when the browser won\'t let the page read its storage', () => {
      savePlayerName('Ada')
      vi.stubGlobal('localStorage', {
        getItem: () => {
          throw new Error('SecurityError')
        },
      })

      loadPlayerName()

      expect(playerName.value).toBeNull()
    })
  })
})
