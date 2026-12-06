/**
 * The game's sounds, synthesised with the Web Audio API so the prototype needs no audio files.
 */
import {bubbles, crackle, knocks} from '@/audio/samples'
import {SoundLoop, type LoopParts} from '@/audio/sound_loop'
import type {ToolId} from '@/game/catalog'
import type {HeldAction, MissionEvent} from '@/game/mission'

/** A control's feel under the hand: a lever's notch or a named setting, the power valve's ratchet, a wire going in or refused */
export type ControlFeel = 'notch' | 'stop' | 'ratchet' | 'seated' | 'refused'

/** A held job with a sound of its own for as long as it gets done */
type WorkSound = 'weld' | 'extinguish' | 'extract' | 'oxygen' | 'hydraulics'

/** A ready-made stretch of sound, made the first time it is needed */
type SampleKind = 'crackle' | 'bubbles' | 'knocks'

/** Wires a loop's sources into the volume control it is given, and says how the loop moves */
type LoopBuilder = (context: AudioContext, volume: GainNode) => Omit<LoopParts, 'volume'>

/** The shape a tone's frequency or loudness follows */
interface Envelope {
  attack: number // seconds to rise to full
  decay: number // seconds to fade from full to silence
}

/** The held jobs with a sound of their own; burning methane ice and pumping water sound once per unit and per stroke */
const WORK_SOUNDS: readonly WorkSound[] = [
  'weld',
  'extinguish',
  'extract',
  'oxygen',
  'hydraulics',
]

/** How long each ready-made stretch lasts before it loops, in seconds */
const SAMPLE_SECONDS: Record<SampleKind, number> = {
  crackle: 3,
  bubbles: 3,
  knocks: 1,
}

/** The pump strokes in one stretch of the hydraulic pump's knocking, so its strokes come this often a second */
const PUMP_STROKES = 4

/** A steel plate's overtones, as multiples of its lowest pitch: crowded and out of tune, which is what makes metal clang */
const STEEL_PLATE: readonly number[] = [
  1,
  1.59,
  2.14,
  2.3,
  2.65,
  2.92,
  3.16,
  3.5,
]

/** A hollow steel cylinder's overtones: wide apart, so it rings almost like a bell */
const STEEL_CYLINDER: readonly number[] = [
  1,
  2.76,
  5.4,
  8.93,
]

/** A glass pane's overtones */
const GLASS_PANE: readonly number[] = [
  1,
  2.32,
  4.25,
  6.63,
]

/** The least time between two of the same feel, in seconds, so a fast drag doesn't turn clicks into a buzz */
const TOUCH_GAPS: Record<ControlFeel, number> = {
  notch: 0.03,
  stop: 0.08,
  ratchet: 0.025,
  seated: 0,
  refused: 0.1,
}

const VENT_FADE_SECONDS = 0.15 // how quickly the vent's hiss dies away once the valve stops letting steam out
const VENT_VOLUME_PER_RADIAN = 0.35 // how much each radian of venting feeds the hiss; a brisk turn holds it near full
const VENT_MAX_VOLUME = 0.5 // the hiss at its loudest
const VENT_RISE_SECONDS = 0.005 // how long the hiss takes to rise to what a turn feeds it, so the rise never clicks

/**
 * Whether a held job has a sound of its own.
 * @param kind The job.
 */
function isWorkSound(kind: HeldAction['kind']): kind is WorkSound {
  return WORK_SOUNDS.some((sound) => sound === kind)
}

/**
 * Makes a ready-made stretch of sound.
 * @param kind Which stretch.
 * @param length How many samples.
 * @param sampleRate Samples per second.
 */
function makeSample(kind: SampleKind, length: number, sampleRate: number): Float32Array {
  switch (kind) {
    case 'crackle':
      return crackle(length, sampleRate)
    case 'bubbles':
      return bubbles(length, sampleRate)
    case 'knocks':
      return knocks(length, sampleRate, PUMP_STROKES)
  }
}

/**
 * A filter.
 * @param context The audio context.
 * @param type The kind of filter.
 * @param frequency Its corner or centre, in hertz.
 * @param q How sharp it is.
 */
