import {describe, it, expect, vi, afterEach} from 'vitest'
import {defineComponent, h} from 'vue'
import {mount} from '@vue/test-utils'
import CrankWheel from '@/components/controls/crank_wheel.vue'

/**
 * Mounts a crank wheel whose drawing is laid out as a 100 × 100 square at the top left of the screen, so its centre is at (50, 50)
 */
function mountWheel(disabled = false) {
  const wrapper = mount(CrankWheel, {
    props: {
      label: 'Power valve',
      disabled: disabled,
    },
  })
  vi.spyOn(wrapper.get('svg').element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100))
  return wrapper
}

/**
 * Drags the pointer from three o'clock round to six o'clock, a clockwise quarter turn
 */
async function dragQuarterTurn(wrapper: ReturnType<typeof mountWheel>) {
  const drawing = wrapper.get('svg')
  await drawing.trigger('pointerdown', {
    pointerId: 1,
    clientX: 100,
    clientY: 50,
  })
  await drawing.trigger('pointermove', {
    pointerId: 1,
    clientX: 50,
    clientY: 100,
  })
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
 * Returns the angle the disc is turned to, in degrees clockwise
 */
function discRotation(wrapper: ReturnType<typeof mountWheel>): number {
  const transform = wrapper.get<SVGGElement>('.crank-wheel-spinner').element.style.transform
  return Number(/rotate\((-?[\d.]+)deg\)/.exec(transform)?.[1])
}

/**
 * Returns the knob's transform: the angles it is carried round by and turned back by, and how far out it stands
 */
function knobPlacement(wrapper: ReturnType<typeof mountWheel>): {carried: number,
  turnedBack: number,
  out: number} {
  const transform = wrapper.get<SVGGElement>('.crank-wheel-handle').element.style.transform
  const match = /rotate\((-?[\d.]+)deg\) translate\(0(?:px)?, -([\d.]+)px\) rotate\((-?[\d.]+)deg\)/.exec(transform)
  return {
    carried: Number(match?.[1]),
    turnedBack: Number(match?.[3]),
    out: Number(match?.[2]),
  }
}

describe('CrankWheel', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should report a clockwise quarter turn when dragged from three to six o\'clock, turning the disc with it', async () => {
    const wrapper = mountWheel()

    await dragQuarterTurn(wrapper)

    const reported = turns(wrapper)
    expect(reported).toHaveLength(1)
    expect(reported[0]).toBeCloseTo(Math.PI / 2)
    expect(discRotation(wrapper)).toBeCloseTo(90)
  })

  it('should carry the knob round with the disc while keeping it upright on its pin', async () => {
    const wrapper = mountWheel()

    await dragQuarterTurn(wrapper)

    const knob = knobPlacement(wrapper)
    expect(knob.carried).toBeCloseTo(90)
    expect(knob.turnedBack).toBeCloseTo(-90)
    expect(knob.out).toBe(30)
  })

  it('should report an anticlockwise turn as negative', async () => {
    const wrapper = mountWheel()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientX: 50,
      clientY: 100,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientX: 100,
      clientY: 50,
    })

    expect(turns(wrapper)[0]).toBeCloseTo(-Math.PI / 2)
    expect(discRotation(wrapper)).toBeCloseTo(-90)
  })

  it('should capture the pointer that takes hold of it, and stop turning once it is lifted', async () => {
    const wrapper = mountWheel()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 7,
      clientX: 100,
      clientY: 50,
    })
    expect(drawing.element.hasPointerCapture(7)).toBe(true)

    await drawing.trigger('pointerup', {
      pointerId: 7,
    })
    await drawing.trigger('pointermove', {
      pointerId: 7,
      clientX: 50,
      clientY: 100,
    })
    expect(turns(wrapper)).toHaveLength(0)
  })

  it('should skip pointer moves too close to the centre to give an angle', async () => {
    const wrapper = mountWheel()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientX: 100,
      clientY: 50,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientX: 51,
      clientY: 51,
    })

    expect(turns(wrapper)).toHaveLength(0)
  })

  it('should turn a sixteenth of a revolution each way with the arrow keys, and ignore other keys', async () => {
    const wrapper = mountWheel()

    for (const key of [
      'ArrowRight',
      'ArrowUp',
      'ArrowLeft',
      'Enter',
    ]) {
      await wrapper.trigger('keydown', {
        key: key,
      })
    }

    expect(turns(wrapper)).toEqual([
      Math.PI / 8,
      Math.PI / 8,
      -Math.PI / 8,
    ])
    expect(discRotation(wrapper)).toBeCloseTo(22.5)
  })

  it('should be focusable, named, and described as a handwheel', () => {
    const wrapper = mountWheel()

    expect(wrapper.attributes('role')).toBe('button')
    expect(wrapper.attributes('tabindex')).toBe('0')
    expect(wrapper.attributes('aria-label')).toBe('Power valve')
    expect(wrapper.attributes('aria-roledescription')).toBe('handwheel')
    expect(wrapper.get('.label-plate').text()).toBe('Power valve')
  })

  it('should neither turn nor report while disabled', async () => {
    const wrapper = mountWheel(true)

    await dragQuarterTurn(wrapper)
    await wrapper.trigger('keydown', {
      key: 'ArrowRight',
    })

    expect(turns(wrapper)).toHaveLength(0)
    expect(discRotation(wrapper)).toBe(0)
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

  it('should give each wheel its own gradients, so two wheels on one screen keep their own shading', () => {
    const screen = mount(defineComponent({
      setup: function () {
        return () => h('div', [
          h(CrankWheel, {
            label: 'Power valve',
          }),
          h(CrankWheel, {
            label: 'Trim valve',
          }),
        ])
      },
    }))
    const wheels = screen.findAllComponents(CrankWheel)
    /**
     * The ids a wheel's drawing defines, and the ids it points at.
     * @param index Which wheel.
     */
    const ids = (index: number) => {
      const wheel = wheels[index]
      if (wheel === undefined) {
        throw new Error(`No wheel ${index}`)
      }
      return {
        defined: wheel.findAll('[id]').map((node) => node.attributes('id')),
        used: [...new Set(wheel.findAll('[fill^="url(#"]').map((node) => node.attributes('fill')?.slice(5, -1)))],
      }
    }

    const first = ids(0)
    const second = ids(1)

    expect(first.defined).toHaveLength(3)
    expect([...first.used].sort()).toEqual([...first.defined].sort())
    expect(second.defined.some((id) => first.defined.includes(id))).toBe(false)
  })
})
