/**
 * The arm camera's window on the seabed: 220 m across, centred on the boat. Where the rock cells and the deposits
 * fall in it, where the arm's joints go, and the boat's outline.
 */
import {RESOURCE_NAMES} from '@/game/catalog'
import type {MissionMap} from '@/game/mission_map'
import type {Deposit, Mission} from '@/game/mission'

export const CAMERA_VIEW_WIDTH = 220 // metres of seabed the camera shows across

/** The camera's window on the seabed, for one frame */
export interface CameraView {
  width: number // CSS pixels across
  height: number // CSS pixels down
  scale: number // pixels per metre
  left: number // metres from the map's left edge to the window's left edge
  top: number // metres below the surface to the window's top edge
  cellSize: number // metres per map cell
  centreX: number // the boat, in pixels from the left
  centreY: number // the boat, in pixels from the top
}

/** A deposit in view, placed on the seabed */
export interface DepositMark {
  deposit: Deposit // the deposit
  name: string // its resource's name
  x: number // the foot of the deposit, in pixels from the left
  y: number // the foot of the deposit, in pixels from the top
  inReach: boolean // whether the arm reaches it
  targeted: boolean // whether it is the arm's target, the one its Extract button works on
  extracting: boolean // whether the arm is working on it now
  share: number // how much of it has been pulled free, from 0 to 1
}

/**
 * The camera's window for a canvas of a size, centred on the boat.
 * @param width CSS pixels across.
 * @param height CSS pixels down.
 * @param mission The mission.
 */
export function cameraView(width: number, height: number, mission: Mission): CameraView {
  const scale = width / CAMERA_VIEW_WIDTH
  return {
    width: width,
    height: height,
    scale: scale,
    left: mission.body.x - width / scale / 2,
    top: mission.body.y - height / scale / 2,
    cellSize: mission.map.cellSize,
    centreX: width / 2,
    centreY: height / 2,
  }
}

/**
 * Converts metres on the map to pixels in the window.
 * @param view The window.
 * @param x Metres from the map's left edge.
 * @param y Metres below the surface.
 */
export function toViewPoint(view: CameraView, x: number, y: number): [number, number] {
  return [
    (x - view.left) * view.scale,
    (y - view.top) * view.scale,
  ]
}

/**
 * Calls back for every rock cell in the window, charted or not: the camera sees whatever is close.
 * @param view The window.
 * @param map The seabed.
 * @param visit Gets the cell's column and row, its top-left corner in pixels and its size in pixels.
 */
export function forEachRockCell(view: CameraView, map: MissionMap, visit: (column: number, row: number, x: number, y: number, size: number) => void): void {
  const cell = view.cellSize
  const firstColumn = Math.floor(view.left / cell)
  const firstRow = Math.max(0, Math.floor(view.top / cell))
  for (let row = firstRow; row * cell < view.top + view.height / view.scale; row++) {
    for (let column = firstColumn; column * cell < view.left + view.width / view.scale; column++) {
      if (map.cellKind(column, row) !== 'water') {
        const [
          x,
          y,
        ] = toViewPoint(view, column * cell, row * cell)
        visit(column, row, x, y, cell * view.scale)
      }
    }
  }
}

/**
 * Whether a cell is open water; above the surface counts as water.
 * @param map The seabed.
 * @param column The cell's column.
 * @param row The cell's row.
 */
export function isOpenWater(map: MissionMap, column: number, row: number): boolean {
  return row < 0 || map.cellKind(column, row) === 'water'
}

/**
 * The deposits still on the seabed and in the window, or just outside it, each standing on the seabed of its cell:
 * the top of the rock under it.
 * @param view The window.
 * @param mission The mission.
 * @param margin Pixels beyond the window's edges that still count as in view, so a deposit slides out rather than vanishing.
 */
