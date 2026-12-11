/**
 * A crew member: which room they are in, their walk between rooms, the tools in their hands and the job they hold.
 */
import {ROOMS_BOW_TO_STERN, type ResourceKind, type RoomId, type ToolId} from '@/game/catalog'
import type {HeldAction} from '@/game/mission'

/**
 * Walks between rooms, taking time for each room crossed, carries tools from the damage control rack and holds one
 * job down at a time. A walk can be redirected halfway.
 */
export class CrewMember {
  static readonly STEPS_PER_SECOND = 7 // how often a walk changes step; a foot lands on every other change, as it strides
  position: number // where along the boat they are: the index of a room from the bow, fractional while walking
  destination: RoomId // the room they are in or walking to
  tools: ToolId[] = [] // tools in hand
  holding: HeldAction | null = null // what they are holding down, if anything
  pumpSeconds = 0 // how long their pump has run since it was last pressed
  dumpSeconds = 0 // time spent letting the current unit of cargo out of the hold
  dumpResource: ResourceKind | null = null // the resource they are letting out of the hold
  footfalls = 0 // feet landed on the walk under way, so they alternate
  lastStride = -1 // the walk's change of step the last foot landed on, so no stride lands twice
  legRooms = 0 // rooms between where the walk set off or turned round and where it is going

  /**
   * Places the crew member in a room.
   * @param room Where they start.
   */
  constructor(room: RoomId) {
    this.destination = room
    this.position = ROOMS_BOW_TO_STERN.indexOf(room)
  }

  /** Whether they are between rooms */
  get walking(): boolean {
    return this.position !== ROOMS_BOW_TO_STERN.indexOf(this.destination)
  }

  /** The room they are standing in, or null while walking */
  get room(): RoomId | null {
    return this.walking ? null : this.destination
  }

  /** The share of the walk under way covered so far, from where it set off or last turned round; whole in a room */
  get walkProgress(): number {
    if (!this.walking || this.legRooms === 0) {
      return 1
    }
    return 1 - Math.abs(ROOMS_BOW_TO_STERN.indexOf(this.destination) - this.position) / this.legRooms
  }

  /**
   * Starts walking to a room, or turns round on the way. Sent again to the room already walked to, the walk goes on.
   * @param room Where to go.
   */
  walkTo(room: RoomId): void {
    if (room === this.destination) {
      return
    }
    this.destination = room
    this.legRooms = Math.abs(ROOMS_BOW_TO_STERN.indexOf(room) - this.position)
  }

  /**
   * Walks for one step.
   * @param seconds The length of the step.
   * @param secondsPerRoom Time to walk from one room to the next.
   */
  step(seconds: number, secondsPerRoom: number): void {
    const target = ROOMS_BOW_TO_STERN.indexOf(this.destination)
    const reach = secondsPerRoom > 0 ? seconds / secondsPerRoom : Infinity
    if (Math.abs(target - this.position) <= reach) {
      this.position = target
    } else {
      this.position += Math.sign(target - this.position) * reach
    }
  }

  /**
   * Picks up a tool. Returns false when it is already in hand or their hands are full.
   * @param tool The tool to take.
   * @param slots How many tools they can carry.
   */
  takeTool(tool: ToolId, slots: number): boolean {
    if (this.tools.includes(tool) || this.tools.length >= slots) {
      return false
    }
    this.tools.push(tool)
    return true
  }

  /**
   * Puts a tool back.
   * @param tool The tool to return.
   */
  returnTool(tool: ToolId): void {
    this.tools = this.tools.filter((carried) => carried !== tool)
  }
}
