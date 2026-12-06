import {describe, it, expect} from 'vitest'
import {mount} from '@vue/test-utils'
import PingButton from '@/components/controls/ping_button.vue'

/**
 * Mounts a ping button, ready unless the props say otherwise.
 * @param props The props to set over a ready button with a 4 s wait.
 */
function mountButton(props: Record<string, unknown> = {}) {
  return mount(PingButton, {
    props: {
      ready: true,
      cooldown: 0,
      cooldownSeconds: 4,
      ...props,
    },
  })
}

/**
 * Which lamps round the cap are lit, clockwise from twelve o'clock.
 * @param wrapper The mounted button.
 */
function litLamps(wrapper: ReturnType<typeof mountButton>): boolean[] {
  return wrapper.findAll('.ping-button-lamp').map((lamp) => lamp.classes().includes('is-lit'))
}

describe('PingButton', () => {
  it('should be a button named Ping, with no word on it', () => {
    const wrapper = mountButton()
    const button = wrapper.get('button')

    expect(button.attributes('aria-label')).toBe('Ping')
    expect(button.text()).toBe('')
  })

  it('should light all twelve lamps while ready, and send a press when clicked', async () => {
    const wrapper = mountButton()

    expect(litLamps(wrapper)).toEqual(Array.from({
      length: 12,
    }, () => true))
    expect(wrapper.get('button').attributes('disabled')).toBeUndefined()

    await wrapper.get('button').trigger('click')

    expect(wrapper.emitted('press')).toHaveLength(1)
  })

  it('should relight its lamps one by one, clockwise, through the wait', () => {
    expect(litLamps(mountButton({
      ready: false,
      cooldown: 4,
    })).filter((lit) => lit)).toHaveLength(0)

    const quarterWay = litLamps(mountButton({
      ready: false,
      cooldown: 3,
    }))
    expect(quarterWay.slice(0, 3)).toEqual([
      true,
      true,
      true,
    ])
    expect(quarterWay.slice(3).some((lit) => lit)).toBe(false)

    expect(litLamps(mountButton({
      ready: false,
      cooldown: 0.1,
    })).filter((lit) => lit)).toHaveLength(11)
  })

  it('should stay dark and disabled when it can\'t ping and no wait is running', async () => {
    const wrapper = mountButton({
      ready: false,
    })

    expect(litLamps(wrapper).some((lit) => lit)).toBe(false)
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()

    await wrapper.get('button').trigger('click')

    expect(wrapper.emitted('press')).toBeUndefined()
  })

  it('should sink while a pointer presses it and spring back when it lets go, leaves or is cancelled', async () => {
    const wrapper = mountButton()
    const button = wrapper.get('button')

    for (const letGo of [
      'pointerup',
      'pointerleave',
      'pointercancel',
    ]) {
      await button.trigger('pointerdown', {
        button: 0,
      })
      expect(button.classes()).toContain('is-down')

      await button.trigger(letGo)
      expect(button.classes()).not.toContain('is-down')
    }
  })

  it('should not sink while it can\'t ping', async () => {
    const wrapper = mountButton({
      ready: false,
      cooldown: 2,
    })

    await wrapper.get('button').trigger('pointerdown', {
      button: 0,
    })

    expect(wrapper.get('button').classes()).not.toContain('is-down')
  })
})
