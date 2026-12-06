import {describe, it, expect} from 'vitest'
import {MAX_CREW} from '@/game/balance'
import {crewSizeFromQuery} from '@/game/crew_query'

describe('crewSizeFromQuery', () => {
  it('should read a crew size the balance covers', () => {
    expect(crewSizeFromQuery('1')).toBe(1)
    expect(crewSizeFromQuery('3')).toBe(3)
    expect(crewSizeFromQuery(String(MAX_CREW))).toBe(MAX_CREW)
  })

  it('should fall back to one player when the query is missing or blank', () => {
    expect(crewSizeFromQuery(undefined)).toBe(1)
    expect(crewSizeFromQuery(null)).toBe(1)
    expect(crewSizeFromQuery('')).toBe(1)
  })

  it('should fall back to one player when the query is not a number', () => {
    expect(crewSizeFromQuery('many')).toBe(1)
    expect(crewSizeFromQuery('Infinity')).toBe(1)
    expect(crewSizeFromQuery(3)).toBe(1)
  })

  it('should use the first value when the query is given more than once', () => {
    expect(crewSizeFromQuery([
      '2',
      '4',
    ])).toBe(2)
    expect(crewSizeFromQuery([])).toBe(1)
  })

  it('should clamp a crew size outside the sizes the balance covers', () => {
    expect(crewSizeFromQuery('9')).toBe(MAX_CREW)
    expect(crewSizeFromQuery('0')).toBe(1)
    expect(crewSizeFromQuery('-2')).toBe(1)
  })

  it('should round a fractional crew size', () => {
    expect(crewSizeFromQuery('2.6')).toBe(3)
  })
})