export function depositMarks(view: CameraView, mission: Mission, margin = 40): DepositMark[] {
  const inReach = new Set(mission.depositsInReach.map((deposit) => deposit.id))
  const targetId = mission.armTarget?.id
  const holding = mission.holding
  const marks: DepositMark[] = []
  for (const deposit of mission.deposits) {
    if (deposit.extracted) {
      continue
    }
    const [
      x,
      y,
    ] = toViewPoint(view, deposit.x, deposit.y + view.cellSize / 2)
    if (x < -margin || y < -margin || x > view.width + margin || y > view.height + margin) {
      continue
    }
    const extracting = holding?.kind === 'extract' && holding.depositId === deposit.id
    const worked = extracting && mission.extractDepositId === deposit.id
    marks.push({
      deposit: deposit,
      name: RESOURCE_NAMES[deposit.resource],
      x: x,
      y: y,
      inReach: inReach.has(deposit.id),
      targeted: deposit.id === targetId,
      extracting: extracting,
      share: worked ? Math.min(1, mission.extractSeconds / mission.extractTime(deposit.resource)) : 0,
    })
  }
  return marks
}

/**
 * Where the elbow of a two-link arm goes for its hand to reach a target, bent upwards, away from the seabed.
 * A target out of reach gets the arm stretched straight towards it.
 * @param shoulderX The shoulder, in pixels from the left.
 * @param shoulderY The shoulder, in pixels from the top.
 * @param targetX The target, in pixels from the left.
 * @param targetY The target, in pixels from the top.
 * @param upperLength The upper link's length, in pixels.
 * @param forearmLength The forearm's length, in pixels.
 */
export function elbowPosition(shoulderX: number, shoulderY: number, targetX: number, targetY: number, upperLength: number, forearmLength: number): [number, number] {
  const dx = targetX - shoulderX
  const dy = targetY - shoulderY
  const distance = Math.max(1, Math.min(Math.hypot(dx, dy), upperLength + forearmLength))
  const direction = Math.atan2(dy, dx)
  const cosine = (upperLength * upperLength + distance * distance - forearmLength * forearmLength) / (2 * upperLength * distance)
  const bend = Math.acos(Math.max(-1, Math.min(1, cosine)))
  const oneWay: [number, number] = [
    shoulderX + Math.cos(direction - bend) * upperLength,
    shoulderY + Math.sin(direction - bend) * upperLength,
  ]
  const otherWay: [number, number] = [
    shoulderX + Math.cos(direction + bend) * upperLength,
    shoulderY + Math.sin(direction + bend) * upperLength,
  ]
  return oneWay[1] <= otherWay[1] ? oneWay : otherWay
}

/**
 * Where the arm's shoulder is: under the hull, just ahead of the middle.
 * @param view The window.
 */
export function armShoulder(view: CameraView): [number, number] {
  return [
    view.centreX + 2 * view.scale,
    view.centreY + 5.5 * view.scale,
  ]
}

/**
 * A repeatable pseudo-random number from 0 up to 1, so the rock's grain stays put from frame to frame.
 * @param seed Any number.
 */
export function noise(seed: number): number {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return value - Math.floor(value)
}

/** Draws a path in metres from the boat's middle, y downwards, at the window's scale */
interface BoatPen {
  move: (x: number, y: number) => void // starts a new piece of the outline
  line: (x: number, y: number) => void // a straight edge to a point
  curve: (controlX1: number, controlY1: number, controlX2: number, controlY2: number, x: number, y: number) => void // a curved edge to a point
}

/**
 * A pen that draws in metres from the boat's middle, so every point of the outline is scaled with the window.
 * @param ctx The drawing context.
 * @param view The window.
 */
