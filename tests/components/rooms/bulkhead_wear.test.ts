import {describe, it, expect} from 'vitest'
import {mount} from '@vue/test-utils'
import Bulkhead from '@/components/rooms/bulkhead.vue'
import {COURSE_HEIGHT, GRIME_CELL, lowGrime, PLATE_WIDTH, plateWear, platesIn, reaches, rivetsOf, wearArea, type Area, type Plate} from '@/components/rooms/bulkhead_wear'
import type {RoomId} from '@/game/catalog'

const WALL_HEIGHT = 960 // six courses of plates

/**
 * Every plate of a wall as tall as WALL_HEIGHT and many plates wide, so counts over it are steady.
 */
function manyPlates(): Plate[] {
  return platesIn(PLATE_WIDTH * 40, WALL_HEIGHT).filter((plate) => plate.y >= 0 && plate.x >= 0)
}

/**
 * Whether a point lies on a plate.
 * @param plate The plate.
 * @param x Across.
 * @param y Down.
 */
function onPlate(plate: Plate, x: number, y: number): boolean {
  return x >= plate.x && x <= plate.x + PLATE_WIDTH && y >= plate.y && y <= plate.y + COURSE_HEIGHT
}

describe('bulkhead_wear', () => {
  describe('platesIn', () => {
    it('should cover the wall with plates laid like brickwork, each course offset by half a plate', () => {
      const plates = platesIn(1000, 500)

      for (let x = 0; x < 1000; x += 50) {
        for (let y = 0; y < 500; y += 50) {
          expect(plates.some((plate) => onPlate(plate, x, y))).toBe(true)
        }
      }
      const firstCourse = plates.filter((plate) => plate.course === 0).map((plate) => plate.x)
      const secondCourse = plates.filter((plate) => plate.course === 1).map((plate) => plate.x)
      expect(firstCourse).toContain(0)
      expect(secondCourse).toContain(PLATE_WIDTH / 2)
      expect(secondCourse).not.toContain(0)
    })

    it('should take in the plates just off the wall whose wear runs onto it, and no others', () => {
      const wall: Area = {
        x: 0,
        y: 0,
        width: 600,
        height: 300,
      }
      const plates = platesIn(wall.width, wall.height)

      expect(plates.some((plate) => plate.course === -1 && plate.y === -COURSE_HEIGHT)).toBe(true)
      expect(plates.some((plate) => plate.x + PLATE_WIDTH <= 0)).toBe(true)
      expect(plates.every((plate) => reaches(plate, wall))).toBe(true)
      expect(plates.some((plate) => plate.course === -2)).toBe(false)
    })
  })

  describe('rivetsOf', () => {
    it('should press the rivets exactly where the plain bulkhead draws them', () => {
      const wrapper = mount(Bulkhead, {
        props: {
          room: 'control',
        },
      })
      const pattern = wrapper.get('pattern')
      const tileWidth = Number(pattern.attributes('width'))
      const tileHeight = Number(pattern.attributes('height'))
      const drawn = new Set(wrapper.findAll('.bulkhead-rivet').map((rivet) => `${rivet.attributes('cx')},${rivet.attributes('cy')}`))

      const worked = new Set(platesIn(tileWidth, tileHeight)
        .filter((plate) => plate.course >= 0 && plate.y < tileHeight)
        .flatMap(rivetsOf)
        .map((rivet) => `${((rivet.x % tileWidth) + tileWidth) % tileWidth},${rivet.y}`))

      expect(worked).toEqual(drawn)
      wrapper.unmount()
    })
  })

  describe('plateWear', () => {
    it('should wear a plate the same way each time, so a wall painted again looks the same', () => {
      const plate = platesIn(800, 600)[12]

      expect(plate).toBeDefined()
      if (plate !== undefined) {
        expect(plateWear(plate, 'engine', 600)).toEqual(plateWear(plate, 'engine', 600))
      }
    })

    it('should wear each room\'s wall its own way', () => {
      const plates = platesIn(1200, 700)

      const engine = plates.map((plate) => plateWear(plate, 'engine', 700))
      const pilot = plates.map((plate) => plateWear(plate, 'pilot', 700))

      expect(engine.map((wear) => wear.shade)).not.toEqual(pilot.map((wear) => wear.shade))
      expect(engine.flatMap((wear) => wear.chips)).not.toEqual(pilot.flatMap((wear) => wear.chips))
    })

    it('should give every plate its own shade, some fresher and some faded', () => {
      const shades = platesIn(1200, 700).map((plate) => plateWear(plate, 'control', 700).shade)

      expect(new Set(shades.map((shade) => `${shade.tone}${shade.alpha}`)).size).toBe(shades.length)
      expect(shades.some((shade) => shade.tone === 'fresh')).toBe(true)
      expect(shades.some((shade) => shade.tone === 'faded')).toBe(true)
    })

    it('should keep every chip on its own plate', () => {
      for (const plate of manyPlates()) {
        for (const chip of plateWear(plate, 'mining', WALL_HEIGHT).chips) {
          expect(onPlate(plate, chip.x, chip.y)).toBe(true)
        }
      }
    })

    it('should run every streak down from the plate\'s top seam', () => {
      const streaks = manyPlates().flatMap((plate) => plateWear(plate, 'damage', WALL_HEIGHT).streaks.map((streak) => ({
        plate: plate,
        streak: streak,
      })))

      expect(streaks.length).toBeGreaterThan(0)
      for (const {
        plate, streak,
      } of streaks) {
        expect(streak.y).toBe(plate.y + 2)
        expect(onPlate(plate, streak.x, streak.y)).toBe(true)
      }
    })

    it('should weep rust from the rivets it blooms round', () => {
      for (const plate of manyPlates()) {
        const wear = plateWear(plate, 'maintenance', WALL_HEIGHT)
        const rivets = rivetsOf(plate)
        for (const bloom of wear.blooms) {
          expect(rivets.some((rivet) => rivet.x === bloom.x && rivet.y + 0.5 === bloom.y)).toBe(true)
          expect(wear.weeps.some((weep) => weep.x === bloom.x && weep.tone === 'rust')).toBe(true)
        }
      }
    })

    it('should scuff the wall far more low down than high up, and leave boot marks only low', () => {
      const wears = manyPlates().map((plate) => plateWear(plate, 'pilot', WALL_HEIGHT))
      const high = wears.filter((wear) => wear.plate.y < WALL_HEIGHT / 3)
      const low = wears.filter((wear) => wear.plate.y >= WALL_HEIGHT * 2 / 3)

      const scuffsOf = (group: typeof wears): number => group.reduce((sum, wear) => sum + wear.scratches.length + wear.marks.length, 0)
      expect(scuffsOf(low)).toBeGreaterThan(scuffsOf(high) * 2)
      expect(wears.flatMap((wear) => wear.marks).every((mark) => mark.y1 > WALL_HEIGHT * 0.4)).toBe(true)
    })

    it('should keep all of a plate\'s wear within its wear area, so a piece of the wall can leave out the plates that don\'t reach it', () => {
      const rooms: RoomId[] = [
        'control',
        'pilot',
        'engine',
        'maintenance',
        'mining',
        'damage',
      ]
      for (const room of rooms) {
        for (const plate of manyPlates()) {
          const wear = plateWear(plate, room, WALL_HEIGHT)
          const area = wearArea(plate)
          /**
           * Whether a point lies in the plate's wear area.
           * @param x Across.
           * @param y Down.
           */
          const within = (x: number, y: number): boolean => x >= area.x && x <= area.x + area.width && y >= area.y && y <= area.y + area.height
          for (const streak of [
            ...wear.streaks,
            ...wear.weeps,
          ]) {
            expect(within(streak.x - streak.width / 2 - Math.abs(streak.drift), streak.y)).toBe(true)
            expect(within(streak.x + streak.width / 2 + Math.abs(streak.drift), streak.y + streak.length)).toBe(true)
          }
          for (const scratch of wear.scratches) {
            if (scratch.shape === 'curve') {
              expect(within(scratch.x1, scratch.y1) && within(scratch.bendX, scratch.bendY) && within(scratch.x2, scratch.y2)).toBe(true)
            }
          }
          for (const mark of wear.marks) {
            expect(within(mark.x1 - mark.width, mark.y1 - mark.width) && within(mark.x2 + mark.width, mark.y2 + mark.width)).toBe(true)
          }
          for (const chip of wear.chips) {
            expect(within(chip.x, chip.y + chip.size + chip.weep)).toBe(true)
          }
          for (const bloom of wear.blooms) {
            expect(within(bloom.x - bloom.radius, bloom.y - bloom.radius) && within(bloom.x + bloom.radius, bloom.y + bloom.radius)).toBe(true)
          }
        }
      }
    })

    it('should rub some rivet heads bare and rust others, never both on one head', () => {
      const heads = manyPlates().flatMap((plate) => plateWear(plate, 'engine', WALL_HEIGHT).rivets)

      expect(heads.some((head) => head.rubbed)).toBe(true)
      expect(heads.some((head) => head.rusted)).toBe(true)
      expect(heads.some((head) => head.rubbed && head.rusted)).toBe(false)
    })
  })

  describe('lowGrime', () => {
    it('should gather grime only in the wall\'s lower half, thicker towards its foot', () => {
      const height = 900
      const rows = Math.ceil(height / GRIME_CELL)
      /**
       * The grime's darkening, summed over a row of samples.
       * @param row The row.
       */
      const rowGrime = (row: number): number => {
        let sum = 0
        for (let column = 0; column < 40; column++) {
          const grime = lowGrime('control', height, column, row)
          sum += grime.dark + grime.grime + grime.rust
        }
        return sum
      }

      for (let row = 0; row < rows / 2 - 1; row++) {
        expect(rowGrime(row)).toBe(0)
      }
      expect(rowGrime(rows - 1)).toBeGreaterThan(rowGrime(Math.round(rows * 0.75)))
      expect(rowGrime(Math.round(rows * 0.75))).toBeGreaterThan(0)
    })

    it('should give the same grime at a point whoever asks, and blotch it differently from room to room', () => {
      expect(lowGrime('engine', 800, 5, 27)).toEqual(lowGrime('engine', 800, 5, 27))
      expect(lowGrime('engine', 800, 5, 27)).not.toEqual(lowGrime('mining', 800, 5, 27))
    })
  })
})
