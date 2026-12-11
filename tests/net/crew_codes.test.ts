import {describe, it, expect} from 'vitest'
import {createCrewCode, isCrewCode, normaliseCrewCode} from '@/net/crew_codes'

describe('crew codes', () => {
  describe('createCrewCode', () => {
    it('should draw four characters a code may hold', () => {
      for (let i = 0; i < 200; i++) {
        const code = createCrewCode()
        expect(code).toHaveLength(4)
        expect(isCrewCode(code)).toBe(true)
      }
    })

    it('should reach both ends of the alphabet', () => {
      expect(createCrewCode(() => 0)).toBe('AAAA')
      expect(createCrewCode(() => 0.9999)).toBe('9999')
    })
  })

  describe('normaliseCrewCode', () => {
    it('should drop spaces and put the code in capitals', () => {
      expect(normaliseCrewCode(' ac e\tf ')).toBe('ACEF')
    })
  })

  describe('isCrewCode', () => {
    it.each([
      'ACEF',
      'X7Q3',
    ])('should take %s', (code) => {
      expect(isCrewCode(code)).toBe(true)
    })

    it.each([
      [
        'ACE',
        'too short',
      ],
      [
        'ACEFG',
        'too long',
      ],
      [
        'ACE0',
        'a zero, lost against O',
      ],
      [
        'OILS',
        'letters lost against digits',
      ],
      [
        'acef',
        'lower case, not yet normalised',
      ],
    ])('should refuse %s: %s', (code) => {
      expect(isCrewCode(code)).toBe(false)
    })
  })
})
