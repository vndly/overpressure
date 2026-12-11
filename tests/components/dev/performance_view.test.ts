import {describe, it, expect, afterEach} from 'vitest'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import PerformanceView from '@/components/dev/performance_view.vue'

enableAutoUnmount(afterEach)

afterEach(() => {
  Reflect.deleteProperty(performance, 'memory')
})

/**
 * Makes the browser tell the heap's size, as Chromium does.
 * @param used Bytes the page takes now.
 * @param limit The most bytes the page may take.
 */
function stubHeap(used: number, limit: number): void {
  Object.defineProperty(performance, 'memory', {
    value: {
      usedJSHeapSize: used,
      jsHeapSizeLimit: limit,
    },
    configurable: true,
  })
}

describe('PerformanceView', () => {
  it('should show placeholders before the first sample', () => {
    const wrapper = mount(PerformanceView)

    expect(wrapper.text()).toContain('FPS --')
    expect(wrapper.text()).toContain('Frame --')
    expect(wrapper.text()).toContain('Step --')
  })

  it('should show a sample\'s frame rate, time between frames and step time', () => {
    const wrapper = mount(PerformanceView)

    wrapper.vm.show({
      framesPerSecond: 59.6,
      interval: 16.78,
      step: 0.123,
    })

    expect(wrapper.text()).toContain('FPS 60')
    expect(wrapper.text()).toContain('Frame 16.8 ms')
    expect(wrapper.text()).toContain('Step 0.12 ms')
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

    expect(wrapper.text()).toContain('Step 0.50 ms')
  })

  it('should lay the frame rate and heap on the first line, the frame and step times on the second, in two columns', () => {
    stubHeap(20 * 1024 * 1024, 4.1 * 1024 * 1024 * 1024)
    const wrapper = mount(PerformanceView)

    wrapper.vm.show({
      framesPerSecond: 60,
      interval: 16.7,
      step: 0.36,
    })

    expect(wrapper.get('pre').element.textContent).toBe([
      'FPS 60         Heap 20MB/4.1GB',
      'Frame 16.7 ms  Step 0.36 ms',
    ].join('\n'))
  })

  it('should keep a space between the columns for the longest frame time', () => {
    stubHeap(20 * 1024 * 1024, 4.1 * 1024 * 1024 * 1024)
    const wrapper = mount(PerformanceView)

    wrapper.vm.show({
      framesPerSecond: 1,
      interval: 1000,
      step: 0.36,
    })

    expect(wrapper.get('pre').element.textContent).toContain('Frame 1000.0 ms Step 0.36 ms')
  })

  it('should leave the heap out where the browser doesn\'t tell it', () => {
    const wrapper = mount(PerformanceView)

    wrapper.vm.show({
      framesPerSecond: 60,
      interval: 16.7,
      step: 0.36,
    })

    expect(wrapper.get('pre').element.textContent).toBe([
      'FPS 60',
      'Frame 16.7 ms  Step 0.36 ms',
    ].join('\n'))
  })

  it('should ask for the dev drawer from a button drawn with a bug and no words, left of the readout in one housing', async () => {
    const wrapper = mount(PerformanceView)
    const devTools = wrapper.get('button[aria-label="Dev tools"]')
    expect(devTools.element.parentElement).toBe(wrapper.element)
    expect(devTools.text()).toBe('')
    expect(devTools.attributes('title')).toBe('Dev tools')
    expect(devTools.find('svg').exists()).toBe(true)
    expect(devTools.element.nextElementSibling).toBe(wrapper.get('pre').element)

    await devTools.trigger('click')

    expect(wrapper.emitted('toggle-dev')).toHaveLength(1)
  })

  it('should stay out of screen readers', () => {
    const wrapper = mount(PerformanceView)

    expect(wrapper.get('pre').attributes('aria-hidden')).toBe('true')
  })
})
