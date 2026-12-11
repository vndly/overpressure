import {describe, it, expect, afterEach, beforeEach} from 'vitest'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import TweakDialog from '@/components/settings/tweak_dialog.vue'
import {STANDARD_TWEAKS} from '@/game/mission_tweaks'
import {crewTweaks, loadCrewTweaks, saveCrewTweaks} from '@/settings/crew_tweaks'

/**
 * Mounts the dialog on the page, so it can take the keyboard.
 */
function mountDialog() {
  return mount(TweakDialog, {
    attachTo: document.body,
  })
}

/**
 * Finds a button by its text.
 * @param wrapper The mounted dialog.
 * @param text What the button says.
 */
function button(wrapper: ReturnType<typeof mountDialog>, text: string) {
  const found = wrapper.findAll('button').find((candidate) => candidate.text() === text)
  if (found === undefined) {
    throw new Error(`No button saying ${text}`)
  }
  return found
}

/**
 * Each fader's name and the value it reads.
 * @param wrapper The mounted dialog.
 */
function readings(wrapper: ReturnType<typeof mountDialog>): string[] {
  return wrapper.findAll('.tweak-fader').map((fader) => `${fader.get('label').text()} ${fader.get('output').text()}`)
}

describe('TweakDialog', () => {
  enableAutoUnmount(afterEach)

  beforeEach(() => {
    window.localStorage.clear()
    loadCrewTweaks()
  })

  afterEach(() => {
    window.localStorage.clear()
    loadCrewTweaks()
  })

  it('should be a dialog named Tweak, a fader per tweak reading the tweaks set, its keyboard on the first', () => {
    saveCrewTweaks({
      ...STANDARD_TWEAKS,
      difficulty: 30,
      hold: 150,
    })
    const wrapper = mountDialog()
    const dialog = wrapper.get('[role="dialog"]')

    expect(dialog.attributes('aria-modal')).toBe('true')
    expect(wrapper.get(`#${dialog.attributes('aria-labelledby')}`).text()).toBe('Tweak')
    expect(readings(wrapper)).toEqual([
      'Difficulty +30',
      'Fuel 100%',
      'Battery 100%',
      'Hold 150%',
    ])
    const difficulty = wrapper.get<HTMLInputElement>('#tweak-difficulty')
    expect(difficulty.element.value).toBe('30')
    expect(difficulty.attributes('aria-valuetext')).toBe('+30')
    expect(document.activeElement).toBe(difficulty.element)
  })

  it('should keep a fader\'s new value at once, for the next crew', async () => {
    const wrapper = mountDialog()

    await wrapper.get('#tweak-fuel').setValue('150')

    expect(crewTweaks.value.fuel).toBe(150)
    expect(readings(wrapper)[1]).toBe('Fuel 150%')
    loadCrewTweaks()
    expect(crewTweaks.value.fuel).toBe(150)
  })

  it('should put every tweak back to the standard on Reset, which does nothing while they are', async () => {
    const wrapper = mountDialog()
    expect(button(wrapper, 'Reset').attributes('disabled')).toBeDefined()

    await wrapper.get('#tweak-difficulty').setValue('-40')
    await wrapper.get('#tweak-battery').setValue('60')
    expect(button(wrapper, 'Reset').attributes('disabled')).toBeUndefined()
    await button(wrapper, 'Reset').trigger('click')

    expect(crewTweaks.value).toEqual(STANDARD_TWEAKS)
    expect(button(wrapper, 'Reset').attributes('disabled')).toBeDefined()
  })

  it('should close on Done, and on Escape wherever the keyboard is', async () => {
    const wrapper = mountDialog()

    await button(wrapper, 'Done').trigger('click')
    window.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Escape',
    }))

    expect(wrapper.emitted('close')).toHaveLength(2)
  })
})
