/**
 * The key the game screen hands down the crew's names with, by crew member, so the room strip and the rooms can name
 * the crewmates they show; empty in solo play.
 */
import type {InjectionKey, Ref} from 'vue'

export const CREW_NAMES: InjectionKey<Readonly<Ref<readonly string[]>>> = Symbol('crew names')
