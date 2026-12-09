import {describe, it, expect} from 'vitest'
import {FrameStats, type FrameSample} from '@/game/frame_stats'

/** A counter under test and the samples it has handed over */
interface Counter {
  stats: FrameStats // the counter
  samples: FrameSample[] // every sample it handed over, oldest first
}

/**
 * A fresh counter and the samples it hands over.
 */
function counter(): Counter {
  const stats = new FrameStats()
  const samples: FrameSample[] = []
  stats.onSample = (sample) => {
    samples.push(sample)
  }
  return {
    stats: stats,
    samples: samples,
  }
}

describe('FrameStats', () => {
  describe('recordFrame', () => {
    it('should hand over a sample once a second has passed, with the frame rate and the time between frames', () => {
      const tested = counter()

      for (let time = 0; time < 1000; time += 20) {
        tested.stats.recordFrame(time)
      }
      expect(tested.samples).toEqual([])
      tested.stats.recordFrame(1000)

      expect(tested.samples).toHaveLength(1)
      expect(tested.samples[0]?.framesPerSecond).toBeCloseTo(50)
      expect(tested.samples[0]?.interval).toBeCloseTo(20)
      expect(tested.samples[0]?.step).toBeNull()
    })

    it('should start a new sample after each one', () => {
      const tested = counter()

      for (let time = 0; time <= 2000; time += 10) {
        tested.stats.recordFrame(time)
      }

      expect(tested.samples).toHaveLength(2)
      expect(tested.samples[1]?.framesPerSecond).toBeCloseTo(100)
    })

    it('should throw a sample away after a gap of more than a second, as in a hidden tab', () => {
      const tested = counter()

      tested.stats.recordFrame(0)
      tested.stats.recordFrame(500)
      tested.stats.recordFrame(5000)
      tested.stats.recordFrame(5500)
      expect(tested.samples).toEqual([])
      tested.stats.recordFrame(6000)

      expect(tested.samples).toHaveLength(1)
      expect(tested.samples[0]?.framesPerSecond).toBeCloseTo(2)
    })
  })

  describe('recordStep', () => {
    it('should average the steps of the mission over the sample, and forget them for the next', () => {
      const tested = counter()

      tested.stats.recordFrame(0)
      tested.stats.recordStep(1)
      tested.stats.recordStep(3)
      tested.stats.recordFrame(1000)
      tested.stats.recordFrame(2000)

      expect(tested.samples[0]?.step).toBeCloseTo(2)
      expect(tested.samples[1]?.step).toBeNull()
    })
  })
})