function filterNode(context: BaseAudioContext, type: BiquadFilterType, frequency: number, q = 1): BiquadFilterNode {
  const filter = context.createBiquadFilter()
  filter.type = type
  filter.frequency.value = frequency
  filter.Q.value = q
  return filter
}

/**
 * A fixed volume control.
 * @param context The audio context.
 * @param value Its gain.
 */
function gainNode(context: BaseAudioContext, value: number): GainNode {
  const gain = context.createGain()
  gain.gain.value = value
  return gain
}

/**
 * A tone that plays until stopped.
 * @param context The audio context.
 * @param type Its waveform.
 * @param frequency Its pitch, in hertz.
 */
function oscillatorNode(context: BaseAudioContext, type: OscillatorType, frequency: number): OscillatorNode {
  const oscillator = context.createOscillator()
  oscillator.type = type
  oscillator.frequency.value = frequency
  return oscillator
}

/**
 * A stretch of sound played over and over until stopped.
 * @param context The audio context.
 * @param buffer The stretch.
 */
function loopedNode(context: BaseAudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  return source
}

/**
 * Sways a setting up and down around where it is, as a flutter, a tremble or a mains hum does.
 * @param context The audio context.
 * @param param The setting.
 * @param rate Sways per second.
 * @param depth How far it sways either way, in the setting's own units.
 * @param type The sway's shape.
 */
function wobble(context: BaseAudioContext, param: AudioParam, rate: number, depth: number, type: OscillatorType = 'sine'): OscillatorNode {
  const oscillator = oscillatorNode(context, type, rate)
  oscillator.connect(gainNode(context, depth)).connect(param)
  return oscillator
}

/**
 * Plays a sound for each mission event, the hull's creak near the depth limit, the alarm bell, the held job getting
 * done and the feel of the controls under the hand. Nothing plays until `unlock` runs from a user gesture, as
 * browsers require.
 */
export class SoundBoard {
  private silenced = false // true silences everything
  private context: AudioContext | null = null // created on the first user gesture
  private master: GainNode | null = null // every sound goes through it
  private noise: AudioBuffer | null = null // a second of white noise, reused by every noisy sound
  private readonly samples = new Map<SampleKind, AudioBuffer>() // the ready-made stretches made so far
  private nextCreakAt = 0 // context time before which the hull won't creak again
  private workLoop: SoundLoop | null = null // the sound of the held job getting done, if any
  private workSound: WorkSound | null = null // which job workLoop is the sound of
  private ventLoop: SoundLoop | null = null // the vent valve's hiss, while it lasts
  private ventVolume = 0 // the loudness the hiss rose to at ventAt, from which it dies away
  private ventAt = 0 // context time the hiss reached ventVolume
  private readonly lastTouches: Partial<Record<ControlFeel, number>> = {} // context time each feel last played

  /** Whether everything is silenced */
  get muted(): boolean {
    return this.silenced
  }

