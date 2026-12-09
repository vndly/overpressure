import {describe, it, expect, afterEach} from 'vitest'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import PerformanceView from '@/components/dev/performance_view.vue'

enableAutoUnmount(afterEach)

describe('PerformanceView', () => {
  it('should show placeholders before the first sample', () => {
    const wrapper = mount(PerformanceView)

    expect(wrapper.text()).toContain('FPS   --')
    expect(wrapper.text()).toContain('Frame --')
    expect(wrapper.text()).toContain('Step  --')
  })

  it('should show a sample\'s frame rate, time between frames and step time', () => {
    const wrapper = mount(PerformanceView)

    wrapper.vm.show({
      framesPerSecond: 59.6,
      interval: 16.78,
      step: 0.123,
    })

    expect(wrapper.text()).toContain('FPS   60')
    expect(wrapper.text()).toContain('Frame 16.8 ms')
    expect(wrapper.text()).toContain('Step  0.12 ms')
  })

  it('should keep the last step time shown while the mission waits and no step runs', () => {
    const wrapper = mount(PerformanceView)

    wrapper.vm.show({
      framesPerSecond: 60,
      interval: 16.7,
      step: 0.5,
    })
    wrapper.vm.show({
      framesPerSecond: 60,
      interval: 16.7,
      step: null,
    })

    expect(wrapper.text()).toContain('Step  0.50 ms')
  })

  it('should stay out of screen readers', () => {
    const wrapper = mount(PerformanceView)

    expect(wrapper.get('pre').attributes('aria-hidden')).toBe('true')
  })
})
