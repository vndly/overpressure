import {describe, it, expect} from 'vitest'
import {mount} from '@vue/test-utils'
import CrewSearchScope from '@/components/crew/crew_search_scope.vue'

describe('CrewSearchScope', () => {
  it('should draw a sweep and an echo, hidden from assistive technology', () => {
    const wrapper = mount(CrewSearchScope)

    expect(wrapper.attributes('aria-hidden')).toBe('true')
    expect(wrapper.find('.crew-search-scope-sweep').exists()).toBe(true)
    expect(wrapper.find('.crew-search-scope-echo').exists()).toBe(true)
    wrapper.unmount()
  })
})
