import {describe, it, expect} from 'vitest'
import {cameraView, depositMarks, forEachRockCell, isOpenWater, toViewPoint, type CameraView} from '@/components/displays/camera_view'
import {ROUGH_ACROSS, ROUGH_DOWN, ROUGH_STEP, roughOffset, roughPoint, seabedPoint, settleOnSeabed, traceRockCells, traceRockEdges} from '@/components/displays/seabed_outline'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

/** A call made on the drawing context */
interface PathCall {
  method: string // the method called
  args: number[] // what it was called with
}

/**
 * A solo mission on the Kestrel trench, its boat stopped in open water just above the first two methane deposits of the shelf.
 */
function missionOverMethane(): Mission {
  const mission = new Mission({
    layout: KESTREL_TRENCH,
    crewSize: 1,
    seed: 1,
  })
  mission.body.x = 137.5
  mission.body.y = 230
  return mission
}

/**
 * A stand-in drawing context that records the path calls made on it.
 * @param calls Where the calls are recorded.
 */
function pathRecorder(calls: PathCall[]): CanvasRenderingContext2D {
  /**
   * Records one call.
   * @param method The method's name.
   */
  const record = (method: string) => (...args: number[]): void => {
    calls.push({
      method: method,
      args: args,
    })
  }
  return {
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    closePath: record('closePath'),
  } as unknown as CanvasRenderingContext2D
}

/**
 * The rock cells in a window, by column and row.
 * @param view The window.
 * @param mission The mission.
 */
function rockCells(view: CameraView, mission: Mission): [number, number][] {
  const cells: [number, number][] = []
  forEachRockCell(view, mission.map, (column, row) => {
    cells.push([
      column,
      row,
    ])
  })
  return cells
}

