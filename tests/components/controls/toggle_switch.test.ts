import {describe, it, expect, vi} from 'vitest'
import {mount} from '@vue/test-utils'
import type {ControlFeel, SoundBoard} from '@/audio/sound_board'
import {SOUND_BOARD} from '@/audio/sound_board_key'
import ToggleSwitch from '@/components/controls/toggle_switch.vue'

/**
 * Mounts a switch. A sound board, when given, is handed down to it as the game screen hands down its own.
 * @param on Whether its handle is thrown up.
 * @param sound The sound board to hand down, if any.
 */
function mountSwitch(on: boolean, sound: SoundBoard | null = null) {
  return mount(ToggleSwitch, {
    props: {
      on: on,
      label: 'Auto',
    },
    global: {
      provide: sound === null ? {} : {
        [SOUND_BOARD as symbol]: sound,
      },
    },
  })
}

describe('ToggleSwitch', () => {
  it('should be a switch named by its plate, saying whether it is on', async () => {
    const wrapper = mountSwitch(false)
    const button = wrapper.get('button')

    expect(button.attributes('role')).toBe('switch')
    expect(button.attributes('aria-label')).toBe('Auto')
    expect(button.attributes('aria-checked')).toBe('false')
    expect(wrapper.get('.label-plate').text()).toBe('Auto')

    await wrapper.setProps({
      on: true,
    })
    expect(button.attributes('aria-checked')).toBe('true')
    expect(button.classes()).toContain('is-on')
  })

  it('should ask to be thrown when clicked, leaving its position to its owner', async () => {
    const wrapper = mountSwitch(true)

    await wrapper.get('button').trigger('click')

    expect(wrapper.emitted('toggle')).toHaveLength(1)
    expect(wrapper.get('button').attributes('aria-checked')).toBe('true')
  })

  it('should snap under the hand each time it is thrown', async () => {
    const touch = vi.fn<(feel: ControlFeel) => void>()
    const wrapper = mountSwitch(false, {
      touch: touch,
    } as unknown as SoundBoard)

    await wrapper.get('button').trigger('click')
    await wrapper.get('button').trigger('click')

    expect(touch.mock.calls.map(([feel]) => feel)).toEqual([
      'snap',
      'snap',
    ])
  })

  it('should still be thrown on screens that hand down no sound board', async () => {
    const wrapper = mountSwitch(false)

    await wrapper.get('button').trigger('click')

    expect(wrapper.emitted('toggle')).toHaveLength(1)
  })
})
