/**
 * What the computers of a crew send each other during a mission: a player's action on its way to the host, and the
 * host's state on its way to everyone else. Both go through a database that drops nulls, empty lists and empty records,
 * so whatever may be empty is optional.
 */
import type {RoomId} from '@/game/catalog'
import type {CrewInput} from '@/game/crew_input'
import type {MissionEvent} from '@/game/mission'
import type {MissionSnapshot} from '@/game/mission_snapshot'

/** Where a crew member stood when they acted, as their own computer saw it */
export interface CrewStance {
  position: number // the index of a room from the bow, fractional while walking
  destination: RoomId // the room they are in or walking to
}

/** One action of a player who isn't the host, on its way to the host */
export interface InputMessage {
  seq: number // rises by one with each action the player takes, from the clock in milliseconds when their game started
  at: CrewStance // where they stood, so the host stands them there before applying the action
  input: CrewInput // the action
}

/** An event the host's mission told of, numbered so each computer plays it once */
export interface NumberedEvent {
  seq: number // rises by one with each event, from 1
  event: MissionEvent // what happened
}

/** What the host publishes a few times a second */
export interface HostPayload {
  state: MissionSnapshot // the host's whole mission
  events?: NumberedEvent[] // the events of the last couple of seconds, oldest first
  acks?: Record<string, number> // the last action applied from each crew member, by their index written as text; the database may hand this back as a list
}
