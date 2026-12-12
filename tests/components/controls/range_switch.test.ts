import {describe, it, expect, vi, afterEach} from 'vitest'
import {mount} from '@vue/test-utils'
import type {ControlFeel, SoundBoard} from '@/audio/sound_board'
import {SOUND_BOARD} from '@/audio/sound_board_key'
import RangeSwitch from '@/components/controls/range_switch.vue'

const STOPS = [
  50,
  100,
  150,
  200,
] // the stops, at 60° and 20° either side of twelve o'clock

/**
 * Mounts a range switch on 100 m whose drawing is laid out at its own 120 × 120 size at the top left of the screen, so
 * screen points equal drawing points and the knob's centre is at 60, 60. A sound board, when given, is handed down to
 * it as the game screen hands down its own.
 * @param modelValue The stop it is on.
 * @param sound The sound board.
 */
function mountSwitch(modelValue = 100, sound: SoundBoard | null = null) {
  const wrapper = mount(RangeSwitch, {
    props: {
      modelValue: modelValue,
      stops: STOPS,
      label: 'Range',
      unit: 'metres',
      unitMark: 'm',
    },
    global: {
      provide: sound === null ? {} : {
        [SOUND_BOARD as symbol]: sound,
      },
    },
  })
  vi.spyOn(wrapper.get('svg').element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 120, 120))
  return wrapper
}

/**
 * The stops the switch has reported.
 * @param wrapper The mounted switch.
 */
function reported(wrapper: ReturnType<typeof mountSwitch>): number[] {
  return (wrapper.emitted<[number]>('update:modelValue') ?? []).map(([value]) => value)
}

/**
 * Where a point round the knob's centre is on the screen.
 * @param degrees Its angle, clockwise from twelve o'clock.
 */
function pointerAt(degrees: number) {
  const radians = degrees * Math.PI / 180
  return {
    clientX: 60 + 40 * Math.sin(radians),
    clientY: 60 - 40 * Math.cos(radians),
  }
}

/**
 * A stand-in sound board, and the feels it has been asked to play.
 */
function fakeBoard(): {board: SoundBoard,
  played: () => ControlFeel[]} {
  const touch = vi.fn<(feel: ControlFeel) => void>()
  return {
    board: {
      touch: touch,
    } as unknown as SoundBoard,
    played: () => touch.mock.calls.map(([feel]) => feel),
  }
}

describe('RangeSwitch', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should describe itself to assistive technology as a slider, its stop read out in its unit', () => {
    const wrapper = mountSwitch(150)

    expect(wrapper.attributes('role')).toBe('slider')
    expect(wrapper.attributes('aria-label')).toBe('Range')
    expect(wrapper.attributes('aria-valuenow')).toBe('150')
    expect(wrapper.attributes('aria-valuemin')).toBe('50')
    expect(wrapper.attributes('aria-valuemax')).toBe('200')
    expect(wrapper.attributes('aria-valuetext')).toBe('150 metres')
    expect(wrapper.attributes('tabindex')).toBe('0')
    expect(wrapper.get('.label-plate').text()).toBe('Range')
  })

  it('should engrave its unit\'s mark on the plate at six o\'clock, under the knob', () => {
    const wrapper = mountSwitch()

    const mark = wrapper.get('.range-switch-unit')
    expect(mark.text()).toBe('m')
    expect(mark.attributes('x')).toBe('60')
    expect(Number(mark.attributes('y'))).toBeGreaterThan(60 + 24)
    expect(Number(mark.attributes('y'))).toBeLessThan(60 + 55)
  })

  it('should engrave every stop and point the knob at its own, the outer stops 60° either side of twelve o\'clock', async () => {
    const wrapper = mountSwitch(50)

    expect(wrapper.findAll('.range-switch-figure').map((figure) => figure.text())).toEqual([
      '50',
      '100',
      '150',
      '200',
    ])
    expect(wrapper.get('.range-switch-figure.is-set').text()).toBe('50')
    expect(wrapper.get('.range-switch-knob').attributes('style')).toContain('rotate(-60deg)')

    await wrapper.setProps({
      modelValue: 200,
    })
    expect(wrapper.get('.range-switch-knob').attributes('style')).toContain('rotate(60deg)')
  })

  it('should step a stop with the arrow keys and jump to the ends with Home and End, never past them', async () => {
    const wrapper = mountSwitch(100)

    for (const key of [
      'ArrowRight',
      'ArrowUp',
      'ArrowLeft',
      'ArrowDown',
      'Home',
      'End',
    ]) {
      await wrapper.trigger('keydown', {
        key: key,
      })
    }

    expect(reported(wrapper)).toEqual([
      150,
      150,
      50,
      50,
      50,
      200,
    ])

    const atEnd = mountSwitch(200)
    await atEnd.trigger('keydown', {
      key: 'ArrowRight',
    })
    expect(reported(atEnd)).toEqual([])
  })

  it('should turn to the stop nearest where it is pressed, and follow the pointer round while held', async () => {
    const wrapper = mountSwitch(100)
    const drawing = wrapper.get('svg')

    await drawing.trigger('pointerdown', {
      pointerId: 1,
      button: 0,
      ...pointerAt(-55),
    })
    expect(reported(wrapper)).toEqual([50])
    expect(drawing.element.hasPointerCapture(1)).toBe(true)

    await drawing.trigger('pointermove', {
      pointerId: 1,
      ...pointerAt(25),
    })
    await drawing.trigger('pointerup', {
      pointerId: 1,
    })
    await drawing.trigger('pointermove', {
      pointerId: 1,
      ...pointerAt(60),
    })

    expect(reported(wrapper)).toEqual([
      50,
      150,
    ])
  })

  it('should turn a stop wider for each notch scrolled down over it, and a stop closer for each scrolled up', async () => {
    const wrapper = mountSwitch(100)

    await wrapper.trigger('wheel', {
      deltaY: 100,
    })
    await wrapper.trigger('wheel', {
      deltaY: -100,
    })

    expect(reported(wrapper)).toEqual([
      150,
      50,
    ])
  })

  it('should hide its focus ring once the hand works it, and show it again for the keyboard', async () => {
    const wrapper = mountSwitch(100)
    expect(wrapper.classes('is-by-pointer')).toBe(false)

    await wrapper.get('svg').trigger('pointerdown', {
      pointerId: 1,
      button: 0,
      ...pointerAt(20),
    })
    expect(wrapper.classes('is-by-pointer')).toBe(true)

    await wrapper.trigger('keydown', {
      key: 'Tab',
    })
    expect(wrapper.classes('is-by-pointer')).toBe(false)

    await wrapper.trigger('wheel', {
      deltaY: 100,
    })
    expect(wrapper.classes('is-by-pointer')).toBe(true)
  })

  describe('sound', () => {
    it('should click a notch on a stop between the ends, a stop on an end, and nothing when it stays put', async () => {
      const {
        board, played,
      } = fakeBoard()
      const wrapper = mountSwitch(100, board)

      await wrapper.trigger('keydown', {
        key: 'ArrowRight',
      })
      await wrapper.setProps({
        modelValue: 150,
      })
      await wrapper.trigger('keydown', {
        key: 'End',
      })
      await wrapper.setProps({
        modelValue: 200,
      })
      await wrapper.trigger('keydown', {
        key: 'ArrowRight',
      })

      expect(played()).toEqual([
        'notch',
        'stop',
      ])
    })
  })
})
