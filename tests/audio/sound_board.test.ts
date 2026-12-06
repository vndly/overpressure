import {describe, it, expect, vi, afterEach, beforeEach} from 'vitest'
import {SoundBoard} from '@/audio/sound_board'
import type {MissionEvent} from '@/game/mission'

/** What the stand-in audio contexts were asked to do */
interface AudioLog {
  contexts: FakeAudioContext[] // every context created, oldest first
  closed: number // how many were closed
  started: string[] // the kind of each sound source started: 'oscillator' or 'noise'
}

const audioLog: AudioLog = {
  contexts: [],
  closed: 0,
  started: [],
}

/** One of every mission event, each with the sound it should make */
const EVENTS: MissionEvent[] = [
  {
    kind: 'ping',
  },
  {
    kind: 'collision',
    speed: 3,
    room: 'pilot',
  },
  {
    kind: 'mine',
    room: 'mining',
  },
  {
    kind: 'burst',
  },
  {
    kind: 'breaker',
    system: 'sonar',
  },
  {
    kind: 'leak',
    room: 'engine',
  },
  {
    kind: 'fire',
    room: 'engine',
  },
  {
    kind: 'sealed',
  },
  {
    kind: 'extinguished',
  },
  {
    kind: 'extracted',
    resource: 'gold',
  },
  {
    kind: 'burnt',
  },
  {
    kind: 'pumped',
  },
  {
    kind: 'ended',
    outcome: {
      kind: 'docked',
      money: 100,
    },
  },
  {
    kind: 'ended',
    outcome: {
      kind: 'lost',
      cause: 'hull',
    },
  },
]

/**
 * An audio parameter that takes every automation call.
 */
function fakeParam() {
  return {
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  }
}

/**
 * An audio node that can be wired up and, for a sound source, started and stopped.
 * @param kind What the node is, recorded when it starts.
 */
function fakeNode(kind: string) {
  return {
    type: '',
    buffer: null,
    loop: false,
    frequency: fakeParam(),
    gain: fakeParam(),
    Q: fakeParam(),
    connect: (destination: unknown) => destination,
    start: () => {
      audioLog.started.push(kind)
    },
    stop: vi.fn(),
  }
}

/**
 * Stands in for the browser's AudioContext, recording what the sound board asks of it.
 */
class FakeAudioContext {
  static startingState: AudioContextState = 'running' // the state the next context starts in
  currentTime = 0 // seconds since the context started
  state: AudioContextState = FakeAudioContext.startingState // browsers start a context suspended unless a gesture allowed it
  resumed = 0 // how many times the board asked to resume
  readonly sampleRate = 100 // samples per second, kept small as the board makes a second of noise
  readonly destination = fakeNode('speakers') // where the master volume goes

  /**
   * Records the new context.
   */
  constructor() {
    audioLog.contexts.push(this)
  }

  /**
   * A volume control.
   */
  createGain() {
    return fakeNode('gain')
  }

  /**
   * A tone source.
   */
  createOscillator() {
    return fakeNode('oscillator')
  }

  /**
   * A filter.
   */
  createBiquadFilter() {
    return fakeNode('filter')
  }

  /**
   * A source that plays a buffer, here always noise.
   */
  createBufferSource() {
    return fakeNode('noise')
  }

  /**
   * A buffer of silent samples.
   * @param _ The number of channels.
   * @param length The number of samples.
   */
  createBuffer(_: number, length: number) {
    const samples = new Float32Array(length)
    return {
      getChannelData: () => samples,
    }
  }

  /**
   * Starts a suspended context.
   */
  resume(): Promise<void> {
    this.resumed += 1
    this.state = 'running'
    return Promise.resolve()
  }

  /**
   * Shuts the context down.
   */
  close(): Promise<void> {
    audioLog.closed += 1
    return Promise.resolve()
  }
}

/**
 * The newest stand-in context.
 */
function latestContext(): FakeAudioContext {
  const context = audioLog.contexts.at(-1)
  if (context === undefined) {
    throw new Error('No audio context was created')
  }
  return context
}

/**
 * Plays every sound the board knows.
 * @param sound The sound board.
 */
function playEverything(sound: SoundBoard): void {
  for (const event of EVENTS) {
    sound.play(event)
  }
  sound.alarm()
  sound.creak('near')
  sound.creak('below')
}

describe('SoundBoard', () => {
  beforeEach(() => {
    audioLog.contexts = []
    audioLog.closed = 0
    audioLog.started = []
    FakeAudioContext.startingState = 'running'
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('should play nothing, harmlessly, before it is unlocked', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    const sound = new SoundBoard()

    expect(() => playEverything(sound)).not.toThrow()
    expect(audioLog.contexts).toHaveLength(0)
    expect(audioLog.started).toEqual([])
  })

  it('should stay silent, harmlessly, where there is no Web Audio', () => {
    vi.stubGlobal('AudioContext', undefined)
    const sound = new SoundBoard()

    expect(() => {
      sound.unlock()
      playEverything(sound)
      sound.close()
    }).not.toThrow()
  })

  describe('unlock', () => {
    it('should create the audio context once, however often it is called', () => {
      vi.stubGlobal('AudioContext', FakeAudioContext)
      const sound = new SoundBoard()

      sound.unlock()
      sound.unlock()

      expect(audioLog.contexts).toHaveLength(1)
    })

    it('should resume a context the browser started suspended, on a later gesture', () => {
      vi.stubGlobal('AudioContext', FakeAudioContext)
      FakeAudioContext.startingState = 'suspended'
      const sound = new SoundBoard()

      sound.unlock()
      sound.unlock()

      expect(audioLog.contexts).toHaveLength(1)
      expect(latestContext().resumed).toBeGreaterThan(0)
      expect(latestContext().state).toBe('running')
    })
  })

  describe('play', () => {
    it.each(EVENTS.map((event) => [
      event.kind,
      event,
    ] as const))('should make a sound for the %s event once unlocked', (_, event) => {
      vi.stubGlobal('AudioContext', FakeAudioContext)
      const sound = new SoundBoard()
      sound.unlock()

      sound.play(event)

      expect(audioLog.started.length).toBeGreaterThan(0)
    })

    it('should play nothing while muted, and play again once unmuted', () => {
      vi.stubGlobal('AudioContext', FakeAudioContext)
      const sound = new SoundBoard()
      sound.unlock()

      sound.muted = true
      playEverything(sound)
      expect(audioLog.started).toEqual([])

      sound.muted = false
      sound.alarm()
      expect(audioLog.started).toEqual([
        'oscillator',
        'oscillator',
      ])
    })
  })

  describe('creak', () => {
    it('should creak near the depth limit, then rest a while before creaking again', () => {
      vi.stubGlobal('AudioContext', FakeAudioContext)
      const sound = new SoundBoard()
      sound.unlock()

      sound.creak('safe')
      expect(audioLog.started).toEqual([])

      sound.creak('near')
      sound.creak('near')
      expect(audioLog.started).toEqual(['oscillator'])

      latestContext().currentTime = 10
      sound.creak('below')
      expect(audioLog.started).toEqual([
        'oscillator',
        'oscillator',
      ])
    })
  })

  describe('close', () => {
    it('should shut the audio context down and play nothing after', () => {
      vi.stubGlobal('AudioContext', FakeAudioContext)
      const sound = new SoundBoard()
      sound.unlock()

      sound.close()
      playEverything(sound)

      expect(audioLog.closed).toBe(1)
      expect(audioLog.started).toEqual([])
    })
  })
})
