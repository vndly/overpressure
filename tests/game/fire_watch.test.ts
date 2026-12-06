import {describe, it, expect} from 'vitest'
import {MAX_CREW, resolveBalance} from '@/game/balance'
import {FireWatch} from '@/game/fire_watch'
import {Random} from '@/game/random'

const balance = resolveBalance(1)

describe('FireWatch', () => {
  describe('ignite', () => {
    it('should start one fire per room and feed it when the room catches fire again', () => {
      const watch = new FireWatch(balance)

      watch.ignite('engine')
      watch.ignite('engine')

      expect(watch.fires).toHaveLength(1)
      expect(watch.fires[0]?.size).toBeCloseTo(balance.fireStartIntensity * 2)
    })
  })

  describe('step', () => {
    it('should grow a fire left alone until fully grown', () => {
      const watch = new FireWatch(balance)
      watch.ignite('engine')

      watch.step(10, new Random(1))
      expect(watch.totalSize).toBeCloseTo(balance.fireStartIntensity + balance.fireGrowthPerSecond * 10)

      watch.step(1000, new Random(1))
      expect(watch.totalSize).toBe(1)
    })

    it('should never spread for a solo crew', () => {
      const watch = new FireWatch(balance)
      watch.ignite('engine').size = 1

      for (let i = 0; i < 1000; i++) {
        watch.step(1, new Random(i))
      }

      expect(watch.fires).toHaveLength(1)
    })

    it('should spread a fully grown fire to a neighbouring room for a full crew', () => {
      const watch = new FireWatch(resolveBalance(MAX_CREW))
      const random = new Random(5)
      watch.ignite('engine')

      let spreadTo: string[] = []
      for (let i = 0; i < 2000 && spreadTo.length === 0; i++) {
        spreadTo = watch.step(1, random)
      }

      expect(spreadTo).toEqual(['maintenance'])
    })
  })

  describe('extinguish', () => {
    it('should shrink a fire until it is out', () => {
      const watch = new FireWatch(balance)
      const fire = watch.ignite('engine')

      expect(watch.extinguish(fire.id, 0.1)).toBe(false)
      expect(watch.extinguish(fire.id, 10)).toBe(true)
      expect(watch.fires).toHaveLength(0)
    })
  })
})
