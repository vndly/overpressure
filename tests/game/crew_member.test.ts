import {describe, it, expect} from 'vitest'
import {CrewMember} from '@/game/crew_member'

describe('CrewMember', () => {
  describe('step', () => {
    it('should take the walking time for each room crossed', () => {
      const crew = new CrewMember('control')

      crew.walkTo('engine')
      crew.step(1, 0.6)
      expect(crew.walking).toBe(true)
      expect(crew.room).toBeNull()

      crew.step(0.2, 0.6)
      expect(crew.walking).toBe(false)
      expect(crew.room).toBe('engine')
    })

    it('should turn round halfway when sent back', () => {
      const crew = new CrewMember('control')
      crew.walkTo('damage')
      crew.step(0.9, 0.6)

      crew.walkTo('control')
      crew.step(0.9, 0.6)

      expect(crew.room).toBe('control')
    })
  })

  describe('takeTool', () => {
    it('should carry only as many tools as there are slots', () => {
      const crew = new CrewMember('damage')

      expect(crew.takeTool('welder', 1)).toBe(true)
      expect(crew.takeTool('extinguisher', 1)).toBe(false)
      expect(crew.takeTool('welder', 2)).toBe(false)

      crew.returnTool('welder')
      expect(crew.takeTool('extinguisher', 1)).toBe(true)
      expect(crew.tools).toEqual(['extinguisher'])
    })
  })
})
