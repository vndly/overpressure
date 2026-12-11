import {describe, it, expect} from 'vitest'
import {billowsAt, smokeDepth, type Billow} from '@/components/rooms/smoke_billows'

const WIDTH = 1440 // a desktop room's width
const HEIGHT = 834 // and its height

describe('smoke_billows', () => {
  describe('smokeDepth', () => {
    it('should hang the smoke lower the thicker it is, down to its reach in the thickest smoke', () => {
      const thin = smokeDepth(HEIGHT, 0.1, 1)
      const thick = smokeDepth(HEIGHT, 0.6, 1)

      expect(thin).toBeGreaterThan(0)
      expect(thick).toBeGreaterThan(thin)
      expect(smokeDepth(HEIGHT, 1, 1)).toBe(HEIGHT)
      expect(smokeDepth(HEIGHT, 1, 0.5)).toBe(HEIGHT / 2)
    })
  })

  describe('billowsAt', () => {
    it('should keep every billow across the room or just past its edges, however long they have drifted', () => {
      for (const seconds of [
        0,
        7.5,
        1000,
        123456,
      ]) {
        for (const billow of billowsAt(WIDTH, HEIGHT, HEIGHT, 1, seconds)) {
          expect(billow.x).toBeGreaterThan(-WIDTH * 0.2 - billow.size)
          expect(billow.x).toBeLessThan(WIDTH * 1.2 + billow.size)
        }
      }
    })

    it('should bring a billow round to the other side only once it has drifted wholly out of sight, on a phone too', () => {
      const rooms = [
        {
          width: WIDTH,
          height: HEIGHT,
        },
        {
          width: 360,
          height: 640,
        },
      ]
      for (const {
        width, height,
      } of rooms) {
        let before = billowsAt(width, height, height, 1, 0)
        for (let seconds = 0.05; seconds < 120; seconds += 0.05) {
          const after = billowsAt(width, height, height, 1, seconds)
          after.forEach((billow, index) => {
            const previous = before[index]
            if (previous === undefined || Math.abs(billow.x - previous.x) < width / 2) {
              return
            }
            // A jump across the room: both ends of it out of sight
            const offRight = (one: Billow) => one.x - one.size / 2 >= width
            const offLeft = (one: Billow) => one.x + one.size / 2 <= 0
            expect(offRight(previous) || offLeft(previous)).toBe(true)
            expect(offRight(billow) || offLeft(billow)).toBe(true)
          })
          before = after
        }
      }
    })

    it('should keep every billow within the smoke, gathered towards the ceiling', () => {
      const depth = smokeDepth(HEIGHT, 0.5, 1)
      const billows = billowsAt(WIDTH, HEIGHT, depth, 0.5, 42)

      for (const billow of billows) {
        expect(billow.y).toBeGreaterThanOrEqual(-depth * 0.05)
        expect(billow.y).toBeLessThanOrEqual(depth)
      }
      const upperHalf = billows.filter((billow) => billow.y < depth / 2).length
      expect(upperHalf).toBeGreaterThan(billows.length / 2)
    })

    it('should drift the billows as time passes, and give the same billows for the same time', () => {
      const before = billowsAt(WIDTH, HEIGHT, HEIGHT, 1, 10)
      const after = billowsAt(WIDTH, HEIGHT, HEIGHT, 1, 11)

      expect(billowsAt(WIDTH, HEIGHT, HEIGHT, 1, 10)).toEqual(before)
      expect(after.some((billow, index) => billow.x !== before[index]?.x)).toBe(true)
      // Most drift one way, a few eddy back
      const rightward = after.filter((billow, index) => billow.x > (before[index]?.x ?? 0)).length
      expect(rightward).toBeGreaterThan(after.length / 2)
      expect(rightward).toBeLessThan(after.length)
    })

    it('should roll thicker smoke in bigger billows', () => {
      const thin = billowsAt(WIDTH, HEIGHT, HEIGHT, 0, 5)
      const thick = billowsAt(WIDTH, HEIGHT, HEIGHT, 1, 5)

      thick.forEach((billow, index) => {
        expect(billow.size).toBeGreaterThan(thin[index]?.size ?? Infinity)
      })
    })
  })
})
