/**
 * The key the app hands its sound board down with, so the game screen, the crew lobby and the controls play on it.
 */
import type {InjectionKey} from 'vue'
import type {SoundBoard} from '@/audio/sound_board'

export const SOUND_BOARD: InjectionKey<SoundBoard> = Symbol('sound board')
