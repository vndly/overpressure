/**
 * A crew member: which room they are in, their walk between rooms and the tools in their hands.
 */
import {ROOMS_BOW_TO_STERN, type RoomId, type ToolId} from '@/game/catalog'

/**
 * Walks between rooms, taking time for each room crossed, and carries tools from the damage control rack.
 * A walk can be redirected halfway.
 */
export class CrewMember {
  static readonly STEPS_PER_SECOND = 7 // how often the walking figure changes step; a foot lands on every other change, as it strides
  position: number // where along the boat they are: the index of a room from the bow, fractional while walking
  destination: RoomId // the room they are in or walking to
  tools: ToolId[] = [] // tools in hand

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

  /**
   * Starts walking to a room, or turns round on the way.
   * @param room Where to go.
   */
  walkTo(room: RoomId): void {
    this.destination = room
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
