import {describe, it, expect, vi, afterEach} from 'vitest'
import {mount} from '@vue/test-utils'
import ValveWheel from '@/components/controls/valve_wheel.vue'

/**
 * Mounts a wheel whose drawing is laid out as a 100 × 100 square at the top left of the screen, so its centre is at (50, 50)
 */
function mountWheel(disabled = false) {
  const wrapper = mount(ValveWheel, {
    props: {
      label: 'Ballast vent',
      disabled: disabled,
    },
  })
  vi.spyOn(wrapper.get('svg').element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100))
  return wrapper
}

/** A point on screen, in pixels */
interface ScreenPoint {
  x: number // across the screen
  y: number // down the screen
}

/**
 * Returns a point on screen
 */
function at(x: number, y: number): ScreenPoint {
  return {
    x: x,
    y: y,
  }
}

/**
 * Drags the pointer through screen points, pressing at the first and lifting at the last
 */
async function dragThrough(wrapper: ReturnType<typeof mountWheel>, ...points: ScreenPoint[]) {
  const drawing = wrapper.get('svg')
  const first = points[0]
  if (!first) {
    return
  }

  await drawing.trigger('pointerdown', {
    pointerId: 1,
    clientX: first.x,
    clientY: first.y,
  })
  for (const point of points.slice(1)) {
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientX: point.x,
      clientY: point.y,
    })
  }
  await drawing.trigger('pointerup', {
    pointerId: 1,
  })
}

/**
 * Returns the angles reported by every turn event
 */
function turns(wrapper: ReturnType<typeof mountWheel>): number[] {
  return (wrapper.emitted<[number]>('turn') ?? []).map(([delta]) => delta)
}

/**
 * Returns the angle the drawing is turned to, in degrees clockwise
 */
function drawnRotation(wrapper: ReturnType<typeof mountWheel>): number {
  const transform = wrapper.get<SVGGElement>('.valve-wheel-spinner').element.style.transform
  return Number(/rotate\((-?[\d.]+)deg\)/.exec(transform)?.[1])
}

describe('ValveWheel', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should report a clockwise quarter turn when dragged from three to six o\'clock', async () => {
    const wrapper = mountWheel()

    await dragThrough(wrapper, at(100, 50), at(50, 100))

    const reported = turns(wrapper)
    expect(reported).toHaveLength(1)
    expect(reported[0]).toBeCloseTo(Math.PI / 2)
    expect(drawnRotation(wrapper)).toBeCloseTo(90)
  })

  it('should report an anticlockwise turn as negative', async () => {
    const wrapper = mountWheel()

    await dragThrough(wrapper, at(50, 100), at(100, 50))

    expect(turns(wrapper)[0]).toBeCloseTo(-Math.PI / 2)
    expect(drawnRotation(wrapper)).toBeCloseTo(-90)
  })

  it('should turn a little, not a whole revolution, when the pointer crosses nine o\'clock', async () => {
    const wrapper = mountWheel()

    // Down past nine o'clock is anticlockwise; then back up past it is clockwise
    await dragThrough(wrapper, at(0, 49), at(0, 51), at(0, 49))

    const reported = turns(wrapper)
    expect(reported).toHaveLength(2)
    expect(reported[0]).toBeCloseTo(-2 * Math.atan2(1, 50))
    expect(reported[1]).toBeCloseTo(2 * Math.atan2(1, 50))
  })

  it('should add up a full clockwise circle to one revolution', async () => {
    const wrapper = mountWheel()
    const points: ScreenPoint[] = []
    for (let i = 0; i <= 12; i++) {
      const angle = i * Math.PI / 6
      points.push(at(50 + 40 * Math.cos(angle), 50 + 40 * Math.sin(angle)))
    }

    await dragThrough(wrapper, ...points)

    expect(turns(wrapper).reduce((sum, delta) => sum + delta, 0)).toBeCloseTo(2 * Math.PI)
    expect(drawnRotation(wrapper)).toBeCloseTo(360)
  })

  it('should skip pointer moves too close to the centre to give an angle', async () => {
    const wrapper = mountWheel()

    await dragThrough(wrapper, at(100, 50), at(51, 51))

    expect(turns(wrapper)).toHaveLength(0)
  })

  it('should stop turning once the pointer is lifted', async () => {
    const wrapper = mountWheel()

    await dragThrough(wrapper, at(100, 50), at(50, 100))
    await wrapper.get('svg').trigger('pointermove', {
      pointerId: 1,
      clientX: 0,
      clientY: 50,
    })

    expect(turns(wrapper)).toHaveLength(1)
  })

  it('should ignore moves from a pointer other than the one turning it', async () => {
    const wrapper = mountWheel()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientX: 100,
      clientY: 50,
    })
    await drawing.trigger('pointermove', {
      pointerId: 2,
      clientX: 50,
      clientY: 100,
    })

    expect(turns(wrapper)).toHaveLength(0)
  })

  it('should capture the pointer that takes hold of it', async () => {
    const wrapper = mountWheel()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 7,
      clientX: 100,
      clientY: 50,
    })

    expect(drawing.element.hasPointerCapture(7)).toBe(true)
  })

  it('should turn a sixteenth of a revolution each way with the arrow keys', async () => {
    const wrapper = mountWheel()

    await wrapper.trigger('keydown', {
      key: 'ArrowRight',
    })
    await wrapper.trigger('keydown', {
      key: 'ArrowUp',
    })
    await wrapper.trigger('keydown', {
      key: 'ArrowLeft',
    })
    await wrapper.trigger('keydown', {
      key: 'ArrowDown',
    })
    await wrapper.trigger('keydown', {
      key: 'ArrowDown',
    })

    expect(turns(wrapper)).toEqual([
      Math.PI / 8,
      Math.PI / 8,
      -Math.PI / 8,
      -Math.PI / 8,
      -Math.PI / 8,
    ])
    expect(drawnRotation(wrapper)).toBeCloseTo(-22.5)
  })

  it('should ignore other keys', async () => {
    const wrapper = mountWheel()

    await wrapper.trigger('keydown', {
      key: 'Enter',
    })

    expect(turns(wrapper)).toHaveLength(0)
  })

  it('should be focusable, named, and described as a handwheel', () => {
    const wrapper = mountWheel()

    expect(wrapper.attributes('tabindex')).toBe('0')
    expect(wrapper.attributes('aria-label')).toBe('Ballast vent')
    expect(wrapper.attributes('aria-roledescription')).toBe('handwheel')
    expect(wrapper.get('.label-plate').text()).toBe('Ballast vent')
  })

  it('should neither turn nor report while disabled', async () => {
    const wrapper = mountWheel(true)

    await dragThrough(wrapper, at(100, 50), at(50, 100))
    await wrapper.trigger('keydown', {
      key: 'ArrowRight',
    })

    expect(turns(wrapper)).toHaveLength(0)
    expect(drawnRotation(wrapper)).toBe(0)
    expect(wrapper.attributes('tabindex')).toBe('-1')
    expect(wrapper.attributes('aria-disabled')).toBe('true')
  })

  it('should let go of the pointer when disabled mid-turn', async () => {
    const wrapper = mountWheel()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientX: 100,
      clientY: 50,
    })
    await wrapper.setProps({
      disabled: true,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientX: 50,
      clientY: 100,
    })

    expect(turns(wrapper)).toHaveLength(0)
  })
})
