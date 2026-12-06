/**
 * A sound that plays on until it is stopped, such as a motor, a hum or a hiss.
 */

/** What a loop is made of, built by the sound board */
export interface LoopParts {
  volume: GainNode // the loop's own loudness, which every source goes through; it starts silent
  sources: AudioScheduledSourceNode[] // everything making the sound, started and stopped together
  release: number // seconds it takes to fade out when it stops
  steer?: (level: number, at: number) => void // moves the sound's pitch or colour with a level from 0 to 1
  windDown?: (at: number, seconds: number) => void // what the sound does as it stops, such as a motor slowing
}

/**
 * A looping sound: it fades in when it starts, follows a level while it plays, and fades out when it stops.
 */
export class SoundLoop {
  private readonly context: BaseAudioContext // the audio context its nodes belong to
  private readonly parts: LoopParts // its nodes and how they move
  private readonly fader: GainNode // between the loop's volume and the speakers, touched only to fade it out on stop
  private target = 0 // the loudness it is heading for
  private endsAt = Infinity // context time its sources stop
  private stopping = false // true once it has been told to stop

  /**
   * Wires the loop's parts to where its sound goes; nothing sounds until `start`.
   * @param context The audio context its nodes belong to.
   * @param parts Its nodes and how they move.
   * @param output Where its sound goes.
   */
  constructor(context: BaseAudioContext, parts: LoopParts, output: AudioNode) {
    this.context = context
    this.parts = parts
    this.fader = context.createGain()
    parts.volume.connect(this.fader).connect(output)
  }

  /** The gain node every source of the loop goes through */
  get volume(): GainNode {
    return this.parts.volume
  }

  /**
   * Whether it is fading out, or its sources have stopped for good or are about to. The audio runs a little ahead of
   * the time this side sees, so a loop counts as over a quarter of a second early: moving the stop of a source that has
   * already stopped does nothing, and a loop reused then would stay silent.
   */
  get over(): boolean {
    return this.stopping || this.context.currentTime >= this.endsAt - 0.25
  }

  /**
   * Starts every source and fades the loop in.
   * @param volume The loudness to reach, 0 to 1.
   * @param seconds About how long the fade in takes.
   */
  start(volume: number, seconds: number): void {
    const now = this.context.currentTime
    const gain = this.parts.volume.gain
    gain.setValueAtTime(0, now)
    gain.setTargetAtTime(volume, now, seconds / 3)
    this.target = volume
    for (const source of this.parts.sources) {
      source.start(now)
    }
  }

  /**
   * Moves the loudness smoothly; a change too small to hear is skipped, so calling it every frame stays cheap.
   * @param volume The loudness to reach, 0 to 1.
   * @param seconds About how long the move takes.
   */
  fadeTo(volume: number, seconds: number): void {
    if (this.stopping || Math.abs(volume - this.target) < 0.005) {
      return
    }
    this.target = volume
    this.parts.volume.gain.setTargetAtTime(volume, this.context.currentTime, seconds / 3)
  }

  /**
   * Moves the sound's pitch or colour.
   * @param level From 0 to 1.
   */
  steer(level: number): void {
    if (!this.stopping) {
      this.parts.steer?.(level, this.context.currentTime)
    }
  }

  /**
   * Lets the sources run until a time and stops them then; a later call moves the time.
   * @param time Context time to stop at.
   */
  keepUntil(time: number): void {
    this.endsAt = time
    for (const source of this.parts.sources) {
      source.stop(time)
    }
  }

  /**
   * Fades the loop out, lets it wind down, and stops its sources; does nothing once it is stopping.
   * @param seconds How long the fade out takes; the loop's own release by default.
   */
  stop(seconds = this.parts.release): void {
    if (this.stopping) {
      return
    }
    this.stopping = true
    const now = this.context.currentTime
    this.fader.gain.setValueAtTime(1, now)
    this.fader.gain.setTargetAtTime(0, now, seconds / 5)
    this.parts.windDown?.(now, seconds)
    this.keepUntil(now + seconds)
  }
}
