import {describe, it, expect} from 'vitest'
import {bracketSize, placeTags, type CameraTag, type TagLettering} from '@/components/displays/camera_tags'
import {cameraView, type CameraView, type DepositMark} from '@/components/displays/camera_view'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

const REACH = 120 // pixels the range numbers run below the boat in these tests

/**
 * A window 800 px across on a fresh mission.
 */
function wideView(): CameraView {
  return cameraView(800, 450, new Mission({
    layout: KESTREL_TRENCH,
    crewSize: 1,
    seed: 1,
  }))
}

/**
 * A deposit's mark at a place in the picture.
 * @param id Tells the deposits apart.
 * @param x Its foot, in pixels from the left.
 * @param y Its foot, in pixels from the top.
 * @param inReach Whether the arm reaches it.
 */
function mark(id: number, x: number, y: number, inReach = false): DepositMark {
  return {
    deposit: {
      id: id,
      resource: 'lithium',
      x: 0,
      y: 0,
      extracted: false,
    },
    name: 'Lithium',
    x: x,
    y: y,
    inReach: inReach,
    targeted: false,
    extracting: false,
    share: 0,
  }
}

/** Lettering 8 px a letter, 19 px tall */
const LETTERING: TagLettering = {
  measure: (text) => text.length * 8,
  height: 19,
  padding: 5,
  gap: 6,
  reach: REACH,
}

/**
 * The tag placed for a deposit.
 * @param tags The tags placed.
 * @param id The deposit's id.
 */
function tagFor(tags: CameraTag[], id: number): CameraTag {
  const found = tags.find((tag) => tag.mark.deposit.id === id)
  if (found === undefined) {
    throw new Error(`No tag for deposit ${id}`)
  }
  return found
}

describe('camera_tags', () => {
  describe('bracketSize', () => {
    it('should make the brackets 7 m across each half, but never under 9 px', () => {
      expect(bracketSize(wideView())).toBeCloseTo(7 * wideView().scale)
      expect(bracketSize(cameraView(220, 124, new Mission({
        layout: KESTREL_TRENCH,
        crewSize: 1,
        seed: 1,
      })))).toBe(9)
    })
  })

  describe('placeTags', () => {
    it('should name every deposit, saying which ones the arm reaches', () => {
      const tags = placeTags(wideView(), [
        mark(1, 100, 400, true),
        mark(2, 700, 400),
      ], LETTERING)

      expect(tagFor(tags, 1).text).toBe('Lithium, in reach')
      expect(tagFor(tags, 2).text).toBe('Lithium')
      expect(tagFor(tags, 2).width).toBe('Lithium'.length * 8 + 10)
    })

    it('should centre a tag over its deposit, above the brackets', () => {
      const view = wideView()

      const tag = tagFor(placeTags(view, [mark(1, 120, 400)], LETTERING), 1)

      expect(tag.x + tag.width / 2).toBeCloseTo(120)
      expect(tag.y + tag.height).toBeCloseTo(400 - bracketSize(view) * 2 - LETTERING.gap)
    })

    it('should push a tag off the range numbers under the boat, to its deposit\'s side', () => {
      const view = wideView()

      const tags = placeTags(view, [
        mark(1, view.centreX - 10, view.centreY + 60),
        mark(2, view.centreX + 10, view.centreY + 60),
      ], LETTERING)

      expect(tagFor(tags, 1).x + tagFor(tags, 1).width).toBeLessThanOrEqual(view.centreX - 30)
      expect(tagFor(tags, 2).x).toBeGreaterThanOrEqual(view.centreX + 30)
    })

    it('should keep every tag inside the picture', () => {
      const view = wideView()

      const tags = placeTags(view, [
        mark(1, 2, 400, true),
        mark(2, view.width - 2, 400, true),
      ], LETTERING)

      expect(tagFor(tags, 1).x).toBeGreaterThanOrEqual(6)
      expect(tagFor(tags, 2).x + tagFor(tags, 2).width).toBeLessThanOrEqual(view.width - 6)
    })

    it('should lift a tag over one it would crowd, leaving them clear of each other', () => {
      const tags = placeTags(wideView(), [
        mark(1, 120, 400),
        mark(2, 150, 400),
      ], LETTERING)

      const left = tagFor(tags, 1)
      const right = tagFor(tags, 2)
      expect(right.y).toBe(left.y - LETTERING.height - 3)
      expect(right.y + right.height).toBeLessThan(left.y)
    })
  })
})
