/**
 * Where the arm camera letters each deposit's name tag: above the deposit's target brackets, clear of the range
 * numbers under the boat, inside the picture, and lifted over a tag it would overlap.
 */
import type {CameraView, DepositMark} from '@/components/displays/camera_view'

const RANGE_CLEARANCE = 30 // pixels either side of the boat's middle kept clear for the range numbers under it
const EDGE_MARGIN = 6 // pixels kept clear at the picture's sides
const SPACING_ACROSS = 4 // pixels kept between tags side by side
const SPACING_DOWN = 2 // pixels kept between tags one over the other
const LIFT_GAP = 3 // pixels between a tag and the one it is lifted over

/** A deposit's name tag, placed on the picture */
export interface CameraTag {
  mark: DepositMark // the deposit it names
  text: string // what it says
  x: number // its left edge, in pixels
  y: number // its top edge, in pixels
  width: number // pixels across
  height: number // pixels down
}

/** How the tags are lettered */
export interface TagLettering {
  measure: (text: string) => number // a text's width in pixels, in the tags' font
  height: number // pixels from a tag's top to its bottom
  padding: number // pixels either side of the text
  gap: number // pixels between a tag's bottom and the top of its deposit's brackets
  reach: number // the arm's reach in pixels: how far below the boat the range numbers run
}

/**
 * Half the width of the target brackets round a deposit, in pixels: 7 m, but never under 9 px.
 * @param view The window.
 */
export function bracketSize(view: CameraView): number {
  return Math.max(9, 7 * view.scale)
}

/**
 * Whether a tag at a place would come too close to one already placed.
 * @param x The tag's left edge.
 * @param y The tag's top edge.
 * @param width The tag's width.
 * @param height The tag's height.
 * @param other The tag already placed.
 */
function crowds(x: number, y: number, width: number, height: number, other: CameraTag): boolean {
  return x < other.x + other.width + SPACING_ACROSS
    && other.x < x + width + SPACING_ACROSS
    && y < other.y + other.height + SPACING_DOWN
    && other.y < y + height + SPACING_DOWN
}

/**
 * Places a name tag over every deposit, from left to right: centred over its brackets, pushed aside off the range
 * numbers under the boat, kept inside the picture, then lifted over any tag it would crowd.
 * @param view The window.
 * @param marks The deposits in view.
 * @param lettering How the tags are lettered.
 */
export function placeTags(view: CameraView, marks: readonly DepositMark[], lettering: TagLettering): CameraTag[] {
  const placed: CameraTag[] = []
  const clearLeft = view.centreX - RANGE_CLEARANCE
  const clearRight = view.centreX + RANGE_CLEARANCE
  const clearBottom = view.centreY + lettering.reach
  const leftToRight = [...marks].sort((first, second) => first.x - second.x)
  for (const mark of leftToRight) {
    const text = mark.inReach ? `${mark.name}, in reach` : mark.name
    const width = lettering.measure(text) + lettering.padding * 2
    let x = mark.x - width / 2
    let y = mark.y - bracketSize(view) * 2 - lettering.gap - lettering.height
    if (x < clearRight && clearLeft < x + width && y < clearBottom) {
      x = mark.x < view.centreX ? Math.min(x, clearLeft - width) : Math.max(x, clearRight)
    }
    x = Math.min(view.width - width - EDGE_MARGIN, Math.max(EDGE_MARGIN, x))
    let crowded = placed.find((other) => crowds(x, y, width, lettering.height, other))
    while (crowded !== undefined) {
      y = crowded.y - lettering.height - LIFT_GAP
      crowded = placed.find((other) => crowds(x, y, width, lettering.height, other))
    }
    placed.push({
      mark: mark,
      text: text,
      x: x,
      y: y,
      width: width,
      height: lettering.height,
    })
  }
  return placed
}