  /**
   * Silences everything, cutting short the loops that are playing, or lets sound play again.
   * @param muted True to silence.
   */
  set muted(muted: boolean) {
    this.silenced = muted
    if (muted) {
      this.stopLoops(0.05)
    }
  }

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
    this.samples.clear()
    this.workLoop = null
    this.workSound = null
    this.ventLoop = null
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
        this.hiss(0.9, 400, 0.15)
        return
      case 'vented':
        this.vent(event.turn, event.pressure)
        return
      case 'arrived':
        this.hatch()
        return
      case 'taken':
        this.cabinetOpen()
        this.clink(event.tool, 0.2)
        return
      case 'returned':
        this.clink(event.tool, 0)
        this.cabinetShut(0.22)
        return
      case 'restored':
        this.breakerClose()
        return
      case 'ended':
        this.ending(event.outcome.kind === 'docked')
    }
  }

  /**
   * Keeps the sound of the held job going while it gets done, and stops it once it doesn't; call on every frame.
   * @param kind The job getting done, or null for none.
   * @param level How full the job's gauge is, 0 to 1; the hydraulic pump strains harder as its pressure climbs.
   */
  work(kind: HeldAction['kind'] | null, level = 0): void {
    const sound = kind !== null && isWorkSound(kind) && this.output() !== null ? kind : null
    if (sound !== this.workSound) {
      this.workLoop?.stop()
      this.workLoop = sound === null ? null : this.startWorkLoop(sound)
      this.workSound = this.workLoop === null ? null : sound
    }
    this.workLoop?.steer(level)
  }

  /**
   * Plays a control's feel under the hand.
   * @param feel What the control did.
   */
  touch(feel: ControlFeel): void {
    const context = this.context
    if (context === null || this.output() === null) {
      return
    }
    const now = context.currentTime
    if (now - (this.lastTouches[feel] ?? -Infinity) < TOUCH_GAPS[feel]) {
      return
    }
    this.lastTouches[feel] = now
    switch (feel) {
      case 'notch':
        this.crack(2600, 0.3, 0.012, 0, 2.5)
        this.tone(950, 'sine', 0.05, {
          attack: 0.001,
          decay: 0.025,
        })
        return
      case 'stop':
        this.crack(1500, 0.23, 0.035, 0, 1.2)
        this.tone(170, 'sine', 0.15, {
          attack: 0.002,
          decay: 0.07,
        })
        this.crack(3300, 0.09, 0.01, 0.004, 2)
        return
      case 'ratchet':
        this.crack(3600 * (0.95 + 0.1 * Math.random()), 0.25, 0.008, 0, 4)
        this.crack(1700, 0.12, 0.015, 0.003, 2)
        return
      case 'seated':
        this.crack(3900, 0.3, 0.01, 0, 3)
        this.crack(1900, 0.28, 0.028, 0.016, 2)
        this.tone(2700, 'sine', 0.04, {
          attack: 0.001,
          decay: 0.04,
        }, 0.016)
        return
      case 'refused':
        this.buzz(95, 0.07, 0.2)
        this.crack(5200, 0.12, 0.008)
        this.crack(4300, 0.1, 0.01, 0.05)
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
    return this.silenced ? null : this.master
  }

  /**
   * A ready-made stretch of sound, made the first time it is asked for; null before the context exists.
   * @param kind Which stretch.
   */
  private sample(kind: SampleKind): AudioBuffer | null {
    const context = this.context
    if (context === null) {
      return null
    }
    const made = this.samples.get(kind)
    if (made !== undefined) {
      return made
    }
    const length = Math.round(context.sampleRate * SAMPLE_SECONDS[kind])
    const buffer = context.createBuffer(1, length, context.sampleRate)
    buffer.getChannelData(0).set(makeSample(kind, length, context.sampleRate))
    this.samples.set(kind, buffer)
    return buffer
  }

  /**
   * Stops every loop that is playing.
   * @param seconds How long their fade out takes.
   */
  private stopLoops(seconds: number): void {
    this.workLoop?.stop(seconds)
    this.workLoop = null
    this.workSound = null
    this.ventLoop?.stop(seconds)
    this.ventLoop = null
  }

  /**
   * Builds a loop on a volume control of its own and starts it; null while muted or before the context exists.
   * @param build Wires the loop's sources into its volume control.
   * @param volume The loudness to fade in to, 0 to 1.
   * @param fadeIn About how long the fade in takes, in seconds.
   */
  private startLoop(build: LoopBuilder, volume: number, fadeIn: number): SoundLoop | null {
    const context = this.context
    const output = this.output()
    if (context === null || output === null) {
      return null
    }
    const gain = context.createGain()
    const loop = new SoundLoop(context, {
      ...build(context, gain),
      volume: gain,
    }, output)
    loop.start(volume, fadeIn)
    return loop
  }

  /**
   * Starts the sound of a held job.
   * @param sound The job.
   */
  private startWorkLoop(sound: WorkSound): SoundLoop | null {
    switch (sound) {
      case 'weld':
        return this.weldLoop()
      case 'extinguish':
        return this.sprayLoop()
      case 'extract':
        return this.armLoop()
      case 'oxygen':
        return this.oxygenLoop()
      case 'hydraulics':
        return this.hydraulicPumpLoop()
    }
  }

  /**
   * An arc welder at work: the arc striking, then its crackle and spatter over the buzz of the mains through it.
   */
  private weldLoop(): SoundLoop | null {
    const pops = this.sample('crackle')
    const noise = this.noise
    if (pops === null || noise === null) {
      return null
    }
    const loop = this.startLoop((context, volume) => {
      const crackling = loopedNode(context, pops)
      crackling.connect(filterNode(context, 'highpass', 700, 0.7)).connect(gainNode(context, 0.9)).connect(volume)
      const arc = loopedNode(context, noise)
      const arcBuzz = gainNode(context, 0.5)
      arc.connect(filterNode(context, 'bandpass', 1800, 1.2)).connect(arcBuzz).connect(gainNode(context, 0.35)).connect(volume)
      const hum = oscillatorNode(context, 'square', 100)
      hum.connect(filterNode(context, 'lowpass', 350)).connect(gainNode(context, 0.06)).connect(volume)
      return {
        sources: [
          crackling,
          arc,
          hum,
          wobble(context, arcBuzz.gain, 100, 0.45),
        ],
        release: 0.12,
      }
    }, 0.6, 0.03)
    this.crack(4500, 0.35, 0.03)
    return loop
  }

  /**
   * An extinguisher spraying: the valve and the first rush, then a steady roar of gas that sputters as it goes.
   */
  private sprayLoop(): SoundLoop | null {
    const noise = this.noise
    if (noise === null) {
      return null
    }
    const loop = this.startLoop((context, volume) => {
      const spray = loopedNode(context, noise)
      const flutter = gainNode(context, 1)
      spray.connect(filterNode(context, 'bandpass', 1100, 0.35)).connect(gainNode(context, 0.9)).connect(flutter)
      spray.connect(filterNode(context, 'highpass', 4500, 0.7)).connect(gainNode(context, 0.3)).connect(flutter)
      spray.connect(filterNode(context, 'lowpass', 220)).connect(gainNode(context, 0.7)).connect(volume)
      flutter.connect(volume)
      return {
        sources: [
          spray,
          wobble(context, flutter.gain, 13, 0.1),
          wobble(context, flutter.gain, 0.6, 0.12),
        ],
        release: 0.18,
      }
    }, 0.34, 0.05)
    this.crack(2000, 0.3, 0.025)
    this.hiss(0.35, 2500, 0.45, 'lowpass')
    return loop
  }

  /**
   * The mining arm cutting: its motor spinning up into a whine that labours under the load, over the grinding of the
   * cutter in rock, and spinning down when it stops.
   */
  private armLoop(): SoundLoop | null {
    const noise = this.noise
    if (noise === null) {
      return null
    }
    return this.startLoop((context, volume) => {
      // Spinning up glides toward full speed rather than ramping to it by a set time: a ramp still under way would
      // override the spin-down of a quick tap, while a glide hands over to it at once
      const now = context.currentTime
      const motor = oscillatorNode(context, 'sawtooth', 45)
      motor.frequency.setValueAtTime(45, now)
      motor.frequency.setTargetAtTime(150, now, 0.15)
      motor.connect(filterNode(context, 'bandpass', 900, 0.9)).connect(gainNode(context, 0.5)).connect(volume)
      const whine = oscillatorNode(context, 'square', 90)
      whine.frequency.setValueAtTime(90, now)
      whine.frequency.setTargetAtTime(300, now, 0.15)
      whine.connect(filterNode(context, 'lowpass', 1200)).connect(gainNode(context, 0.1)).connect(volume)
      const grind = loopedNode(context, noise)
      const grit = gainNode(context, 0.5)
      grind.connect(filterNode(context, 'bandpass', 650, 1.8)).connect(grit).connect(gainNode(context, 0.8)).connect(volume)
      return {
        sources: [
          motor,
          whine,
          grind,
          wobble(context, motor.frequency, 3.1, 5),
          wobble(context, whine.frequency, 3.1, 10),
          wobble(context, grit.gain, 19, 0.4, 'square'),
          wobble(context, grit.gain, 7.3, 0.2),
        ],
        release: 0.45,
        windDown: (at, seconds) => {
          motor.frequency.setTargetAtTime(40, at, seconds / 3)
          whine.frequency.setTargetAtTime(80, at, seconds / 3)
        },
      }
    }, 0.5, 0.08)
  }

  /**
   * The oxygen generator running: the hum of its cell, gas bubbling up through the water, and a faint hiss of gas.
   */
  private oxygenLoop(): SoundLoop | null {
    const rising = this.sample('bubbles')
    const noise = this.noise
    if (rising === null || noise === null) {
      return null
    }
    return this.startLoop((context, volume) => {
      const hum = gainNode(context, 0.6)
      hum.connect(volume)
      const harmonics = [
        1,
        2,
        3,
      ].map((harmonic) => {
        const oscillator = oscillatorNode(context, 'sine', 100 * harmonic)
        oscillator.connect(gainNode(context, 0.5 / harmonic ** 1.2)).connect(hum)
        return oscillator
      })
      const bubbling = loopedNode(context, rising)
      bubbling.connect(filterNode(context, 'lowpass', 2800)).connect(gainNode(context, 0.9)).connect(volume)
      const gas = loopedNode(context, noise)
      gas.connect(filterNode(context, 'highpass', 3500, 0.7)).connect(gainNode(context, 0.06)).connect(volume)
      return {
        sources: [
          ...harmonics,
          bubbling,
          gas,
        ],
        release: 0.25,
      }
    }, 0.3, 0.15)
  }

  /**
   * The hydraulic pump running: its motor's drone, the knock of each piston stroke, and a whine that climbs and
   * strains harder as the pressure builds.
   */
  private hydraulicPumpLoop(): SoundLoop | null {
    const strokes = this.sample('knocks')
    if (strokes === null) {
      return null
    }
    return this.startLoop((context, volume) => {
      const motor = oscillatorNode(context, 'sawtooth', 48)
      motor.connect(filterNode(context, 'lowpass', 380)).connect(gainNode(context, 0.45)).connect(volume)
      const whine = oscillatorNode(context, 'triangle', 360)
      const whineFilter = filterNode(context, 'bandpass', 360, 6)
      whine.connect(whineFilter).connect(gainNode(context, 0.25)).connect(volume)
      const knocking = loopedNode(context, strokes)
      const knockVolume = gainNode(context, 0.6)
      knocking.connect(filterNode(context, 'lowpass', 900)).connect(knockVolume).connect(volume)
      let steeredLevel = -1 // the level last steered to, so a level that barely moved sets nothing
      return {
        sources: [
          motor,
          whine,
          knocking,
        ],
        release: 0.35,
        steer: (level, at) => {
          if (Math.abs(level - steeredLevel) < 0.01) {
            return
          }
          steeredLevel = level
          const pitch = 360 + 300 * level
          whine.frequency.setTargetAtTime(pitch, at, 0.2)
          whineFilter.frequency.setTargetAtTime(pitch, at, 0.2)
          knockVolume.gain.setTargetAtTime(0.6 + 0.5 * level, at, 0.2)
        },
        windDown: (at, seconds) => {
          motor.frequency.setTargetAtTime(30, at, seconds / 2)
          whine.frequency.setTargetAtTime(220, at, seconds / 2)
        },
      }
    }, 0.28, 0.12)
  }

  /**
   * Lets steam out through the vent valve: a hiss that each turn feeds and that dies away within moments once the
   * valve stops, louder and sharper at higher pressure.
   * @param turn The part of the turn that let steam out, in radians.
   * @param pressure The steam pressure left, 0 to 100.
   */
  private vent(turn: number, pressure: number): void {
    const context = this.context
    if (context === null || this.output() === null) {
      return
    }
    if (this.ventLoop === null || this.ventLoop.over) {
      this.ventLoop = this.startLoop((loopContext, volume) => this.steamParts(loopContext, volume), 0, 0.01)
      this.ventVolume = 0
    }
    const loop = this.ventLoop
    if (loop === null) {
      return
    }
    // Each turn feeds the hiss, which dies away all the time, during its short rises too: steady turning then holds
    // it at a loudness that follows the turning's speed, however often the turns come. The loudness reckoned here is
    // the one the volume is at, so the volume carries on from it without a jump
    const now = context.currentTime
    const level = Math.min(1, pressure / 100)
    const faded = this.ventVolume * Math.exp(-Math.max(0, now - this.ventAt) / VENT_FADE_SECONDS)
    const fed = turn * VENT_VOLUME_PER_RADIAN * (0.35 + 0.65 * level)
    const next = Math.min(VENT_MAX_VOLUME, faded * Math.exp(-VENT_RISE_SECONDS / VENT_FADE_SECONDS) + fed)
    const gain = loop.volume.gain
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(faded, now)
    gain.linearRampToValueAtTime(next, now + VENT_RISE_SECONDS)
    gain.setTargetAtTime(0, now + VENT_RISE_SECONDS, VENT_FADE_SECONDS)
    this.ventVolume = next
    this.ventAt = now + VENT_RISE_SECONDS
    loop.steer(level)
    loop.keepUntil(now + VENT_RISE_SECONDS + VENT_FADE_SECONDS * 8)
  }

  /**
   * The vent's steam: a jet of hiss, a thin edge of air above it and the rumble of the pipe below, fluttering as it
   * escapes; the jet gets sharper as the level (the pressure) rises.
   * @param context The audio context.
   * @param volume The loop's volume control.
   */
  private steamParts(context: AudioContext, volume: GainNode): Omit<LoopParts, 'volume'> {
    const noise = this.noise
    if (noise === null) {
      return {
        sources: [],
        release: 0,
      }
    }
    const steam = loopedNode(context, noise)
    const flutter = gainNode(context, 1)
    const jet = filterNode(context, 'bandpass', 2400, 0.6)
    const edge = filterNode(context, 'highpass', 5000, 0.7)
    steam.connect(jet).connect(flutter)
    steam.connect(edge).connect(gainNode(context, 0.35)).connect(flutter)
    steam.connect(filterNode(context, 'lowpass', 260, 0.9)).connect(gainNode(context, 0.8)).connect(volume)
    flutter.connect(volume)
    return {
      sources: [
        steam,
        wobble(context, flutter.gain, 11, 0.12),
        wobble(context, flutter.gain, 2.3, 0.08),
      ],
      release: 0.08,
      steer: (level, at) => {
        jet.frequency.setTargetAtTime(1600 + 2600 * level, at, 0.05)
        edge.frequency.setTargetAtTime(4000 + 3000 * level, at, 0.05)
      },
    }
  }

  /**
   * A breaker closing: the clack of its spring, a spark at the contacts, then the panel's hum swelling back and
   * settling.
   */
  private breakerClose(): void {
    this.crack(3200, 0.25, 0.025, 0, 1.2)
    this.crack(1100, 0.22, 0.06, 0.003, 1)
    this.tone(105, 'sine', 0.28, {
      attack: 0.002,
      decay: 0.14,
    })
    this.crack(6500, 0.09, 0.012, 0.006, 2)
    for (const harmonic of [
      1,
      2,
      3,
    ]) {
      this.tone(100 * harmonic, 'sine', 0.13 / harmonic ** 1.2, {
        attack: 0.25,
        decay: 1.2,
      }, 0.06)
    }
  }

  /**
   * A heavy steel hatch swinging shut behind the player: the thump of the door in its frame, its clang, then the latch.
   */
  private hatch(): void {
    this.tone(62, 'sine', 0.25, {
      attack: 0.003,
      decay: 0.4,
    })
    this.crack(240, 0.25, 0.2, 0, 0.8)
    this.crack(1700, 0.09, 0.1, 0, 0.8)
    this.ring(146, STEEL_PLATE, 0.07, 0.6)
    this.crack(2300, 0.15, 0.03, 0.24)
    this.crack(850, 0.13, 0.06, 0.25)
    this.ring(1250, STEEL_PLATE.slice(0, 4), 0.018, 0.12, 0.24)
  }

  /**
   * A glass cabinet door opening: its latch, then the pane rattling in its frame.
   */
  private cabinetOpen(): void {
    this.crack(2300, 0.28, 0.02)
    this.ring(1850, GLASS_PANE, 0.05, 0.22, 0.012)
    this.ring(1850, GLASS_PANE, 0.035, 0.18, 0.05)
  }

  /**
   * A glass cabinet door swinging shut: a soft thump, the latch, the pane rattling.
   * @param delay Seconds before it shuts.
   */
  private cabinetShut(delay: number): void {
    this.tone(130, 'sine', 0.22, {
      attack: 0.002,
      decay: 0.1,
    }, delay)
    this.crack(2700, 0.32, 0.02, delay)
    this.ring(1850, GLASS_PANE, 0.05, 0.2, delay + 0.008)
    this.ring(1850, GLASS_PANE, 0.03, 0.16, delay + 0.04)
  }

  /**
   * A tool knocking against its compartment as it comes out or goes in; each tool rings its own way.
   * @param tool The tool.
   * @param delay Seconds before the knock.
   */
  private clink(tool: ToolId, delay: number): void {
    switch (tool) {
      case 'welder': // a heavy steel box
        this.ring(330, STEEL_PLATE, 0.1, 0.3, delay)
        this.tone(90, 'sine', 0.2, {
          attack: 0.002,
          decay: 0.12,
        }, delay)
        this.crack(1400, 0.2, 0.04, delay)
        return
      case 'extinguisher': // a hollow steel cylinder
        this.ring(610, STEEL_CYLINDER, 0.12, 0.7, delay)
        this.crack(2400, 0.15, 0.02, delay)
        return
      case 'pump': // a hand pump of cast iron and rubber hose
        this.tone(150, 'sine', 0.25, {
          attack: 0.002,
          decay: 0.1,
        }, delay)
        this.crack(800, 0.25, 0.06, delay, 1)
        this.ring(980, STEEL_PLATE.slice(0, 4), 0.05, 0.15, delay)
    }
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
   * A short burst of noise in a narrow band, dying at once: the crack of a click, a latch or a spark. Its loudness
   * makes up for the band's width, so a narrow band sounds as loud as a wide one.
   * @param frequency The band's centre, in hertz.
   * @param volume Loudness, 0 to 1.
   * @param decay Seconds to die away.
   * @param delay Seconds before it starts.
   * @param q How narrow the band is.
   */
  private crack(frequency: number, volume: number, decay: number, delay = 0, q = 1.5): void {
    const context = this.context
    const output = this.output()
    if (context === null || output === null || this.noise === null) {
      return
    }
    const start = context.currentTime + delay
    const source = context.createBufferSource()
    const gain = context.createGain()
    const bandWidth = Math.min(1, frequency / q / (context.sampleRate / 2))
    source.buffer = this.noise
    gain.gain.setValueAtTime(volume * Math.min(8, 1 / Math.sqrt(bandWidth)), start)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + decay)
    source.connect(filterNode(context, 'bandpass', frequency, q)).connect(gain).connect(output)
    source.start(start, Math.random() * 0.9)
    source.stop(start + decay + 0.02)
  }

  /**
   * Struck metal or glass: its overtones, each softer and quicker to die than the one below.
   * @param fundamental The lowest pitch, in hertz.
   * @param ratios Every overtone's pitch, as a multiple of the lowest.
   * @param volume The lowest overtone's loudness, 0 to 1.
   * @param decay Seconds for the lowest overtone to die away.
   * @param delay Seconds before it is struck.
   */
  private ring(fundamental: number, ratios: readonly number[], volume: number, decay: number, delay = 0): void {
    for (const ratio of ratios) {
      this.tone(fundamental * ratio, 'sine', volume * ratio ** -0.8, {
        attack: 0.001,
        decay: decay / Math.sqrt(ratio),
      }, delay)
    }
  }

  /**
   * A dull electric buzz, as a wire touching the wrong terminal makes.
   * @param frequency Its pitch, in hertz.
   * @param volume Loudness, 0 to 1.
   * @param seconds How long it lasts.
   * @param delay Seconds before it starts.
   */
  private buzz(frequency: number, volume: number, seconds: number, delay = 0): void {
    const context = this.context
    const output = this.output()
    if (context === null || output === null) {
      return
    }
    const start = context.currentTime + delay
    const oscillator = oscillatorNode(context, 'square', frequency)
    const gain = context.createGain()
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(volume, start + 0.005)
    gain.gain.setValueAtTime(volume, start + seconds * 0.6)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds)
    oscillator.connect(filterNode(context, 'lowpass', 700)).connect(gain).connect(output)
    oscillator.start(start)
    oscillator.stop(start + seconds + 0.02)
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
