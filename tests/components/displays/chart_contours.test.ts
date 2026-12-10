import {describe, it, expect} from 'vitest'
import {COASTLINE_LEVEL, contourLines, type ContourLine} from '@/components/displays/chart_contours'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {MissionMap, type Point} from '@/game/mission_map'

/**
 * A small map of open water with the start and the dock in its top row, and the given rows of seabed under it.
 * @param seabed Rows of cells under the top row, as wide as it: '.' water, '#' charted rock, '%' rock missing from the chart.
 */
function smallMap(seabed: string[]): MissionMap {
  return new MissionMap({
    name: 'Test',
    cellSize: 10,
    rows: [
      'A........B',
      ...seabed,
    ],
    zones: [],
  })
}

/**
 * How far a point lies from the nearest edge between a charted rock cell and a cell that isn't, in metres.
 * @param map The seabed.
 * @param point The point, in metres.
 */
function distanceToRockEdge(map: MissionMap, point: Point): number {
  const cell = map.cellSize
  const isRock = (column: number, row: number): boolean => row >= 0 && map.cellKind(column, row) === 'rock'
  let nearest = Infinity
  for (let row = 0; row < map.rows; row++) {
    for (let column = 0; column < map.columns; column++) {
      if (!isRock(column, row)) {
        continue
      }
      // Each side of the rock cell that faces something else, as a segment
      const sides: [number, number, number, number, boolean][] = [
        [
          column,
          row,
          column + 1,
          row,
          !isRock(column, row - 1),
        ],
        [
          column,
          row + 1,
          column + 1,
          row + 1,
          row + 1 < map.rows && !isRock(column, row + 1),
        ],
        [
          column,
          row,
          column,
          row + 1,
          column > 0 && !isRock(column - 1, row),
        ],
        [
          column + 1,
          row,
          column + 1,
          row + 1,
          column + 1 < map.columns && !isRock(column + 1, row),
        ],
      ]
      for (const [
        fromColumn,
        fromRow,
        toColumn,
        toRow,
        facesWater,
      ] of sides) {
        if (!facesWater) {
          continue
        }
        const x = Math.max(fromColumn * cell, Math.min(toColumn * cell, point.x))
        const y = Math.max(fromRow * cell, Math.min(toRow * cell, point.y))
        nearest = Math.min(nearest, Math.hypot(point.x - x, point.y - y))
      }
    }
  }
  return nearest
}

/**
 * The lines that show on the map: a small map's water floor carries on below it, and the line along that floor stays out of sight.
 * @param map The seabed.
 * @param lines The lines.
 */
function linesOnMap(map: MissionMap, lines: ContourLine[]): ContourLine[] {
  return lines.filter((line) => line.points.some((point) => point.y <= map.height))
}

/**
 * Every point of some lines that falls on the map.
 * @param map The seabed.
 * @param lines The lines.
 */
function pointsOnMap(map: MissionMap, lines: ContourLine[]): Point[] {
  return lines.flatMap((line) => line.points).filter((point) => point.x >= 0 && point.x <= map.width && point.y >= 0 && point.y <= map.height)
}

describe('chart_contours', () => {
  describe('contourLines', () => {
    it('should run the Kestrel trench\'s coastline past both edges of the chart, ending out of sight below its floor', () => {
      const map = new MissionMap(KESTREL_TRENCH)
      const lines = contourLines(map, COASTLINE_LEVEL)

      expect(lines.length).toBeGreaterThan(0)
      for (const line of lines) {
        const first = line.points[0]
        const last = line.points[line.points.length - 1]
        expect(line.closed || (first !== undefined && last !== undefined && first.y > map.height && last.y > map.height)).toBe(true)
      }
      const xs = lines.flatMap((line) => line.points.map((point) => point.x))
      expect(Math.min(...xs)).toBeLessThan(0)
      expect(Math.max(...xs)).toBeGreaterThan(map.width)
    })

    it('should keep the Kestrel trench\'s coastline within half a cell of the charted rock\'s edge', () => {
      const map = new MissionMap(KESTREL_TRENCH)
      const points = pointsOnMap(map, contourLines(map, COASTLINE_LEVEL))

      expect(points.length).toBeGreaterThan(100)
      for (const point of points) {
        expect(distanceToRockEdge(map, point)).toBeLessThanOrEqual(map.cellSize / 2)
      }
    })

    it('should go round a block of charted rock alone, rounding its corners', () => {
      const map = smallMap([
        '..........',
        '...####...',
        '...####...',
        '...####...',
        '..........',
      ])

      const lines = linesOnMap(map, contourLines(map, COASTLINE_LEVEL))

      expect(lines).toHaveLength(1)
      expect(lines[0]?.closed).toBe(true)
      const xs = lines[0]?.points.map((point) => point.x) ?? []
      const ys = lines[0]?.points.map((point) => point.y) ?? []
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(30)
      expect(Math.max(...xs)).toBeLessThanOrEqual(70)
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(20)
      expect(Math.max(...ys)).toBeLessThanOrEqual(50)
      // A rounded corner keeps clear of the block's square corner
      expect(lines[0]?.points.some((point) => point.x === 30 && point.y === 20)).toBe(false)
    })

    it('should leave rock missing from the chart off every line', () => {
      const map = smallMap([
        '..........',
        '...%%%%...',
        '...%%%%...',
        '...%%%%...',
        '..........',
      ])

      expect(linesOnMap(map, contourLines(map, COASTLINE_LEVEL))).toEqual([])
      expect(linesOnMap(map, contourLines(map, 1.5))).toEqual([])
    })

    it('should go round rock missing from the chart too on the seabed sonar hears, leaving the chart\'s lines as they were', () => {
      const map = smallMap([
        '..........',
        '...%%%%...',
        '...%%%%...',
        '...%%%%...',
        '..........',
      ])

      const heard = linesOnMap(map, contourLines(map, COASTLINE_LEVEL, 'heard'))
      expect(heard).toHaveLength(1)
      expect(heard[0]?.closed).toBe(true)
      expect(linesOnMap(map, contourLines(map, COASTLINE_LEVEL))).toEqual([])
    })

    it('should draw the lines further from open water inside the rock, clear of its edge', () => {
      const map = new MissionMap(KESTREL_TRENCH)
      const points = pointsOnMap(map, contourLines(map, 1.5))

      expect(points.length).toBeGreaterThan(0)
      for (const point of points) {
        expect(map.isSolid(point.x, point.y)).toBe(true)
        expect(distanceToRockEdge(map, point)).toBeGreaterThan(map.cellSize * 0.4)
      }
    })

    it('should work out the lines of a map once, giving the same lines back after', () => {
      const map = new MissionMap(KESTREL_TRENCH)

      expect(contourLines(map, COASTLINE_LEVEL)).toBe(contourLines(map, COASTLINE_LEVEL))
      expect(contourLines(map, 1.5)).not.toBe(contourLines(map, COASTLINE_LEVEL))
    })
  })
})
