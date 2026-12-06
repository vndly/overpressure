/**
 * The rock in the arm camera's picture, drawn rough rather than as square map cells: every rock cell's outline gets a
 * point every 5 m, each nudged by a repeatable amount, so neighbouring cells still meet and the shape stays put from
 * frame to frame. Also where a deposit stands on that rough seabed.
 */
import {forEachRockCell, isOpenWater, noise, toViewPoint, type CameraView, type DepositMark} from '@/components/displays/camera_view'
import type {MissionMap} from '@/game/mission_map'

export const ROUGH_STEP = 5 // metres between the points of a rock outline
export const ROUGH_ACROSS = 2.4 // the most metres a point is nudged across
export const ROUGH_DOWN = 1.4 // the most metres a point is nudged up or down
const DEPOSIT_SINK = 0.4 // metres a deposit's foot sits below the rough seabed line, so it stands in it rather than over it

/** A point in metres: across from the map's left edge, and down from the surface */
type MetrePoint = [number, number]

/**
 * How far the outline point nearest a place is nudged, in metres across and down. Every place on the same 5 m grid
 * point gets the same nudge, whichever cell's outline it belongs to.
 * @param x Metres from the map's left edge.
 * @param y Metres below the surface.
 */
export function roughOffset(x: number, y: number): [number, number] {
  const column = Math.round(x / ROUGH_STEP)
  const row = Math.round(y / ROUGH_STEP)
  return [
    (noise(column * 7.13 + row * 91.7) - 0.5) * 2 * ROUGH_ACROSS,
    (noise(column * 13.1 + row * 47.3 + 5) - 0.5) * 2 * ROUGH_DOWN,
  ]
}

/**
 * Where a point of a rock outline falls in the window once nudged, in pixels.
 * @param view The window.
 * @param x Metres from the map's left edge.
 * @param y Metres below the surface.
 */
export function roughPoint(view: CameraView, x: number, y: number): [number, number] {
  const [
    acrossNudge,
    downNudge,
  ] = roughOffset(x, y)
  return toViewPoint(view, x + acrossNudge, y + downNudge)
}

/**
 * The points along a cell's edge, one every 5 m, both ends included.
 * @param fromX Where the edge starts, in metres across.
 * @param fromY Where the edge starts, in metres down.
 * @param toX Where the edge ends, in metres across.
 * @param toY Where the edge ends, in metres down.
 */
function edgePoints(fromX: number, fromY: number, toX: number, toY: number): MetrePoint[] {
  const steps = Math.round(Math.hypot(toX - fromX, toY - fromY) / ROUGH_STEP)
  return Array.from({
    length: steps + 1,
  }, (_, i): MetrePoint => [
    fromX + ((toX - fromX) * i) / steps,
    fromY + ((toY - fromY) * i) / steps,
  ])
}

/**
 * Adds one line through a run of points to the current path, nudged and in pixels.
 * @param ctx The drawing context.
 * @param view The window.
 * @param points The points, in metres.
 */
function addRoughLine(ctx: CanvasRenderingContext2D, view: CameraView, points: readonly MetrePoint[]): void {
  points.forEach(([
    x,
    y,
  ], index) => {
    const [
      pixelX,
      pixelY,
    ] = roughPoint(view, x, y)
    if (index === 0) {
      ctx.moveTo(pixelX, pixelY)
    } else {
      ctx.lineTo(pixelX, pixelY)
    }
  })
}

/**
 * Adds every rock cell in the window to the current path as a closed rough outline, ready to fill or to clip to.
 * @param ctx The drawing context.
 * @param view The window.
 * @param map The seabed.
 */
export function traceRockCells(ctx: CanvasRenderingContext2D, view: CameraView, map: MissionMap): void {
  const cell = view.cellSize
  forEachRockCell(view, map, (column, row) => {
    const left = column * cell
    const top = row * cell
    const right = left + cell
    const bottom = top + cell
    addRoughLine(ctx, view, [
      ...edgePoints(left, top, right, top),
      ...edgePoints(right, top, right, bottom).slice(1),
      ...edgePoints(right, bottom, left, bottom).slice(1),
      ...edgePoints(left, bottom, left, top).slice(1, -1),
    ])
    ctx.closePath()
  })
}

/**
 * Adds the rough edges of the rock that face open water to the current path, ready to stroke.
 * @param ctx The drawing context.
 * @param view The window.
 * @param map The seabed.
 */
export function traceRockEdges(ctx: CanvasRenderingContext2D, view: CameraView, map: MissionMap): void {
  const cell = view.cellSize
  forEachRockCell(view, map, (column, row) => {
    const left = column * cell
    const top = row * cell
    const right = left + cell
    const bottom = top + cell
    if (isOpenWater(map, column, row - 1)) {
      addRoughLine(ctx, view, edgePoints(left, top, right, top))
    }
    if (isOpenWater(map, column + 1, row)) {
      addRoughLine(ctx, view, edgePoints(right, top, right, bottom))
    }
    if (isOpenWater(map, column, row + 1)) {
      addRoughLine(ctx, view, edgePoints(right, bottom, left, bottom))
    }
    if (isOpenWater(map, column - 1, row)) {
      addRoughLine(ctx, view, edgePoints(left, bottom, left, top))
    }
  })
}

/**
 * Where an outline point along a cell's top is drawn once nudged, in metres.
 * @param gridX The point's place on the 5 m grid, in metres across.
 * @param y The depth of the cell's top, in metres.
 */
function nudgedPoint(gridX: number, y: number): MetrePoint {
  const [
    acrossNudge,
    downNudge,
  ] = roughOffset(gridX, y)
  return [
    gridX + acrossNudge,
    y + downNudge,
  ]
}

/**
 * Where the rough line along the top of a rock cell passes at a point across, in pixels: between two outline points
 * it runs straight from one to the other, as the outline is drawn, nudges across included.
 * @param view The window.
 * @param x Metres from the map's left edge.
 * @param y The depth of the cell's top, in metres.
 */
export function seabedPoint(view: CameraView, x: number, y: number): [number, number] {
  const below = Math.floor(x / ROUGH_STEP) * ROUGH_STEP
  let start = nudgedPoint(below, y)
  let end = nudgedPoint(below + ROUGH_STEP, y)
  // A nudge moves a point less than half a step across, so the drawn points keep their order and the segment over x
  // starts at the grid point below x or at one of its neighbours
  if (x < start[0]) {
    end = start
    start = nudgedPoint(below - ROUGH_STEP, y)
  } else if (x > end[0]) {
    start = end
    end = nudgedPoint(below + 2 * ROUGH_STEP, y)
  }
  const share = (x - start[0]) / (end[0] - start[0])
  return toViewPoint(view, x, start[1] + (end[1] - start[1]) * share)
}

/**
 * The deposits moved onto the rough seabed: each one's foot set just inside the rough line where its cell's floor is.
 * @param view The window.
 * @param marks The deposits in view, standing on their cells' floors.
 */
export function settleOnSeabed(view: CameraView, marks: readonly DepositMark[]): DepositMark[] {
  return marks.map((mark) => {
    const [
      ,
      seabedY,
    ] = seabedPoint(view, mark.deposit.x, mark.deposit.y + view.cellSize / 2)
    return {
      ...mark,
      y: seabedY + DEPOSIT_SINK * view.scale,
    }
  })
}
