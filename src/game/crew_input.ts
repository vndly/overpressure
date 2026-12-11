/**
 * Every action a player takes at the controls, as a message the mission applies for one crew member: the same message
 * whether the player sits at this computer or another.
 */
import type {RoomId, SystemId, ToolId} from '@/game/catalog'
import type {HeldAction} from '@/game/mission'
import type {Point} from '@/game/mission_map'

/** One action at the controls */
export type CrewInput =
  | {kind: 'walk',
    room: RoomId}
  | {kind: 'hold',
    action: HeldAction}
  | {kind: 'release'}
  | {kind: 'powerValve',
    radians: number} // the turn, positive clockwise
  | {kind: 'ventValve',
    radians: number}
  | {kind: 'thrust',
    value: number} // from -1 (full astern) to 1 (full ahead)
  | {kind: 'ballast',
    value: number} // from 0 (empty) to 1 (full)
  | {kind: 'ping'}
  | {kind: 'sonarAuto',
    on: boolean}
  | {kind: 'chartMark',
    point: Point}
  | {kind: 'resetBreaker',
    system: SystemId}
  | {kind: 'takeTool',
    tool: ToolId}
  | {kind: 'returnTool',
    tool: ToolId}

/** A control that keeps no held job but shows whose hand last worked it */
export type ControlId = 'thrust' | 'ballast' | 'powerValve' | 'ventValve' | 'ping' | 'sonarAuto' | 'chartMark'

/** Which crew member last worked a control, and when */
export interface ControlTouch {
  member: number // the crew member's index
  time: number // the mission clock when they last worked it, in seconds
}

/** The control each input works, for those that show whose hand is on them */
export const INPUT_CONTROLS: Partial<Record<CrewInput['kind'], ControlId>> = {
  thrust: 'thrust',
  ballast: 'ballast',
  powerValve: 'powerValve',
  ventValve: 'ventValve',
  ping: 'ping',
  sonarAuto: 'sonarAuto',
  chartMark: 'chartMark',
}
