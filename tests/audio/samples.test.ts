import {describe, it, expect} from 'vitest'
import {bubbles, crackle, knocks, type RandomSource} from '@/audio/samples'
import {Random} from '@/game/random'

const SAMPLE_RATE = 48000 // samples per second, as a browser's audio runs

/**
 * Random numbers that come out the same on every run.
 */
function seeded(): RandomSource {
  const random = new Random(1)
  return () => random.next()
}

/**
 * The part of a stretch's samples louder than a level, either way.
 * @param samples The stretch.
 * @param level The level, 0 to 1.
 */
function shareAbove(samples: Float32Array, level: number): number {
  return samples.filter((sample) => Math.abs(sample) > level).length / samples.length
}

/**
 * The loudest sample in a part of a stretch, either way.
 * @param samples The stretch.
 * @param from The first sample.
 * @param to The sample after the last.
 */
function peak(samples: Float32Array, from: number, to: number): number {
  return samples.subarray(from, to).reduce((loudest, sample) => Math.max(loudest, Math.abs(sample)), 0)
}

describe('samples', () => {
  describe('crackle', () => {
    it('should be a thin fizz under sparse loud pops, within -1 and 1', () => {
      const samples = crackle(SAMPLE_RATE * 3, SAMPLE_RATE, seeded())

      expect(peak(samples, 0, samples.length)).toBeLessThanOrEqual(1)
      expect(shareAbove(samples, 0.3)).toBeGreaterThan(0.005)
      expect(shareAbove(samples, 0.3)).toBeLessThan(0.1)
      expect(shareAbove(samples, 0.05)).toBeLessThan(0.5)
    })
  })

  describe('bubbles', () => {
    it('should be bubbles with quiet between them, within -1 and 1', () => {
      const samples = bubbles(SAMPLE_RATE * 3, SAMPLE_RATE, seeded())

      expect(peak(samples, 0, samples.length)).toBeGreaterThan(0.2)
      expect(peak(samples, 0, samples.length)).toBeLessThanOrEqual(1)
      expect(1 - shareAbove(samples, 0.01)).toBeGreaterThan(0.3)
    })
  })

  describe('knocks', () => {
    it('should knock at the start of each stroke and fall quiet before the next', () => {
      const strokes = 4
      const samples = knocks(SAMPLE_RATE, SAMPLE_RATE, strokes, seeded())
      const strokeLength = SAMPLE_RATE / strokes

      for (let stroke = 0; stroke < strokes; stroke++) {
        const start = stroke * strokeLength
        expect(peak(samples, start, start + SAMPLE_RATE * 0.02)).toBeGreaterThan(0.3)
        expect(peak(samples, start + SAMPLE_RATE * 0.2, start + strokeLength)).toBeLessThan(0.05)
      }
    })
  })
})
