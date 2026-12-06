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
 * The deposits still on the seabed and in the window, or just outside it, each placed on the seabed of its cell.
 * @param view The window.
 * @param mission The mission.
 * @param margin Pixels beyond the window's edges that still count as in view, so a deposit slides out rather than vanishing.
 */
export function depositMarks(view: CameraView, mission: Mission, margin = 40): DepositMark[] {
  const inReach = new Set(mission.depositsInReach.map((deposit) => deposit.id))
  const holding = mission.holding
  const marks: DepositMark[] = []
  for (const deposit of mission.deposits) {
    if (deposit.extracted) {
      continue
    }
    const [
      x,
      y,
    ] = toViewPoint(view, deposit.x, deposit.y + view.cellSize / 2 - 4)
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

/**
 * Traces the boat in profile, bow to the right, as a new path ready to fill or stroke: the hull, the sail and the rudder,
 * 40 m long like the real one.
 * @param ctx The drawing context.
 * @param view The window.
 */
export function traceBoat(ctx: CanvasRenderingContext2D, view: CameraView): void {
  const unit = view.scale
  const centreX = view.centreX
  const centreY = view.centreY
  ctx.beginPath()
  ctx.moveTo(centreX - 20 * unit, centreY)
  ctx.bezierCurveTo(centreX - 20 * unit, centreY - 4 * unit, centreX - 14 * unit, centreY - 5.5 * unit, centreX - 8 * unit, centreY - 5.5 * unit)
  ctx.lineTo(centreX + 12 * unit, centreY - 5.5 * unit)
  ctx.bezierCurveTo(centreX + 18 * unit, centreY - 5.5 * unit, centreX + 20 * unit, centreY - 2.5 * unit, centreX + 20 * unit, centreY)
  ctx.bezierCurveTo(centreX + 20 * unit, centreY + 2.5 * unit, centreX + 18 * unit, centreY + 5.5 * unit, centreX + 12 * unit, centreY + 5.5 * unit)
  ctx.lineTo(centreX - 8 * unit, centreY + 5.5 * unit)
  ctx.bezierCurveTo(centreX - 14 * unit, centreY + 5.5 * unit, centreX - 20 * unit, centreY + 4 * unit, centreX - 20 * unit, centreY)
  ctx.closePath()
  // The sail
  ctx.moveTo(centreX - 3 * unit, centreY - 5 * unit)
  ctx.lineTo(centreX - 2 * unit, centreY - 10 * unit)
  ctx.lineTo(centreX + 4 * unit, centreY - 10 * unit)
  ctx.lineTo(centreX + 5.5 * unit, centreY - 5 * unit)
  ctx.closePath()
  // The rudder
  ctx.moveTo(centreX - 18.5 * unit, centreY - 1.5 * unit)
  ctx.lineTo(centreX - 23 * unit, centreY - 5 * unit)
  ctx.lineTo(centreX - 22.5 * unit, centreY + 0.5 * unit)
  ctx.closePath()
}
