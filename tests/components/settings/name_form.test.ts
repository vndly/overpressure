import {describe, it, expect, afterEach} from 'vitest'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import NameForm from '@/components/settings/name_form.vue'

/**
 * Mounts the form on the page, so it can take the keyboard.
 * @param initialName What the field holds at first.
 */
function mountForm(initialName?: string) {
  return mount(NameForm, {
    props: {
      label: 'What\'s your name?',
      submitLabel: 'Continue',
      initialName: initialName,
    },
    slots: {
      default: '<button type="button">Cancel</button>',
    },
    attachTo: document.body,
  })
}

describe('NameForm', () => {
  enableAutoUnmount(afterEach)

  it('should label the field and take at most 20 characters', () => {
    const wrapper = mountForm()
    const input = wrapper.get('input')

    expect(wrapper.get(`label[for="${input.attributes('id')}"]`).text()).toBe('What\'s your name?')
    expect(input.attributes('maxlength')).toBe('20')
  })

  it('should put the keyboard in the empty field at once', () => {
    const wrapper = mountForm()

    expect(document.activeElement).toBe(wrapper.get('input').element)
  })

  it('should start from a given name, selected so typing replaces it', () => {
    const wrapper = mountForm('Ada')
    const input = wrapper.get('input').element

    expect(input.value).toBe('Ada')
    expect(document.activeElement).toBe(input)
    expect(input.selectionStart).toBe(0)
    expect(input.selectionEnd).toBe(3)
  })

  it('should not go on while the field holds nothing but spaces, and say why next to it', async () => {
    const wrapper = mountForm()
    const continueButton = wrapper.get('button[type="submit"]')
    expect(continueButton.text()).toBe('Continue')
    expect(continueButton.attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('Type a name first')
    const note = wrapper.get('.name-form-note')
    expect(wrapper.get('input').attributes('aria-describedby')).toBe(note.attributes('id'))

    await wrapper.get('input').setValue('   ')
    expect(continueButton.attributes('disabled')).toBeDefined()

    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('save')).toBeUndefined()
  })

  it('should hand on the name, trimmed, once one is typed', async () => {
    const wrapper = mountForm()

    await wrapper.get('input').setValue('  Ada Lovelace ')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.text()).not.toContain('Type a name first')
    expect(wrapper.get('input').attributes('aria-describedby')).toBeUndefined()

    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('save')).toEqual([['Ada Lovelace']])
  })

  it('should put buttons it is given beside its own', () => {
    const wrapper = mountForm()

    expect(wrapper.get('.name-form-actions').findAll('button').map((button) => button.text())).toEqual([
      'Continue',
      'Cancel',
    ])
  })
})
