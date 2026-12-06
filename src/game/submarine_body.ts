/**
 * The boat as a moving body: where it is, how fast it goes, and what it runs into.
 */
import type {Balance} from '@/game/balance'
import type {MissionMap, Point} from '@/game/mission_map'

/** A hit against rock during one step */
export interface Collision {
  speed: number // the impact speed into the rock, in m/s
  offset: number // where along the hull it hit, from -HALF_LENGTH (stern) to HALF_LENGTH (bow)
}

const HALF_LENGTH = 20 // metres from the boat's centre to its bow
const HALF_HEIGHT = 6 // metres from the boat's centre to its keel

/** Points around the hull's outline, relative to its centre, that are tested against rock */
const HULL_POINTS: readonly Point[] = Array.from({
  length: 16,
}, (_, index) => {
  const angle = (index / 16) * Math.PI * 2
  return {
    x: Math.cos(angle) * HALF_LENGTH,
    y: Math.sin(angle) * HALF_HEIGHT,
  }
})

/**
 * Moves the boat with inertia: thrust and dive accelerate it, drag slows it, and the heavier it is
 * the slower it gets going. Rock stops it with a bounce.
 */
export class SubmarineBody {
  static readonly HALF_LENGTH = HALF_LENGTH // metres from the centre to the bow
  static readonly HALF_HEIGHT = HALF_HEIGHT // metres from the centre to the keel
  x: number // metres from the map's left edge
  y: number // metres below the surface
  velocityX = 0 // m/s, positive ahead (towards the map's right edge)
  velocityY = 0 // m/s, positive diving

  /**
   * Places the boat, stopped.
   * @param start Its centre.
   */
  constructor(start: Point) {
    this.x = start.x
    this.y = start.y
  }

  /** Speed through the water in m/s */
  get speed(): number {
    return Math.hypot(this.velocityX, this.velocityY)
  }

  /** The angle the boat is moving at against level, ahead or astern alike, in degrees: 0 level, 90 straight down, -90 straight up */
  get heading(): number {
    if (this.speed < 0.05) {
      return 0
    }
    return (Math.atan2(this.velocityY, Math.abs(this.velocityX)) * 180) / Math.PI
  }

  /** Metres below the surface */
  get depth(): number {
    return this.y
  }

  /**
   * Moves the boat for one step. Returns the collision when it ran into rock.
   * @param seconds The length of the step.
   * @param thrust The thrust that reaches the propeller, from -1 to 1.
   * @param dive The dive planes' position, from -1 (rise) to 1 (dive).
   * @param mass The boat's total mass with cargo and flood water, in tonnes.
   * @param map The seabed.
   * @param balance The mission's balance values.
   */
  step(seconds: number, thrust: number, dive: number, mass: number, map: MissionMap, balance: Balance): Collision | null {
    const massFactor = balance.emptyMass / Math.max(balance.emptyMass, mass)
    this.velocityX += (thrust * balance.thrustAcceleration * massFactor - balance.horizontalDrag * this.velocityX) * seconds
    this.velocityY += (dive * balance.diveAcceleration * massFactor - balance.verticalDrag * this.velocityY) * seconds

    const nextX = this.x + this.velocityX * seconds
    let nextY = this.y + this.velocityY * seconds
    if (nextY < balance.surfaceClearance) {
      nextY = balance.surfaceClearance
      this.velocityY = Math.max(0, this.velocityY)
    }

    const hits = SubmarineBody.hullPointsInRock(nextX, nextY, map)
    if (hits.length === 0) {
      this.x = nextX
      this.y = nextY
      return null
    }

    // The surface normal points from the touching part of the hull back towards the centre
    let normalX = 0
    let normalY = 0
    for (const point of hits) {
      normalX -= point.x / (HALF_LENGTH * HALF_LENGTH)
      normalY -= point.y / (HALF_HEIGHT * HALF_HEIGHT)
    }
    const normalLength = Math.hypot(normalX, normalY) || 1
    normalX /= normalLength
    normalY /= normalLength
    const along = this.velocityX * normalX + this.velocityY * normalY
    if (along < 0) {
      this.velocityX -= (1 + balance.bounce) * along * normalX
      this.velocityY -= (1 + balance.bounce) * along * normalY
    }

    // Slide along the rock where one axis is still free
    if (SubmarineBody.hullPointsInRock(nextX, this.y, map).length === 0) {
      this.x = nextX
    } else if (SubmarineBody.hullPointsInRock(this.x, nextY, map).length === 0) {
      this.y = nextY
    }

    if (along >= 0) {
      return null
    }
    const offset = hits.reduce((sum, point) => sum + point.x, 0) / hits.length
    return {
      speed: -along,
      offset: offset,
    }
  }

  /**
   * The hull points, relative to the centre, that would be inside rock with the centre at a position.
   * @param x The centre's distance from the left edge.
   * @param y The centre's depth.
   * @param map The seabed.
   */
  private static hullPointsInRock(x: number, y: number, map: MissionMap): Point[] {
    return HULL_POINTS.filter((point) => map.isSolid(x + point.x, y + point.y))
  }
}
