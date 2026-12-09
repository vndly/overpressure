import {describe, it, expect} from 'vitest'
import {mount} from '@vue/test-utils'
import LoadingScreen from '@/components/hud/loading_screen.vue'

describe('LoadingScreen', () => {
  it('should light the lamp of each room ready, and only those, bow to stern as on the room strip', () => {
    const wrapper = mount(LoadingScreen, {
      props: {
        ready: [
          'control',
          'engine',
        ],
      },
    })

    expect(wrapper.findAll('[role="img"]').map((lamp) => lamp.attributes('aria-label'))).toEqual([
      'Control room, on',
      'Pilot station, off',
      'Engine room, on',
      'Maintenance, off',
      'Mining room, off',
      'Damage control, off',
    ])
  })

  it('should leave every lamp dark before any room is ready', () => {
    const wrapper = mount(LoadingScreen, {
      props: {
        ready: [],
      },
    })

    expect(wrapper.findAll('.indicator-lamp.is-on')).toHaveLength(0)
    expect(wrapper.findAll('.indicator-lamp')).toHaveLength(6)
  })
})