describe('seabed_outline', () => {
  describe('roughOffset', () => {
    it('should nudge every place on the same grid point the same, so neighbouring outlines meet', () => {
      expect(roughOffset(100, 250)).toEqual(roughOffset(100 + ROUGH_STEP * 0.4, 250 - ROUGH_STEP * 0.4))
      expect(roughOffset(100, 250)).not.toEqual(roughOffset(100 + ROUGH_STEP, 250))
    })

    it('should nudge each point by a little, varying from point to point', () => {
      const offsets = Array.from({
        length: 200,
      }, (_, i) => roughOffset((i % 20) * ROUGH_STEP, Math.floor(i / 20) * ROUGH_STEP))

      expect(offsets.every(([
        across,
        down,
      ]) => Math.abs(across) <= ROUGH_ACROSS && Math.abs(down) <= ROUGH_DOWN)).toBe(true)
      expect(new Set(offsets.map(([across]) => across)).size).toBeGreaterThan(150)
    })
  })

  describe('traceRockCells', () => {
    it('should outline every rock cell in view as a closed shape, its points close to the cell\'s edges', () => {
      const mission = missionOverMethane()
      const view = cameraView(440, 248, mission)
      const calls: PathCall[] = []

      traceRockCells(pathRecorder(calls), view, mission.map)

      const cells = rockCells(view, mission)
      expect(cells.length).toBeGreaterThan(0)
      expect(calls.filter((call) => call.method === 'closePath')).toHaveLength(cells.length)
      expect(calls.filter((call) => call.method === 'moveTo')).toHaveLength(cells.length)
      const [
        firstColumn,
        firstRow,
      ] = cells[0] ?? []
      const [
        cornerX,
        cornerY,
      ] = toViewPoint(view, (firstColumn ?? 0) * view.cellSize, (firstRow ?? 0) * view.cellSize)
      const firstPoint = calls[0]?.args ?? []
      expect(Math.abs((firstPoint[0] ?? Number.NaN) - cornerX)).toBeLessThanOrEqual(ROUGH_ACROSS * view.scale + 1e-9)
      expect(Math.abs((firstPoint[1] ?? Number.NaN) - cornerY)).toBeLessThanOrEqual(ROUGH_DOWN * view.scale + 1e-9)
    })
  })

  describe('traceRockEdges', () => {
    it('should draw one rough line for every face of rock in view that meets open water, and none inside the rock', () => {
      const mission = missionOverMethane()
      const view = cameraView(440, 248, mission)
      const calls: PathCall[] = []

      traceRockEdges(pathRecorder(calls), view, mission.map)

      const faces = rockCells(view, mission).reduce((count, [
        column,
        row,
      ]) => count + [
        isOpenWater(mission.map, column, row - 1),
        isOpenWater(mission.map, column + 1, row),
        isOpenWater(mission.map, column, row + 1),
        isOpenWater(mission.map, column - 1, row),
      ].filter((open) => open).length, 0)
      expect(faces).toBeGreaterThan(0)
      expect(calls.filter((call) => call.method === 'moveTo')).toHaveLength(faces)
      expect(calls.filter((call) => call.method === 'lineTo')).toHaveLength(faces * (view.cellSize / ROUGH_STEP))
    })
  })

  describe('seabedPoint', () => {
    it('should follow the rough line along a cell\'s top: through each outline point as drawn, and in a straight line between two', () => {
      const view = cameraView(440, 248, missionOverMethane())
      const depth = 250
      const [acrossNudge] = roughOffset(100, depth)
      const before = roughPoint(view, 100, depth)
      const after = roughPoint(view, 100 + ROUGH_STEP, depth)

      const [
        ,
        onPoint,
      ] = seabedPoint(view, 100 + acrossNudge, depth)
      // Halfway across the drawn segment, wherever its nudged ends put it
      const halfwayX = view.left + (before[0] + after[0]) / 2 / view.scale
      const [
        between,
        betweenY,
      ] = seabedPoint(view, halfwayX, depth)

      expect(onPoint).toBeCloseTo(before[1])
      expect(between).toBeCloseTo((before[0] + after[0]) / 2)
      expect(betweenY).toBeCloseTo((before[1] + after[1]) / 2)
    })

    it('should meet the drawn line at a deposit\'s place in the middle of a cell, whichever way its outline points were nudged', () => {
      const view = cameraView(440, 248, missionOverMethane())
      const depth = 250
      for (let gridX = 0; gridX < 400; gridX += ROUGH_STEP) {
        const before = roughPoint(view, gridX, depth)
        const after = roughPoint(view, gridX + ROUGH_STEP, depth)
        const following = roughPoint(view, gridX + 2 * ROUGH_STEP, depth)
        const [
          x,
          y,
        ] = seabedPoint(view, gridX + ROUGH_STEP / 2, depth)
        // The drawn segment that spans the place: the one from this grid point, or the next if this one's nudge passed it
        const [
          start,
          end,
        ] = x <= after[0] ? [
          before,
          after,
        ] : [
          after,
          following,
        ]

        expect(y).toBeCloseTo(start[1] + ((end[1] - start[1]) * (x - start[0])) / (end[0] - start[0]))
      }
    })
  })

  describe('settleOnSeabed', () => {
    it('should set each deposit\'s foot just inside the rough seabed of its cell, keeping the rest of its mark', () => {
      const mission = missionOverMethane()
      const view = cameraView(440, 248, mission)
      const marks = depositMarks(view, mission)

      const settled = settleOnSeabed(view, marks)

      expect(settled).toHaveLength(marks.length)
      settled.forEach((mark, index) => {
        const [
          ,
          seabedY,
        ] = seabedPoint(view, mark.deposit.x, mark.deposit.y + view.cellSize / 2)
        expect(mark.y).toBeCloseTo(seabedY + 0.4 * view.scale)
        expect(mark.x).toBe(marks[index]?.x)
        expect(mark.inReach).toBe(marks[index]?.inReach)
      })
    })
  })
})