function boatPen(ctx: CanvasRenderingContext2D, view: CameraView): BoatPen {
  /**
   * Metres across from the boat's middle, in pixels from the window's left.
   * @param x Metres, positive towards the bow.
   */
  const across = (x: number): number => view.centreX + x * view.scale
  /**
   * Metres down from the boat's middle, in pixels from the window's top.
   * @param y Metres, positive downwards.
   */
  const down = (y: number): number => view.centreY + y * view.scale
  return {
    move: (x, y) => {
      ctx.moveTo(across(x), down(y))
    },
    line: (x, y) => {
      ctx.lineTo(across(x), down(y))
    },
    curve: (controlX1, controlY1, controlX2, controlY2, x, y) => {
      ctx.bezierCurveTo(across(controlX1), down(controlY1), across(controlX2), down(controlY2), across(x), down(y))
    },
  }
}

/**
 * Traces the boat in profile, bow to the right, as one closed path ready to fill or stroke: a teardrop hull 40 m long
 * like the real one, the sail set forward with its plane, the upper and lower stern fins and the propeller. The keel is
 * flat 5.5 m below the middle, where the arm's shoulder sits.
 * @param ctx The drawing context.
 * @param view The window.
 */
export function traceBoat(ctx: CanvasRenderingContext2D, view: CameraView): void {
  const pen = boatPen(ctx, view)
  ctx.beginPath()
  // The rounded bow, up to the deck
  pen.move(20, 0)
  pen.curve(20, -3.4, 17.2, -5.5, 12.6, -5.5)
  pen.line(11.4, -5.5)
  // The sail, raked back, with its plane's rounded nose sticking out ahead of it
  pen.curve(10.8, -5.5, 10.55, -5.85, 10.5, -6.4)
  pen.line(10.4, -7.7)
  pen.line(11.9, -7.75)
  pen.curve(12.55, -7.75, 12.55, -8.55, 11.9, -8.55)
  pen.line(10.3, -8.6)
  pen.line(10.1, -10.1)
  pen.curve(9.95, -10.95, 9.4, -11.3, 8.5, -11.3)
  pen.line(5.6, -11)
  pen.curve(5, -10.95, 4.7, -10.75, 4.6, -10.35)
  pen.line(3.75, -6.4)
  pen.curve(3.6, -5.8, 3.25, -5.5, 2.7, -5.5)
  // The deck aft, tapering to the stern
  pen.line(-4, -5.5)
  pen.curve(-8.5, -5.5, -12, -3.9, -14.6, -2.9)
  // The upper stern fin, swept back
  pen.line(-16.75, -4.05)
  pen.curve(-16.9, -4.25, -17.05, -4.3, -17.3, -4.3)
  pen.line(-17.75, -4.3)
  pen.curve(-17.95, -4.3, -18.05, -4.15, -18.1, -3.95)
  pen.line(-18.8, -0.95)
  // The propeller's shaft and its two blades
  pen.line(-19.2, -0.75)
  pen.line(-19.6, -0.6)
  pen.line(-19.75, -2.9)
  pen.curve(-19.8, -3.45, -20.5, -3.45, -20.55, -2.9)
  pen.line(-20.6, -0.6)
  pen.line(-21, -0.35)
  pen.curve(-21.3, -0.2, -21.3, 0.2, -21, 0.35)
  pen.line(-20.6, 0.6)
  pen.line(-20.55, 2.9)
  pen.curve(-20.5, 3.45, -19.8, 3.45, -19.75, 2.9)
  pen.line(-19.6, 0.6)
  pen.line(-19.2, 0.75)
  pen.line(-18.8, 0.95)
  // The lower stern fin
  pen.line(-18.1, 3.95)
  pen.curve(-18.05, 4.15, -17.95, 4.3, -17.75, 4.3)
  pen.line(-17.3, 4.3)
  pen.curve(-17.05, 4.3, -16.9, 4.25, -16.75, 4.05)
  pen.line(-14.6, 2.9)
  // The flat keel, back round to the bow
  pen.curve(-12, 3.9, -8.5, 5.5, -4, 5.5)
  pen.line(12.6, 5.5)
  pen.curve(17.2, 5.5, 20, 3.4, 20, 0)
  ctx.closePath()
}
