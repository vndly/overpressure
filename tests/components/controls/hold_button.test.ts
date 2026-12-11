import {describe, it, expect} from 'vitest'
import {defineComponent, h} from 'vue'
import {mount} from '@vue/test-utils'
import HoldButton from '@/components/controls/hold_button.vue'

/**
 * Mounts a hold button with any props given
 */
function mountButton(props: Record<string, unknown> = {}) {
  return mount(HoldButton, {
    props: {
      label: 'Blow ballast',
      ...props,
    },
  })
}

/**
 * Returns how many times an event was sent
 */
function count(wrapper: ReturnType<typeof mountButton>, name: 'hold-start' | 'hold-end'): number {
  return wrapper.emitted(name)?.length ?? 0
}

describe('HoldButton', () => {
  it('should hold from pointer down to pointer up', async () => {
    const wrapper = mountButton()
    const button = wrapper.get('button')

    await button.trigger('pointerdown', {
      pointerId: 1,
    })
    expect(count(wrapper, 'hold-start')).toBe(1)
    expect(count(wrapper, 'hold-end')).toBe(0)
    expect(button.attributes('aria-pressed')).toBe('true')
    expect(wrapper.classes()).toContain('is-held')
    expect(button.element.hasPointerCapture(1)).toBe(true)

    await button.trigger('pointerup', {
      pointerId: 1,
    })
    expect(count(wrapper, 'hold-end')).toBe(1)
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(wrapper.classes()).not.toContain('is-held')
  })

  it('should end a pointer hold when the pointer is cancelled', async () => {
    const wrapper = mountButton()
    const button = wrapper.get('button')

    await button.trigger('pointerdown', {
      pointerId: 1,
    })
    await button.trigger('pointercancel', {
      pointerId: 1,
    })

    expect(count(wrapper, 'hold-end')).toBe(1)
  })

  it('should end a pointer hold when the pointer loses its capture, but only once', async () => {
    const wrapper = mountButton()
    const button = wrapper.get('button')

    await button.trigger('pointerdown', {
      pointerId: 1,
    })
    await button.trigger('pointerup', {
      pointerId: 1,
    })
    await button.trigger('lostpointercapture', {
      pointerId: 1,
    })

    expect(count(wrapper, 'hold-end')).toBe(1)
  })

  it('should ignore the release of a pointer that is not holding it', async () => {
    const wrapper = mountButton()
    const button = wrapper.get('button')

    await button.trigger('pointerup', {
      pointerId: 1,
    })
    await button.trigger('pointerdown', {
      pointerId: 1,
    })
    await button.trigger('pointerup', {
      pointerId: 2,
    })

    expect(count(wrapper, 'hold-start')).toBe(1)
    expect(count(wrapper, 'hold-end')).toBe(0)
  })

  it('should ignore presses with buttons other than the primary one', async () => {
    const wrapper = mountButton()

    await wrapper.get('button').trigger('pointerdown', {
      pointerId: 1,
      button: 2,
    })

    expect(count(wrapper, 'hold-start')).toBe(0)
  })

  it('should hold while Space is down, ignoring its auto-repeat', async () => {
    const wrapper = mountButton()
    const button = wrapper.get('button')

    await button.trigger('keydown', {
      key: ' ',
    })
    await button.trigger('keydown', {
      key: ' ',
      repeat: true,
    })
    await button.trigger('keydown', {
      key: ' ',
      repeat: true,
    })
    expect(count(wrapper, 'hold-start')).toBe(1)

    await button.trigger('keyup', {
      key: ' ',
    })
    expect(count(wrapper, 'hold-end')).toBe(1)
  })

  it('should hold while Enter is down', async () => {
    const wrapper = mountButton()
    const button = wrapper.get('button')

    await button.trigger('keydown', {
      key: 'Enter',
    })
    await button.trigger('keyup', {
      key: 'Enter',
    })

    expect(count(wrapper, 'hold-start')).toBe(1)
    expect(count(wrapper, 'hold-end')).toBe(1)
  })

  it('should not let a key release end a hold the pointer started', async () => {
    const wrapper = mountButton()
    const button = wrapper.get('button')

    await button.trigger('pointerdown', {
      pointerId: 1,
    })
    await button.trigger('keyup', {
      key: ' ',
    })

    expect(count(wrapper, 'hold-end')).toBe(0)
  })

  it('should end a hold when it loses focus', async () => {
    const wrapper = mountButton()
    const button = wrapper.get('button')

    await button.trigger('keydown', {
      key: ' ',
    })
    await button.trigger('blur')
    await button.trigger('keyup', {
      key: ' ',
    })

    expect(count(wrapper, 'hold-start')).toBe(1)
    expect(count(wrapper, 'hold-end')).toBe(1)
  })

  it('should send nothing when it loses focus without being held', async () => {
    const wrapper = mountButton()

    await wrapper.get('button').trigger('blur')

    expect(count(wrapper, 'hold-start')).toBe(0)
    expect(count(wrapper, 'hold-end')).toBe(0)
  })

  it('should end a hold when it becomes disabled mid-hold', async () => {
    const wrapper = mountButton()

    await wrapper.get('button').trigger('pointerdown', {
      pointerId: 1,
    })
    await wrapper.setProps({
      disabled: true,
    })

    expect(count(wrapper, 'hold-end')).toBe(1)
    expect(wrapper.get('button').attributes('aria-pressed')).toBe('false')
  })

  it('should end a hold when it is taken away mid-hold', async () => {
    const wrapper = mountButton()

    await wrapper.get('button').trigger('pointerdown', {
      pointerId: 1,
    })
    const emitted = wrapper.emitted()
    wrapper.unmount()

    expect(emitted['hold-end']).toHaveLength(1)
  })

  it('should not hold while disabled', async () => {
    const wrapper = mountButton({
      disabled: true,
    })
    const button = wrapper.get('button')

    await button.trigger('pointerdown', {
      pointerId: 1,
    })
    await button.trigger('keydown', {
      key: ' ',
    })

    expect(count(wrapper, 'hold-start')).toBe(0)
    expect(button.attributes('disabled')).toBeDefined()
  })

  it('should show a job a crewmate holds pushed in and lit, with their name plate, and not take a press', async () => {
    const wrapper = mountButton({
      heldBy: {
        member: 2,
        name: 'Ana',
      },
    })
    const button = wrapper.get('button')

    await button.trigger('pointerdown', {
      pointerId: 1,
      button: 0,
    })
    await button.trigger('keydown', {
      key: ' ',
    })

    expect(count(wrapper, 'hold-start')).toBe(0)
    expect(wrapper.classes()).toEqual(expect.arrayContaining([
      'is-held',
      'is-lit',
    ]))
    expect(wrapper.classes()).not.toContain('is-disabled')
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('aria-label')).toBe('Blow ballast')
    expect(wrapper.get('.hold-button-holder').text()).toBe('Ana')
    expect(wrapper.get('.hold-button-holder').attributes('style')).toContain('--color-wire-violet')
  })

  it('should show a crewmate\'s hold lit at full brightness, though the job is dead for the player, and still refuse a press', async () => {
    const wrapper = mountButton({
      disabled: true,
      heldBy: {
        member: 1,
        name: 'Ana',
      },
    })
    const button = wrapper.get('button')

    await button.trigger('keydown', {
      key: ' ',
    })

    expect(count(wrapper, 'hold-start')).toBe(0)
    expect(wrapper.classes()).not.toContain('is-disabled')
    expect(button.attributes('aria-disabled')).toBe('true')

    await wrapper.setProps({
      heldBy: null,
    })
    expect(wrapper.classes()).toContain('is-disabled')
    expect(button.attributes('disabled')).toBeDefined()
  })

  it('should take presses again once the crewmate lets go', async () => {
    const wrapper = mountButton({
      heldBy: {
        member: 1,
        name: 'Ana',
      },
    })

    await wrapper.setProps({
      heldBy: null,
    })
    await wrapper.get('button').trigger('pointerdown', {
      pointerId: 1,
      button: 0,
    })

    expect(count(wrapper, 'hold-start')).toBe(1)
    expect(wrapper.find('.hold-button-holder').exists()).toBe(false)
    expect(wrapper.get('button').attributes('aria-disabled')).toBeUndefined()
  })

  it('should light its lens while lit', async () => {
    const wrapper = mountButton()
    expect(wrapper.classes()).not.toContain('is-lit')

    await wrapper.setProps({
      lit: true,
    })

    expect(wrapper.classes()).toContain('is-lit')
  })

  it('should give each button its own glow, so two buttons on a screen never share one', () => {
    const screen = mount(defineComponent({
      setup: function () {
        return () => h('div', [
          h(HoldButton, {
            label: 'Blow ballast',
          }),
          h(HoldButton, {
            label: 'Flood tanks',
          }),
        ])
      },
    }))
    const buttons = screen.findAllComponents(HoldButton)
    /**
     * The ids a button's drawing defines, and the ids it points at.
     * @param index Which button.
     */
    const ids = (index: number) => {
      const button = buttons[index]
      if (button === undefined) {
        throw new Error(`No button ${index}`)
      }
      return {
        defined: button.findAll('[id]').map((node) => node.attributes('id')),
        used: button.findAll('[fill^="url(#"], [filter^="url(#"]').map((node) => (node.attributes('fill') ?? node.attributes('filter'))?.slice(5, -1)),
      }
    }

    const first = ids(0)
    const second = ids(1)

    expect(first.defined).toHaveLength(2)
    expect([...first.used].sort()).toEqual([...first.defined].sort())
    expect(second.defined.some((id) => first.defined.includes(id))).toBe(false)
  })

  it('should be named by its label and show it on a plate', () => {
    const wrapper = mountButton()

    expect(wrapper.get('button').attributes('aria-label')).toBe('Blow ballast')
    expect(wrapper.get('.label-plate').text()).toBe('Blow ballast')
  })

  it('should engrave a shorter plate when given one, still named in full for assistive technology', () => {
    const wrapper = mountButton({
      label: 'Dump gold',
      plate: 'Dump',
    })

    expect(wrapper.get('button').attributes('aria-label')).toBe('Dump gold')
    expect(wrapper.get('.label-plate').text()).toBe('Dump')
  })

  it('should show no plate when bare, but still be named for assistive technology', () => {
    const wrapper = mountButton({
      bare: true,
    })

    expect(wrapper.get('button').attributes('aria-label')).toBe('Blow ballast')
    expect(wrapper.find('.label-plate').exists()).toBe(false)
    expect(wrapper.text()).toBe('')
  })
})
