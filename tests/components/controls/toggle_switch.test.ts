import {describe, it, expect} from 'vitest'
import {mount} from '@vue/test-utils'
import ToggleSwitch from '@/components/controls/toggle_switch.vue'

/**
 * Mounts a switch.
 * @param on Whether its handle is thrown up.
 */
function mountSwitch(on: boolean) {
  return mount(ToggleSwitch, {
    props: {
      on: on,
      label: 'Auto',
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
})
