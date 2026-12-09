import {describe, it, expect} from 'vitest'
import {armShoulder, CAMERA_VIEW_WIDTH, cameraView, depositMarks, elbowPosition, forEachRockCell, isOpenWater, noise, toViewPoint, traceBoat, type CameraView} from '@/components/displays/camera_view'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission, type Deposit} from '@/game/mission'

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
 * The first deposit within the arm's reach.
 * @param mission The mission.
 */
function depositInReach(mission: Mission): Deposit {
  const deposit = mission.depositsInReach[0]
  if (deposit === undefined) {
    throw new Error('No deposit in reach')
  }
  return deposit
}

/**
 * Every point of the boat's outline, in metres from the middle of the view, as traced at one camera width.
 * @param width The camera's width in pixels.
 */
function boatOutlineInMetres(width: number): number[][] {
  const view: CameraView = cameraView(width, width * 9 / 16, missionOverMethane())
  const points: number[][] = []
  /**
   * Records the points of one path command, as pairs of x and y.
   * @param coordinates The command's coordinates.
   */
  const record = (...coordinates: number[]): void => {
    for (let i = 0; i + 1 < coordinates.length; i += 2) {
      points.push([
        ((coordinates[i] ?? 0) - view.centreX) / view.scale,
        ((coordinates[i + 1] ?? 0) - view.centreY) / view.scale,
      ])
    }
  }
  const context = {
    beginPath: () => undefined,
    closePath: () => undefined,
    moveTo: record,
    lineTo: record,
    bezierCurveTo: record,
  } as unknown as CanvasRenderingContext2D
  traceBoat(context, view)
  return points
}

