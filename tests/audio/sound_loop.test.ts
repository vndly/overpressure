import {describe, it, expect, vi} from 'vitest'
import {SoundLoop} from '@/audio/sound_loop'

/**
 * An audio parameter that records every automation call.
 */
function fakeParam() {
  return {
    value: 1,
    setValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  }
}

/**
 * A volume control that can be wired up.
 */
function fakeGain() {
  return {
    gain: fakeParam(),
    connect: (destination: unknown) => destination,
  }
}

/**
 * A sound source that records when it was started and stopped.
 */
function fakeSource() {
  return {
    start: vi.fn(),
    stop: vi.fn(),
  }
}

/**
 * A loop on stand-in audio nodes, with everything it was built from.
 */
function testLoop() {
  const context = {
    currentTime: 2,
    createGain: () => fakeGain(),
  }
  const volume = fakeGain()
  const sources = [
    fakeSource(),
    fakeSource(),
  ]
  const steer = vi.fn()
  const windDown = vi.fn()
  const loop = new SoundLoop(context as unknown as BaseAudioContext, {
    volume: volume as unknown as GainNode,
    sources: sources as unknown as AudioScheduledSourceNode[],
    release: 0.3,
    steer: steer,
    windDown: windDown,
  }, fakeGain() as unknown as AudioNode)
  return {
    context: context,
    volume: volume,
    sources: sources,
    steer: steer,
    windDown: windDown,
    loop: loop,
  }
}

describe('SoundLoop', () => {
  describe('start', () => {
    it('should start every source and fade in from silence', () => {
      const {
        volume,
        sources,
        loop,
      } = testLoop()

      loop.start(0.4, 0.3)

      expect(volume.gain.setValueAtTime).toHaveBeenCalledWith(0, 2)
      expect(volume.gain.setTargetAtTime).toHaveBeenCalledWith(0.4, 2, expect.closeTo(0.1))
      for (const source of sources) {
        expect(source.start).toHaveBeenCalledWith(2)
      }
    })
  })

  describe('fadeTo', () => {
    it('should move the loudness, skipping a change too small to hear', () => {
      const {
        volume,
        loop,
      } = testLoop()
      loop.start(0.4, 0.3)
      volume.gain.setTargetAtTime.mockClear()

      loop.fadeTo(0.402, 0.3)
      expect(volume.gain.setTargetAtTime).not.toHaveBeenCalled()

      loop.fadeTo(0.2, 0.3)
      expect(volume.gain.setTargetAtTime).toHaveBeenCalledWith(0.2, 2, expect.closeTo(0.1))
    })
  })

  describe('stop', () => {
    it('should wind down and stop its sources after its release, once however often it is told to stop', () => {
      const {
        sources,
        windDown,
        loop,
      } = testLoop()
      loop.start(0.4, 0.3)

      loop.stop()
      loop.stop()

      expect(windDown).toHaveBeenCalledTimes(1)
      expect(windDown).toHaveBeenCalledWith(2, 0.3)
      for (const source of sources) {
        expect(source.stop).toHaveBeenCalledTimes(1)
        expect(source.stop).toHaveBeenCalledWith(expect.closeTo(2.3))
      }
    })

    it('should no longer steer or fade once stopping', () => {
      const {
        volume,
        steer,
        loop,
      } = testLoop()
      loop.start(0.4, 0.3)
      volume.gain.setTargetAtTime.mockClear()

      loop.stop()
      loop.steer(0.5)
      loop.fadeTo(0.1, 0.3)

      expect(steer).not.toHaveBeenCalled()
      expect(volume.gain.setTargetAtTime).not.toHaveBeenCalled()
    })
  })

  describe('over', () => {
    it('should be over once stopping, or once the time it was kept until has come', () => {
      const kept = testLoop()
      kept.loop.start(0.4, 0.3)
      expect(kept.loop.over).toBe(false)

      kept.loop.keepUntil(3)
      expect(kept.loop.over).toBe(false)
      kept.context.currentTime = 3
      expect(kept.loop.over).toBe(true)

      const stopped = testLoop()
      stopped.loop.start(0.4, 0.3)
      stopped.loop.stop()
      expect(stopped.loop.over).toBe(true)
    })
  })

  describe('keepUntil', () => {
    it('should move the time its sources stop at, later calls winning', () => {
      const {
        sources,
        loop,
      } = testLoop()
      loop.start(0.4, 0.3)

      loop.keepUntil(3)
      loop.keepUntil(4)

      for (const source of sources) {
        expect(source.stop).toHaveBeenLastCalledWith(4)
      }
    })
  })
})
