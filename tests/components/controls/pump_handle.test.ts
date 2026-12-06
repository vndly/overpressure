import {describe, it, expect, vi, afterEach} from 'vitest'
import {mount} from '@vue/test-utils'
import PumpHandle from '@/components/controls/pump_handle.vue'

// The drawing is laid out at its own 100 × 200 size, so its 104-unit track is 104 pixels on screen
const trackPixels = 104

/**
 * Mounts a pump whose drawing is laid out at its own size at the top left of the screen
 */
function mountPump(disabled = false) {
  const wrapper = mount(PumpHandle, {
    props: {
      label: 'Bilge pump',
      disabled: disabled,
    },
  })
  vi.spyOn(wrapper.get('svg').element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 200))
  return wrapper
}

/**
 * Returns the stroke distances the pump has reported
 */
function strokes(wrapper: ReturnType<typeof mountPump>): number[] {
  return (wrapper.emitted<[number]>('stroke') ?? []).map(([distance]) => distance)
}

/**
 * Returns the sum of the stroke distances the pump has reported
 */
function totalStroke(wrapper: ReturnType<typeof mountPump>): number {
  return strokes(wrapper).reduce((sum, distance) => sum + distance, 0)
}

/**
 * Presses a key on the pump
 */
async function press(wrapper: ReturnType<typeof mountPump>, key: string) {
  await wrapper.trigger('keydown', {
    key: key,
  })
}

describe('PumpHandle', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should report a full stroke as fractions adding up to one when dragged from top to bottom', async () => {
    const wrapper = mountPump()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientY: 50,
    })
    for (let i = 1; i <= 8; i++) {
      await drawing.trigger('pointermove', {
        pointerId: 1,
        clientY: 50 + i * trackPixels / 8,
      })
    }

    expect(strokes(wrapper)).toHaveLength(8)
    expect(strokes(wrapper).every((distance) => distance > 0)).toBe(true)
    expect(totalStroke(wrapper)).toBeCloseTo(1)
    expect(drawing.element.hasPointerCapture(1)).toBe(true)
  })

  it('should report the way back up as positive fractions too', async () => {
    const wrapper = mountPump()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientY: 50,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientY: 50 + trackPixels,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientY: 50 + trackPixels / 2,
    })

    expect(strokes(wrapper)).toEqual([
      1,
      0.5,
    ])
  })

  it('should keep the handle within the track and report nothing for a pointer beyond it', async () => {
    const wrapper = mountPump()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientY: 50,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientY: 10,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientY: 50 + 3 * trackPixels,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientY: 50 + 4 * trackPixels,
    })

    expect(strokes(wrapper)).toEqual([1])
  })

  it('should move the handle with the pointer', async () => {
    const wrapper = mountPump()
    const drawing = wrapper.get('svg')
    const rod = wrapper.get('.pump-handle-rod')
    expect(rod.attributes('y')).toBe('22')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientY: 50,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientY: 50 + trackPixels / 2,
    })

    expect(rod.attributes('y')).toBe('74')
    expect(wrapper.attributes('aria-valuenow')).toBe('50')
  })

  it('should stop following the pointer once it is lifted', async () => {
    const wrapper = mountPump()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientY: 50,
    })
    await drawing.trigger('pointerup', {
      pointerId: 1,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientY: 100,
    })

    expect(strokes(wrapper)).toEqual([])
  })

  it('should move a quarter of the track with the arrow keys, but not past the ends', async () => {
    const wrapper = mountPump()

    await press(wrapper, 'ArrowUp')
    for (let i = 0; i < 5; i++) {
      await press(wrapper, 'ArrowDown')
    }
    await press(wrapper, 'ArrowUp')

    expect(strokes(wrapper)).toEqual([
      0.25,
      0.25,
      0.25,
      0.25,
      0.25,
    ])
  })

  it('should describe itself to assistive technology as a vertical slider, raised at the top', async () => {
    const wrapper = mountPump()

    expect(wrapper.attributes('role')).toBe('slider')
    expect(wrapper.attributes('aria-orientation')).toBe('vertical')
    expect(wrapper.attributes('aria-label')).toBe('Bilge pump')
    expect(wrapper.attributes('aria-valuenow')).toBe('100')

    await press(wrapper, 'ArrowDown')

    expect(wrapper.attributes('aria-valuenow')).toBe('75')
    expect(wrapper.get('.label-plate').text()).toBe('Bilge pump')
  })

  it('should neither move nor report while disabled', async () => {
    const wrapper = mountPump(true)
    const drawing = wrapper.get('svg')

    await press(wrapper, 'ArrowDown')
    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientY: 50,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientY: 150,
    })

    expect(strokes(wrapper)).toEqual([])
    expect(wrapper.attributes('tabindex')).toBe('-1')
  })

  it('should let go of the pointer when disabled mid-stroke', async () => {
    const wrapper = mountPump()
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      clientY: 50,
    })
    await wrapper.setProps({
      disabled: true,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      clientY: 150,
    })

    expect(strokes(wrapper)).toEqual([])
  })
})
