/**
 * The game's sounds, synthesised with the Web Audio API so the prototype needs no audio files.
 */
import type {MissionEvent} from '@/game/mission'

/** The shape a tone's frequency or loudness follows */
interface Envelope {
  attack: number // seconds to rise to full
  decay: number // seconds to fade from full to silence
}

/**
 * Plays a sound for each mission event, the hull's creak near the depth limit and the alarm bell.
 * Nothing plays until `unlock` runs from a user gesture, as browsers require.
 */
export class SoundBoard {
  muted = false // true silences everything
  private context: AudioContext | null = null // created on the first user gesture
  private master: GainNode | null = null // every sound goes through it
  private noise: AudioBuffer | null = null // a second of white noise, reused by every noisy sound
  private nextCreakAt = 0 // context time before which the hull won't creak again

  /**
   * Creates the audio context, or resumes it if the browser started it suspended; call from every click, tap or key press.
   * A phone doesn't count the start of a touch as a gesture, so a context made then stays suspended until a later one.
   */
  unlock(): void {
    if (this.context !== null) {
      if (this.context.state === 'suspended') {
        void this.context.resume()
      }
      return
    }
    if (typeof AudioContext === 'undefined') {
      return
    }
    this.context = new AudioContext()
    this.master = this.context.createGain()
    this.master.gain.value = 0.5
    this.master.connect(this.context.destination)
    const length = this.context.sampleRate
    this.noise = this.context.createBuffer(1, length, this.context.sampleRate)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < length; i++) {
      samples[i] = Math.random() * 2 - 1
    }
  }

  /**
   * Shuts the audio context down.
   */
  close(): void {
    void this.context?.close()
    this.context = null
    this.master = null
  }

  /**
   * Plays the sound of a mission event.
   * @param event What happened.
   */
  play(event: MissionEvent): void {
    switch (event.kind) {
      case 'ping':
        this.tone(1320, 'sine', 0.5, {
          attack: 0.005,
          decay: 1.4,
        })
        this.tone(1320, 'sine', 0.12, {
          attack: 0.005,
          decay: 1,
        }, 0.45)
        return
      case 'collision':
        this.thud(Math.min(1, event.speed / 5))
        return
      case 'mine':
        this.boom()
        return
      case 'burst':
        this.hiss(1.6, 1800, 0.6)
        this.thud(0.6)
        return
      case 'breaker':
        this.hiss(0.05, 3000, 0.7)
        this.tone(90, 'square', 0.15, {
          attack: 0.001,
          decay: 0.08,
        })
        return
      case 'leak':
        this.hiss(0.9, 900, 0.35)
        return
      case 'fire':
        this.whoosh()
        return
      case 'sealed':
      case 'extinguished':
        this.tone(660, 'triangle', 0.2, {
          attack: 0.01,
          decay: 0.15,
        })
        this.tone(880, 'triangle', 0.2, {
          attack: 0.01,
          decay: 0.25,
        }, 0.12)
        return
      case 'extracted':
        this.tone(220, 'triangle', 0.35, {
          attack: 0.002,
          decay: 0.5,
        })
        this.tone(331, 'triangle', 0.2, {
          attack: 0.002,
          decay: 0.4,
        })
        return
      case 'burnt':
        this.tone(70, 'sine', 0.4, {
          attack: 0.05,
          decay: 0.6,
        })
        return
      case 'pumped':
        this.hiss(0.18, 400, 0.15)
        return
      case 'ended':
        this.ending(event.outcome.kind === 'docked')
    }
  }

  /**
   * Rings the alarm bell, for a new emergency.
   */
  alarm(): void {
    this.tone(988, 'square', 0.12, {
      attack: 0.005,
      decay: 0.18,
    })
    this.tone(784, 'square', 0.12, {
      attack: 0.005,
      decay: 0.25,
    }, 0.2)
  }

  /**
   * Lets the hull creak now and then while the boat is near or below its depth limit.
   * @param state How deep the boat is against its limit.
   */
  creak(state: 'safe' | 'near' | 'below'): void {
    const context = this.context
    if (context === null || state === 'safe' || context.currentTime < this.nextCreakAt) {
      return
    }
    this.nextCreakAt = context.currentTime + (state === 'below' ? 1.5 : 4) + Math.random() * 2
    const output = this.output()
    if (output === null) {
      return
    }
    const oscillator = context.createOscillator()
    const filter = context.createBiquadFilter()
    const gain = context.createGain()
    const now = context.currentTime
    oscillator.type = 'sawtooth'
    oscillator.frequency.setValueAtTime(55 + Math.random() * 30, now)
    oscillator.frequency.linearRampToValueAtTime(38 + Math.random() * 20, now + 0.9)
    filter.type = 'lowpass'
    filter.frequency.value = 260
    filter.Q.value = 8
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(state === 'below' ? 0.5 : 0.3, now + 0.25)
    gain.gain.linearRampToValueAtTime(0, now + 1)
    oscillator.connect(filter).connect(gain).connect(output)
    oscillator.start(now)
    oscillator.stop(now + 1.05)
  }

  /**
   * Where sounds go, or null while muted or before the context exists.
   */
  private output(): GainNode | null {
    return this.muted ? null : this.master
  }

  /**
   * Plays one tone.
   * @param frequency Pitch in hertz.
   * @param type Waveform.
   * @param volume Peak loudness, 0 to 1.
   * @param envelope Attack and decay times.
   * @param delay Seconds before it starts.
   */
  private tone(frequency: number, type: OscillatorType, volume: number, envelope: Envelope, delay = 0): void {
    const context = this.context
    const output = this.output()
    if (context === null || output === null) {
      return
    }
    const start = context.currentTime + delay
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = type
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(volume, start + envelope.attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + envelope.attack + envelope.decay)
    oscillator.connect(gain).connect(output)
    oscillator.start(start)
    oscillator.stop(start + envelope.attack + envelope.decay + 0.05)
  }

  /**
   * Plays filtered noise.
   * @param seconds How long it lasts.
   * @param frequency The filter's centre, in hertz.
   * @param volume Peak loudness, 0 to 1.
   * @param filterType The kind of filter shaping the noise.
   */
  private hiss(seconds: number, frequency: number, volume: number, filterType: BiquadFilterType = 'bandpass'): void {
    const context = this.context
    const output = this.output()
    if (context === null || output === null || this.noise === null) {
      return
    }
    const now = context.currentTime
    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    const gain = context.createGain()
    source.buffer = this.noise
    source.loop = true
    filter.type = filterType
    filter.frequency.value = frequency
    gain.gain.setValueAtTime(volume, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds)
    source.connect(filter).connect(gain).connect(output)
    source.start(now)
    source.stop(now + seconds + 0.05)
  }

  /**
   * A dull knock of the hull against rock.
   * @param strength 0 to 1.
   */
  private thud(strength: number): void {
    this.hiss(0.35, 180, 0.9 * strength, 'lowpass')
    this.tone(55, 'sine', 0.8 * strength, {
      attack: 0.005,
      decay: 0.5,
    })
  }

  /**
   * A mine going off against the hull.
   */
  private boom(): void {
    this.hiss(2.2, 320, 1, 'lowpass')
    this.tone(38, 'sine', 1, {
      attack: 0.01,
      decay: 1.8,
    })
  }

  /**
   * A fire catching.
   */
  private whoosh(): void {
    this.hiss(1.2, 600, 0.45, 'lowpass')
  }

  /**
   * A short tune for the end of a mission.
   * @param docked True for arriving, false for a lost boat.
   */
  private ending(docked: boolean): void {
    const notes = docked
      ? [
        523,
        659,
        784,
      ]
      : [
        220,
        185,
        147,
      ]
    notes.forEach((frequency, index) => this.tone(frequency, docked ? 'triangle' : 'sawtooth', 0.25, {
      attack: 0.01,
      decay: 0.6,
    }, index * 0.22))
  }
}
