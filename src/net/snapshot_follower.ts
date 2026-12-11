/**
 * The side of a crew mission on a computer that isn't the host's: its mission follows the host's state without losing
 * its own player's walk or the actions the host hasn't applied yet, and each event plays once.
 */
import type {CrewInput} from '@/game/crew_input'
import type {Mission, MissionEvent} from '@/game/mission'
import type {HostPayload, InputMessage} from '@/net/crew_message'

/**
 * Numbers this computer's player's actions; takes in the host's states, keeping the local crew member's walk and
 * applying again the actions the host hasn't confirmed; and sorts the events to play: this player's own from the local
 * mission, everyone else's from the host's.
 */
export class SnapshotFollower {
  readonly mission: Mission // this computer's mission, without authority
  private pending: InputMessage[] = [] // actions sent that the host hasn't confirmed yet, oldest first
  private nextSeq: number // the number the next action gets
  private lastEventSeq = 0 // the host's last event handed out to play
  private held: MissionEvent[] = [] // the local player's own events taken out of the mission before a state came in

  /**
   * Follows the host for a mission.
   * @param mission This computer's mission, without authority.
   */
  constructor(mission: Mission) {
    this.mission = mission
    // Counted from the clock in milliseconds, so a player back in the same crew numbers every action above those of an
    // earlier visit, which the host still confirms; no one takes more than one action a millisecond
    this.nextSeq = Date.now()
  }

  /**
   * Numbers an action this computer's player just took, keeps it until the host confirms it, and returns the message
   * to send. Called after the local mission applied it, so where the player stands includes it.
   * @param input The action.
   */
  record(input: CrewInput): InputMessage {
    const crew = this.mission.crew
    const message: InputMessage = {
      seq: this.nextSeq,
      at: {
        position: crew.position,
        destination: crew.destination,
      },
      input: input,
    }
    this.nextSeq++
    this.pending.push(message)
    return message
  }

  /**
   * Takes in a state the host published: keeps the local crew member's walk, takes everything else from the host,
   * drops the actions the host has applied and applies the others again, each from where the player stood when taking
   * it, throwing away the events that makes. A walk isn't applied again, as the walk kept already shows it, but its
   * letting go of the job held is. While the player pumps, the pump's clock stays this computer's, so no stroke sounds
   * twice. Returns the events to play now: the host's newer than the last ones handed out, but the local player's own,
   * which the local mission tells of.
   * @param payload What the host published.
   */
  receive(payload: HostPayload): MissionEvent[] {
    const mission = this.mission
    const local = mission.localMember
    // The local mission's events not yet played would be lost with the ones the re-applied actions make
    this.held.push(...this.ownEvents(mission.takeEvents()))

    const crew = mission.crew
    const walk = {
      position: crew.position,
      destination: crew.destination,
      legRooms: crew.legRooms,
      footfalls: crew.footfalls,
      lastStride: crew.lastStride,
    }
    const pumpSeconds = crew.holding?.kind === 'pump' ? crew.pumpSeconds : null
    mission.restore(payload.state)

    const ack = payload.acks?.[String(local)] ?? 0
    this.pending = this.pending.filter((message) => message.seq > ack)
    const restored = mission.crew
    for (const message of this.pending) {
      restored.position = message.at.position
      restored.destination = message.at.destination
      if (message.input.kind === 'walk') {
        restored.holding = null
      } else {
        mission.apply(local, message.input)
      }
    }
    mission.takeEvents()
    restored.position = walk.position
    restored.destination = walk.destination
    restored.legRooms = walk.legRooms
    restored.footfalls = walk.footfalls
    restored.lastStride = walk.lastStride
    if (pumpSeconds !== null && restored.holding?.kind === 'pump') {
      restored.pumpSeconds = pumpSeconds
    }

    const toPlay: MissionEvent[] = []
    for (const numbered of payload.events ?? []) {
      if (numbered.seq <= this.lastEventSeq) {
        continue
      }
      this.lastEventSeq = numbered.seq
      if (!('member' in numbered.event) || numbered.event.member !== local) {
        toPlay.push(numbered.event)
      }
    }
    return toPlay
  }

  /**
   * Hands over the local mission's events to play since the last call: only the local player's own, as the host's
   * states bring everyone else's.
   */
  takeEvents(): MissionEvent[] {
    const events = [
      ...this.held,
      ...this.ownEvents(this.mission.takeEvents()),
    ]
    this.held = []
    return events
  }

  /**
   * The events tagged with the local crew member.
   * @param events Events from the local mission.
   */
  private ownEvents(events: MissionEvent[]): MissionEvent[] {
    const local = this.mission.localMember
    return events.filter((event) => 'member' in event && event.member === local)
  }
}
