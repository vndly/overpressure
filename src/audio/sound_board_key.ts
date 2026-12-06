/**
 * The key the game screen hands its sound board down with, so a control can play its own feel under the hand.
 */
import type {InjectionKey} from 'vue'
import type {SoundBoard} from '@/audio/sound_board'

export const SOUND_BOARD: InjectionKey<SoundBoard> = Symbol('sound board')
