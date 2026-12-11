import {describe, it, expect} from 'vitest'
import {mount, type VueWrapper} from '@vue/test-utils'
import {ref} from 'vue'
import CodeField from '@/components/crew/code_field.vue'

/**
 * Mounts the field on a code held by the test.
 * @param initial The code at first.
 */
function mountField(initial = '') {
  const code = ref(initial)
  const wrapper = mount(CodeField, {
    props: {
      label: 'Crew code',
      'modelValue': code.value,
      'onUpdate:modelValue': (value: string) => {
        code.value = value
        void wrapper.setProps({
          modelValue: value,
        })
      },
    },
  })
  return {
    wrapper: wrapper,
    code: code,
  }
}

/**
 * What each cell shows.
 * @param wrapper The mounted field.
 */
function cells(wrapper: VueWrapper): string[] {
  return wrapper.findAll('.code-field-cell').map((cell) => cell.text())
}

describe('CodeField', () => {
  it('should be a text field named by its label, with a cell per character of a code', () => {
    const {
      wrapper,
    } = mountField()

    expect(wrapper.get('input').attributes('aria-label')).toBe('Crew code')
    expect(cells(wrapper)).toEqual([
      '',
      '',
      '',
      '',
    ])
  })

  it.each([
    [
      'hf7m',
      'HF7M',
    ],
    [
      'hf 7m',
      'HF7M',
    ],
    [
      'HF7MX',
      'HF7M',
    ],
    [
      ' k ',
      'K',
    ],
  ])('should keep "%s" as "%s", in the field and its cells', async (typed, kept) => {
    const {
      wrapper,
      code,
    } = mountField()
    const input = wrapper.get('input')

    await input.setValue(typed)

    expect(code.value).toBe(kept)
    expect((input.element as HTMLInputElement).value).toBe(kept)
    expect(cells(wrapper).join('')).toBe(kept)
  })

  it('should blink the cell the next character goes in while the field has the keyboard, and none once it is full', async () => {
    const {
      wrapper,
    } = mountField()
    const input = wrapper.get('input')
    expect(wrapper.find('.is-caret').exists()).toBe(false)

    await input.trigger('focus')
    await input.setValue('HF')
    expect(wrapper.findAll('.code-field-cell').findIndex((cell) => cell.classes('is-caret'))).toBe(2)
    expect(wrapper.get('.code-field').classes('is-focused')).toBe(true)

    await input.setValue('HF7M')
    expect(wrapper.find('.is-caret').exists()).toBe(false)

    await input.trigger('blur')
    expect(wrapper.get('.code-field').classes('is-focused')).toBe(false)
  })
})
