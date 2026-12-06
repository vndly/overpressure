/**
 * Ready-made stretches of sound for the loops that a plain tone or noise can't make: an electric arc's crackle,
 * rising bubbles and a pump's strokes. Each one loops without a seam: whatever runs past its end goes on at its start.
 */

/** Gives a random number from 0 to 1 */
export type RandomSource = () => number

/**
 * Adds a value to a sample, wrapping round the end so the stretch loops without a seam.
 * @param samples The stretch.
 * @param index Where to add, past the end wrapping round to the start.
 * @param value What to add.
 */
function addWrapped(samples: Float32Array, index: number, value: number): void {
  const wrapped = index % samples.length
  samples[wrapped] = (samples[wrapped] ?? 0) + value
}

/**
 * Keeps every sample within -1 and 1.
 * @param samples The stretch.
 */
function clip(samples: Float32Array): Float32Array {
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.max(-1, Math.min(1, samples[i] ?? 0))
  }
  return samples
}

/**
 * A random wait until the next of a run of events coming at random, as raindrops or pops do.
 * @param rate Events per second, on average.
 * @param random Random numbers from 0 to 1.
 */
function randomGap(rate: number, random: RandomSource): number {
  return -Math.log(1 - random() * 0.999) / rate
}

/**
 * An electric arc's crackle, as a welder makes: a thin fizz under pops of every size, mostly tiny, now and then
 * a loud spatter, coming faster and slower as the arc wanders.
 * @param length How many samples.
 * @param sampleRate Samples per second.
 * @param random Random numbers from 0 to 1.
 */
export function crackle(length: number, sampleRate: number, random: RandomSource = Math.random): Float32Array {
  const samples = new Float32Array(length)
  for (let i = 0; i < length; i++) {
    samples[i] = (random() * 2 - 1) * 0.04
  }
  const seconds = length / sampleRate
  let rate = 180 // pops per second, wandering
  for (let time = randomGap(rate, random); time < seconds; time += randomGap(rate, random)) {
    rate = Math.max(70, Math.min(360, rate + (random() - 0.5) * 60))
    const spatter = random() < 0.05
    const amplitude = spatter ? 0.55 + 0.4 * random() : 0.06 + 0.55 * random() ** 3
    const decay = (spatter ? 0.003 + 0.005 * random() : 0.0004 + 0.0016 * random()) * sampleRate
    const start = Math.floor(time * sampleRate)
    const sign = random() < 0.5 ? -1 : 1
    addWrapped(samples, start, sign * amplitude)
    for (let j = 1; j < decay * 5; j++) {
      addWrapped(samples, start + j, amplitude * Math.exp(-j / decay) * (random() * 2 - 1))
    }
  }
  return clip(samples)
}

/**
 * Gas bubbling up through water, as the oxygen generator makes: little bubbles at random, each a short whistle that
 * rises in pitch as it breaks free, the small ones higher and quicker.
 * @param length How many samples.
 * @param sampleRate Samples per second.
 * @param random Random numbers from 0 to 1.
 */
export function bubbles(length: number, sampleRate: number, random: RandomSource = Math.random): Float32Array {
  const samples = new Float32Array(length)
  const seconds = length / sampleRate
  let rate = 22 // bubbles per second, wandering
  for (let time = randomGap(rate, random); time < seconds; time += randomGap(rate, random)) {
    rate = Math.max(8, Math.min(45, rate + (random() - 0.5) * 10))
    const pitch = 280 * 2 ** (random() * 2.3) // a small bubble sings higher
    const duration = Math.min(0.06, 9 / pitch + 0.01 * random())
    const rise = 0.3 + 0.9 * random() // how far its pitch climbs, as a part of where it starts
    const amplitude = 0.12 + 0.4 * random()
    const start = Math.floor(time * sampleRate)
    const steps = Math.floor(duration * sampleRate)
    let phase = 0
    for (let j = 0; j < steps; j++) {
      const age = j / sampleRate
      phase += (2 * Math.PI * pitch * (1 + rise * age / duration)) / sampleRate
      const envelope = (1 - Math.exp(-age / 0.0008)) * Math.exp(-age / (duration / 3))
      addWrapped(samples, start + j, amplitude * envelope * Math.sin(phase))
    }
  }
  return clip(samples)
}

/**
 * A piston pump's strokes, evenly spaced: each a dull knock of the piston, then the faint tick of its valve.
 * @param length How many samples.
 * @param sampleRate Samples per second.
 * @param strokes How many strokes the stretch holds.
 * @param random Random numbers from 0 to 1.
 */
export function knocks(length: number, sampleRate: number, strokes: number, random: RandomSource = Math.random): Float32Array {
  const samples = new Float32Array(length)
  const thumpSteps = Math.floor(0.18 * sampleRate)
  const tickDelay = Math.floor(0.09 * sampleRate)
  const tickSteps = Math.floor(0.012 * sampleRate)
  for (let stroke = 0; stroke < strokes; stroke++) {
    const start = Math.round((stroke * length) / strokes)
    const strength = 0.85 + 0.15 * random()
    for (let j = 0; j < thumpSteps; j++) {
      const age = j / sampleRate
      const body = 0.7 * Math.exp(-age / 0.035) * Math.sin(2 * Math.PI * 72 * age)
      const knock = 0.35 * Math.exp(-age / 0.006) * (random() * 2 - 1)
      addWrapped(samples, start + j, strength * (body + knock))
    }
    for (let j = 0; j < tickSteps; j++) {
      addWrapped(samples, start + tickDelay + j, 0.22 * strength * Math.exp(-j / sampleRate / 0.0015) * (random() * 2 - 1))
    }
  }
  return clip(samples)
}
