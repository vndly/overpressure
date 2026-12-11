/**
 * The host's side of a crew mission's step: the actions of the rest of the crew applied to the host's mission, and the
 * state and events the host publishes for them.
 */
import type {Mission, MissionEvent} from '@/game/mission'
import type {HostPayload, InputMessage, NumberedEvent} from '@/net/crew_message'

/** An event in the ring, with the mission clock it happened at */
interface RingEntry extends NumberedEvent {
  time: number // the mission clock when the host's mission told of it, in seconds
}

/**
 * Applies the actions other crew members sent, in the order they arrived, each from where its sender stood; keeps the
 * last couple of seconds of the host mission's events, numbered; and builds what the host publishes.
 */
export class HostRelay {
  static readonly EVENT_SECONDS = 2 // how long an event stays in the ring, by the mission clock
  readonly mission: Mission // the host's mission, the one that decides
  private queue: {member: number,
    message: InputMessage}[] = [] // actions received since the last step, in arrival order
  private acks: Record<string, number> = {} // the last action applied from each crew member, by index as text
  private ring: RingEntry[] = [] // the events of the last couple of seconds, oldest first
  private nextEventSeq = 1 // the number the next event gets
  private arrivals: MissionEvent[] = [] // arrivals of crew members stood in the room they were still walking to

  /**
   * Relays for a host's mission.
   * @param mission The host's mission, the one that decides.
   */
  constructor(mission: Mission) {
    this.mission = mission
  }

  /**
   * Queues an action a crew member sent, for the next step.
   * @param member The crew member who sent it, by index.
   * @param message The action.
   */
  receive(member: number, message: InputMessage): void {
    this.queue.push({
      member: member,
      message: message,
    })
  }

  /**
   * Applies every queued action in arrival order: stands its crew member where they stood when they acted, then
   * applies it. Each player owns their own walk, so the host never refuses an action because its own copy of that crew
   * member is still on the way; a copy stood in the room it was walking to is told as arriving, as its walk then never
   * ends in the mission.
   */
  applyQueued(): void {
    const queued = this.queue
    this.queue = []
    for (const entry of queued) {
      const crewMember = this.mission.crewMembers[entry.member]
      if (crewMember === undefined) {
        continue
      }
      const wasWalking = crewMember.walking
      crewMember.position = entry.message.at.position
      crewMember.walkTo(entry.message.at.destination)
      if (wasWalking && !crewMember.walking) {
        this.arrivals.push({
          kind: 'arrived',
          room: crewMember.destination,
          member: entry.member,
        })
      }
      this.mission.apply(entry.member, entry.message.input)
      const key = String(entry.member)
      this.acks[key] = Math.max(this.acks[key] ?? 0, entry.message.seq)
    }
  }

  /**
   * Hands over the host mission's events since the last call, for the host to play, and keeps them in the ring for the
   * rest of the crew.
   */
  takeEvents(): MissionEvent[] {
    const events = [
      ...this.arrivals,
      ...this.mission.takeEvents(),
    ]
    this.arrivals = []
    const time = this.mission.time
    for (const event of events) {
      this.ring.push({
        seq: this.nextEventSeq,
        event: event,
        time: time,
      })
      this.nextEventSeq++
    }
    this.ring = this.ring.filter((entry) => entry.time >= time - HostRelay.EVENT_SECONDS)
    return events
  }

  /** What the host publishes now: its whole mission, the events in the ring and the last action applied from each */
  get payload(): HostPayload {
    return {
      state: this.mission.snapshot,
      events: this.ring.map((entry) => ({
        seq: entry.seq,
        event: entry.event,
      })),
      acks: {
        ...this.acks,
      },
    }
  }
}
