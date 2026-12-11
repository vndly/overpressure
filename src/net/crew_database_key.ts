/**
 * The key the app provides the crew database with: a function that connects on first call, so the built game loads the
 * Firebase SDK only once a crews' part of the game needs it (the home screen's Join panel or a crew's address), and the
 * tests hand in the in-memory database instead.
 */
import type {InjectionKey} from 'vue'
import type {CrewDatabase} from '@/net/crew_database'

/** Connects to the crew database, signing in first; every call gets the same connection */
export type OpenCrewDatabase = () => Promise<CrewDatabase>

export const CREW_DATABASE: InjectionKey<OpenCrewDatabase> = Symbol('crew database')
