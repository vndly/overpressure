/**
 * The side of a crew mission on a computer that isn't the host's: its mission follows the host's state without losing
 * its own player's walk or the actions the host hasn't applied yet, and each event plays once: the player's own from
 * this computer's mission (a leak sealed, a fire put out or a deposit taken from the host's too, should it get there
 * first; cargo let out or burnt from the host's alone), and everyone else's from the host's.
 */
import type {CrewInput} from '@/game/crew_input'
import type {Mission, MissionEvent} from '@/game/mission'
import type {HostPayload, InputMessage} from '@/net/crew_message'

/**
 * The player's own events told only by the host's: a unit of cargo let out or burnt takes from the hold, which only the
 * host's state keeps, so this computer's mission can tell of one twice, after a state gives the unit back, or never,
 * after a state takes it first
 */
const HOST_TOLD_KINDS: readonly MissionEvent['kind'][] = [
  'dumped',
  'burnt',
]

/**
 * The key of a job's end that a host state can set back or past, so the player's own mission tells of it again or never:
 * a leak sealed, a fire put out, a deposit taken; null for any other event.
 * @param event The event.
 */
function jobEnd(event: MissionEvent): string | null {
  switch (event.kind) {
    case 'sealed':
      return `leak ${event.leakId}`
    case 'extinguished':
      return `fire ${event.fireId}`
    case 'extracted':
      return `deposit ${event.depositId}`
    default:
      return null
  }
}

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
  private jobEndsHeard = new Set<string>() // the player's own job ends already played, or already past when this computer joined
  private primed = false // whether a host state came in yet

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
   * Takes in a state the host published: keeps the local crew member's walk (but on the first state, before the player
   * did anything, which finds them where the host last saw them), takes everything else from the host,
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

    // The first state finds the player where a fresh mission starts, as after a reload: unless they already moved, they
    // stand where the host last saw them
    const keepWalk = this.primed || this.pending.length > 0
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
    if (keepWalk) {
      restored.position = walk.position
      restored.destination = walk.destination
      restored.legRooms = walk.legRooms
      restored.footfalls = walk.footfalls
      restored.lastStride = walk.lastStride
    }
    if (pumpSeconds !== null && restored.holding?.kind === 'pump') {
      restored.pumpSeconds = pumpSeconds
    }

    const toPlay: MissionEvent[] = []
    for (const numbered of payload.events ?? []) {
      if (numbered.seq <= this.lastEventSeq) {
        continue
      }
      this.lastEventSeq = numbered.seq
      const event = numbered.event
      const end = jobEnd(event)
      if (!('member' in event) || event.member !== local) {
        toPlay.push(event)
      } else if (HOST_TOLD_KINDS.includes(event.kind)) {
        if (this.primed) {
          toPlay.push(event)
        }
      } else if (end !== null && !this.jobEndsHeard.has(end)) {
        // The host's word on the player's own job end: played now if this computer never got there, unless it ended
        // before this computer came in, as after a reload
        this.jobEndsHeard.add(end)
        if (this.primed) {
          toPlay.push(event)
        }
      }
    }
    this.primed = true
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
   * The events to play of those tagged with the local crew member: a job's end once, though a host state set the work
   * back and the local mission finished it again; none of those the host alone tells of.
   * @param events Events from the local mission.
   */
  private ownEvents(events: MissionEvent[]): MissionEvent[] {
    const local = this.mission.localMember
    return events.filter((event) => {
      if (!('member' in event) || event.member !== local || HOST_TOLD_KINDS.includes(event.kind)) {
        return false
      }
      const end = jobEnd(event)
      if (end === null) {
        return true
      }
      if (this.jobEndsHeard.has(end)) {
        return false
      }
      this.jobEndsHeard.add(end)
      return true
    })
  }
}