describe('camera_view', () => {
  describe('cameraView', () => {
    it('should show 220 m of seabed across, centred on the boat', () => {
      const mission = missionOverMethane()

      const view = cameraView(440, 220, mission)

      expect(view.scale).toBe(440 / CAMERA_VIEW_WIDTH)
      expect(view.left).toBe(137.5 - 110)
      expect(view.top).toBe(230 - 55)
      expect(toViewPoint(view, mission.body.x, mission.body.y)).toEqual([
        view.centreX,
        view.centreY,
      ])
    })
  })

  describe('forEachRockCell', () => {
    it('should visit every rock cell in view, and nothing else', () => {
      const mission = missionOverMethane()
      const view = cameraView(440, 220, mission)
      const visited: [number, number][] = []

      forEachRockCell(view, mission.map, (column, row) => {
        visited.push([
          column,
          row,
        ])
      })

      expect(visited.length).toBeGreaterThan(0)
      for (const [
        column,
        row,
      ] of visited) {
        expect(mission.map.cellKind(column, row)).not.toBe('water')
        expect((column + 1) * mission.map.cellSize).toBeGreaterThan(view.left)
        expect(column * mission.map.cellSize).toBeLessThan(view.left + CAMERA_VIEW_WIDTH)
      }
    })
  })

  describe('isOpenWater', () => {
    it('should count water and the sky above the surface as open, and rock as not', () => {
      const mission = missionOverMethane()

      expect(isOpenWater(mission.map, 0, -1)).toBe(true)
      expect(isOpenWater(mission.map, 0, 0)).toBe(true)
      expect(isOpenWater(mission.map, 0, 10)).toBe(false)
    })
  })

  describe('depositMarks', () => {
    it('should mark the deposits in view, flagging the ones the arm reaches', () => {
      const mission = missionOverMethane()

      const marks = depositMarks(cameraView(440, 220, mission), mission)

      expect(marks.filter((mark) => mark.inReach).map((mark) => mark.deposit.id)).toEqual(mission.depositsInReach.map((deposit) => deposit.id))
      expect(marks.every((mark) => mark.name === 'Methane')).toBe(true)
      expect(marks.some((mark) => mark.extracting)).toBe(false)
    })

    it('should mark the arm\'s target, the nearest deposit in reach, and no other', () => {
      const mission = missionOverMethane()

      const marks = depositMarks(cameraView(440, 220, mission), mission)

      expect(marks.filter((mark) => mark.inReach)).toHaveLength(2)
      expect(marks.filter((mark) => mark.targeted).map((mark) => mark.deposit.id)).toEqual([mission.armTarget?.id])
    })

    it('should leave out deposits far out of view and deposits already extracted', () => {
      const mission = missionOverMethane()
      const deposit = depositInReach(mission)
      const view = cameraView(440, 220, mission)
      const everyMark = depositMarks(view, mission)

      deposit.extracted = true

      const marks = depositMarks(view, mission)
      expect(marks).toHaveLength(everyMark.length - 1)
      expect(marks.some((mark) => mark.deposit.id === deposit.id)).toBe(false)
      expect(everyMark.length).toBeLessThan(mission.deposits.length)
    })

    it('should give the deposit being extracted its share of the work done', () => {
      const mission = missionOverMethane()
      const deposit = depositInReach(mission)
      mission.hold({
        kind: 'extract',
        depositId: deposit.id,
      })
      mission.extractDepositId = deposit.id
      mission.extractSeconds = mission.extractTime(deposit.resource) / 4

      const mark = depositMarks(cameraView(440, 220, mission), mission).find((candidate) => candidate.deposit.id === deposit.id)

      expect(mark?.extracting).toBe(true)
      expect(mark?.share).toBeCloseTo(0.25)
    })

    it('should stand each deposit on the floor of its cell', () => {
      const mission = missionOverMethane()
      const view = cameraView(440, 220, mission)

      const marks = depositMarks(view, mission)

      expect(marks.length).toBeGreaterThan(0)
      for (const mark of marks) {
        const [
          footX,
          footY,
        ] = toViewPoint(view, mark.deposit.x, mark.deposit.y + view.cellSize / 2)
        expect(mark.x).toBeCloseTo(footX)
        expect(mark.y).toBeCloseTo(footY)
      }
    })
  })

  describe('elbowPosition', () => {
    it('should place the elbow so both links keep their length and the hand reaches the target', () => {
      const [
        elbowX,
        elbowY,
      ] = elbowPosition(0, 0, 60, 40, 50, 40)

      expect(Math.hypot(elbowX, elbowY)).toBeCloseTo(50)
      expect(Math.hypot(60 - elbowX, 40 - elbowY)).toBeCloseTo(40)
    })

    it('should bend the arm upwards, away from the seabed', () => {
      const [
        ,
        elbowY,
      ] = elbowPosition(0, 0, 60, 0, 40, 40)

      expect(elbowY).toBeLessThan(0)
    })

    it('should stretch the arm straight towards a target out of reach', () => {
      const [
        elbowX,
        elbowY,
      ] = elbowPosition(0, 0, 300, 0, 40, 40)

      expect(elbowX).toBeCloseTo(40)
      expect(elbowY).toBeCloseTo(0)
    })
  })

  describe('armShoulder', () => {
    it('should put the shoulder under the hull, just ahead of the middle', () => {
      const view = cameraView(440, 220, missionOverMethane())

      const [
        shoulderX,
        shoulderY,
      ] = armShoulder(view)

      expect(shoulderX).toBeGreaterThan(view.centreX)
      expect(shoulderY).toBeGreaterThan(view.centreY)
    })
  })

  describe('noise', () => {
    it('should give the same number for the same seed, from 0 up to 1', () => {
      const values = Array.from({
        length: 50,
      }, (_, seed) => noise(seed))

      expect(values.every((value) => value >= 0 && value < 1)).toBe(true)
      expect(noise(7)).toBe(noise(7))
      expect(new Set(values).size).toBeGreaterThan(40)
    })
  })

  describe('traceBoat', () => {
    it('should draw the whole boat to scale, whatever the camera\'s width', () => {
      const narrow = boatOutlineInMetres(320)
      const wide = boatOutlineInMetres(960)

      expect(wide).toHaveLength(narrow.length)
      wide.forEach((point, index) => {
        const twin = narrow[index] ?? []
        expect(point[0]).toBeCloseTo(twin[0] ?? Number.NaN)
        expect(point[1]).toBeCloseTo(twin[1] ?? Number.NaN)
      })
    })

    it('should point the bow to the right and end in the propeller, about 41 m from end to end', () => {
      const outline = boatOutlineInMetres(960)
      const across = outline.map((point) => point[0] ?? Number.NaN)

      expect(Math.max(...across)).toBeCloseTo(20)
      expect(Math.min(...across)).toBeCloseTo(-21.3)
    })

    it('should sit the arm\'s shoulder on the flat keel', () => {
      const view = cameraView(960, 540, missionOverMethane())
      const [
        shoulderX,
        shoulderY,
      ] = armShoulder(view)
      const shoulder = [
        (shoulderX - view.centreX) / view.scale,
        (shoulderY - view.centreY) / view.scale,
      ]
      const keel = boatOutlineInMetres(960).filter((point) => Math.abs((point[1] ?? Number.NaN) - (shoulder[1] ?? Number.NaN)) < 1e-6)

      expect(Math.min(...keel.map((point) => point[0] ?? Number.NaN))).toBeLessThan(shoulder[0] ?? Number.NaN)
      expect(Math.max(...keel.map((point) => point[0] ?? Number.NaN))).toBeGreaterThan(shoulder[0] ?? Number.NaN)
      expect(Math.max(...boatOutlineInMetres(960).map((point) => point[1] ?? Number.NaN))).toBeCloseTo(shoulder[1] ?? Number.NaN)
    })
  })
})
