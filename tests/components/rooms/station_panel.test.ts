import {describe, it, expect} from 'vitest'
import {mount} from '@vue/test-utils'
import StationPanel from '@/components/rooms/station_panel.vue'

/**
 * Mounts a panel holding one button.
 * @param dark Whether the panel's system has no power.
 */
function mountPanel(dark?: boolean) {
  return mount(StationPanel, {
    props: {
      title: 'Bilge pump',
      dark: dark,
    },
    slots: {
      default: '<button type="button">Pump</button>',
    },
  })
}

describe('StationPanel', () => {
  it('should engrave its title on a plate and be named by it', () => {
    const wrapper = mountPanel()

    expect(wrapper.get('h2').text()).toBe('Bilge pump')
    expect(wrapper.get('section').attributes('aria-label')).toBe('Bilge pump')
  })

  it('should hold the controls it is given', () => {
    const wrapper = mountPanel()

    expect(wrapper.get('.station-panel-body button').text()).toBe('Pump')
  })

  it('should say nothing about power while it has some', () => {
    const wrapper = mountPanel()

    expect(wrapper.text()).not.toContain('No power')
    expect(wrapper.classes()).not.toContain('is-dark')
  })

  it('should dim and say it has no power while dark', async () => {
    const wrapper = mountPanel(true)

    expect(wrapper.get('.station-panel-dark').text()).toBe('No power')
    expect(wrapper.classes()).toContain('is-dark')

    await wrapper.setProps({
      dark: false,
    })

    expect(wrapper.find('.station-panel-dark').exists()).toBe(false)
  })
})
