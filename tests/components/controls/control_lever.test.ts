import {describe, it, expect, vi, afterEach} from 'vitest'
import {mount} from '@vue/test-utils'
import ControlLever from '@/components/controls/control_lever.vue'

/**
 * Mounts a lever whose drawing is laid out at its own 100 × 200 size at the top left of the screen,
 * so screen heights equal drawing heights: the top of the track (max) at 24, the bottom (min) at 176
 */
function mountLever(props: Record<string, unknown> = {}) {
  const wrapper = mount(ControlLever, {
    props: {
      modelValue: 0,
      label: 'Main engine',
      ...props,
    },
  })
  vi.spyOn(wrapper.get('svg').element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 200))
  return wrapper
}

/**
 * Returns the settings the lever has reported
 */
function reported(wrapper: ReturnType<typeof mountLever>): number[] {
  return (wrapper.emitted<[number]>('update:modelValue') ?? []).map(([value]) => value)
}

/**
 * Presses a key on the lever
 */
async function press(wrapper: ReturnType<typeof mountLever>, key: string) {
  await wrapper.trigger('keydown', {
    key: key,
  })
}

describe('ControlLever', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should describe itself to assistive technology as a vertical slider', () => {
    const wrapper = mountLever({
      modelValue: 0.5,
    })

    expect(wrapper.attributes('role')).toBe('slider')
    expect(wrapper.attributes('aria-orientation')).toBe('vertical')
    expect(wrapper.attributes('aria-label')).toBe('Main engine')
    expect(wrapper.attributes('aria-valuenow')).toBe('0.5')
    expect(wrapper.attributes('aria-valuemin')).toBe('-1')
    expect(wrapper.attributes('aria-valuemax')).toBe('1')
    expect(wrapper.attributes('tabindex')).toBe('0')
    expect(wrapper.get('.label-plate').text()).toBe('Main engine')
  })

  it('should put the grip at the top of the slot for max and the bottom for min', async () => {
    const wrapper = mountLever({
      modelValue: 1,
    })
    const grip = wrapper.get<SVGGElement>('.control-lever-grip')
    expect(grip.element.style.transform).toBe('translateY(24px)')

    await wrapper.setProps({
      modelValue: -1,
    })
    expect(grip.element.style.transform).toBe('translateY(176px)')

    await wrapper.setProps({
      modelValue: 0,
    })
    expect(grip.element.style.transform).toBe('translateY(100px)')
  })

  it('should step with the arrow keys, rounding to two decimals', async () => {
    const wrapper = mountLever({
      modelValue: 0.2,
    })

    await press(wrapper, 'ArrowUp')
    await press(wrapper, 'ArrowDown')

    expect(reported(wrapper)).toEqual([
      0.3,
      0.1,
    ])
  })

  it('should step twice as far with Page Up and Page Down', async () => {
    const wrapper = mountLever({
      modelValue: 0,
      step: 0.25,
    })

    await press(wrapper, 'PageUp')
    await press(wrapper, 'PageDown')

    expect(reported(wrapper)).toEqual([
      0.5,
      -0.5,
    ])
  })

  it('should jump to min with Home and to max with End', async () => {
    const wrapper = mountLever({
      min: 0,
      max: 4,
      modelValue: 2,
    })

    await press(wrapper, 'Home')
    await press(wrapper, 'End')

    expect(reported(wrapper)).toEqual([
      0,
      4,
    ])
  })

  it('should not step past the ends of the slot', async () => {
    const wrapper = mountLever({
      modelValue: 0.95,
    })

    await press(wrapper, 'ArrowUp')
    await wrapper.setProps({
      modelValue: 1,
    })
    await press(wrapper, 'ArrowUp')
    await press(wrapper, 'End')

    expect(reported(wrapper)).toEqual([1])
  })

  it('should jump the handle to where the slot is clicked', async () => {
    const wrapper = mountLever()

    await wrapper.get('svg').trigger('pointerdown', {
      pointerId: 1,
      clientY: 24,
    })

    expect(reported(wrapper)).toEqual([1])
  })

  it('should drag the grip without jumping it to the pointer', async () => {
    const wrapper = mountLever()
    const drawing = wrapper.get('svg')

    // The grip sits at 100; taking hold 5 below its centre keeps that offset while dragging
    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientY: 105,
    })
    expect(reported(wrapper)).toEqual([])
    expect(drawing.element.hasPointerCapture(1)).toBe(true)

    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientY: 67,
    })
    expect(reported(wrapper)).toEqual([0.5])
  })

  it('should clamp a drag past the ends of the slot', async () => {
    const wrapper = mountLever()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientY: 100,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientY: 400,
    })

    expect(reported(wrapper)).toEqual([-1])
  })

  it('should stop dragging once the pointer is lifted', async () => {
    const wrapper = mountLever()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientY: 100,
    })
    await drawing.trigger('pointerup', {
      pointerId: 1,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientY: 24,
    })

    expect(reported(wrapper)).toEqual([])
  })

  it('should engrave its marks beside the slot and name the mark the handle sits on', () => {
    const wrapper = mountLever({
      modelValue: 0,
      marks: [
        {
          value: 1,
          label: 'Ahead',
        },
        {
          value: 0,
          label: 'Stop',
        },
        {
          value: -1,
          label: 'Astern',
        },
      ],
    })

    expect(wrapper.findAll('.control-lever-mark-label').map((mark) => mark.text())).toEqual([
      'Ahead',
      'Stop',
      'Astern',
    ])
    expect(wrapper.attributes('aria-valuetext')).toBe('Stop')
  })

  it('should leave out marks beyond the slot', () => {
    const wrapper = mountLever({
      marks: [
        {
          value: 2,
          label: 'Flank',
        },
      ],
    })

    expect(wrapper.findAll('.control-lever-mark-label')).toHaveLength(0)
    expect(wrapper.attributes('aria-valuetext')).toBeUndefined()
  })

  it('should show where the machinery has got to with a pointer beside the slot', async () => {
    const wrapper = mountLever({
      modelValue: 1,
    })
    expect(wrapper.find('.control-lever-actual').exists()).toBe(false)

    await wrapper.setProps({
      actual: 0,
    })

    expect(wrapper.get<SVGPolygonElement>('.control-lever-actual').element.style.transform).toBe('translateY(100px)')
  })

  it('should neither move nor report while disabled', async () => {
    const wrapper = mountLever({
      disabled: true,
    })

    await press(wrapper, 'ArrowUp')
    await wrapper.get('svg').trigger('pointerdown', {
      pointerId: 1,
      clientY: 24,
    })

    expect(reported(wrapper)).toEqual([])
    expect(wrapper.attributes('tabindex')).toBe('-1')
    expect(wrapper.attributes('aria-disabled')).toBe('true')
  })

  it('should let go of the pointer when disabled mid-drag', async () => {
    const wrapper = mountLever()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientY: 100,
    })
    await wrapper.setProps({
      disabled: true,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientY: 24,
    })

    expect(reported(wrapper)).toEqual([])
  })
})
