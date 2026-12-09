/**
 * Dev server only: how the game screen's frame loop runs, for the performance readout.
 */

/** What the frame loop did over one sample, about a second of real time */
export interface FrameSample {
  framesPerSecond: number // how often the frame loop ran
  interval: number // average time between one frame and the next, in milliseconds
  step: number | null // average time each step of the mission took, in milliseconds, or null when none ran
}

/** Running totals of one timing over a sample */
interface TimingTotals {
  count: number // how many times were taken
  sum: number // all of them added up, in milliseconds
}

/**
 * Measures the frame loop over samples of about a second of real time, and hands each finished sample to `onSample`.
 * The game screen reports each frame and each step of the mission; a gap between frames longer than a second (a hidden
 * tab, the computer asleep) throws the sample away and starts a new one.
 */
export class FrameStats {
  static readonly SAMPLE_MS = 1000 // how long a sample lasts at least
  static readonly STALE_GAP_MS = 1000 // a longer gap between frames throws the sample away

  onSample: ((sample: FrameSample) => void) | null = null // called with each finished sample

  private sampleStart: number | null = null // when the sample began, in milliseconds on the frame clock, or null before the first frame
  private previousFrame: number | null = null // when the previous frame ran, in milliseconds on the frame clock, or null before the first frame
  private readonly intervals = emptyTotals() // time between frames in this sample
  private readonly steps = emptyTotals() // time each step of the mission took in this sample

  /**
   * Counts a frame of the loop, at its start. Once the sample has lasted long enough it is handed over and a new one
   * begins.
   * @param time The frame's time, in milliseconds on the frame clock.
   */
  recordFrame(time: number): void {
    const previousFrame = this.previousFrame
    const sampleStart = this.sampleStart
    this.previousFrame = time
    if (previousFrame === null || sampleStart === null || time - previousFrame > FrameStats.STALE_GAP_MS) {
      this.restart(time)
      return
    }
    addTime(this.intervals, time - previousFrame)
    if (time - sampleStart >= FrameStats.SAMPLE_MS) {
      this.onSample?.({
        framesPerSecond: this.intervals.count * 1000 / (time - sampleStart),
        interval: average(this.intervals) ?? 0,
        step: average(this.steps),
      })
      this.restart(time)
    }
  }

  /**
   * Counts a step of the mission.
   * @param milliseconds How long it took.
   */
  recordStep(milliseconds: number): void {
    addTime(this.steps, milliseconds)
  }

  /**
   * Forgets the sample so far and starts a new one.
   * @param time When the new sample begins, in milliseconds on the frame clock.
   */
  private restart(time: number): void {
    this.sampleStart = time
    clearTotals(this.intervals)
    clearTotals(this.steps)
  }
}

/**
 * Totals with no time taken yet.
 */
function emptyTotals(): TimingTotals {
  return {
    count: 0,
    sum: 0,
  }
}

/**
 * Empties totals in place.
 * @param totals The totals.
 */
function clearTotals(totals: TimingTotals): void {
  totals.count = 0
  totals.sum = 0
}

/**
 * Adds a time taken to totals.
 * @param totals The totals.
 * @param milliseconds The time taken.
 */
function addTime(totals: TimingTotals, milliseconds: number): void {
  totals.count += 1
  totals.sum += milliseconds
}

/**
 * The average of totals, in milliseconds, or null when no time was taken.
 * @param totals The totals.
 */
function average(totals: TimingTotals): number | null {
  return totals.count === 0 ? null : totals.sum / totals.count
}
