import {describe, it, expect, vi, afterEach} from 'vitest'
import {flushPromises, mount} from '@vue/test-utils'
import App from '@/app.vue'
import HomeScreen from '@/components/screens/home_screen.vue'
import router from '@/router'

describe('App', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should open on a home screen that shows the app name as its heading', async () => {
    await router.push('/')
    const wrapper = mount(App, {
      global: {
        plugins: [router],
      },
    })
    await flushPromises()

    const homeScreen = wrapper.findComponent(HomeScreen)
    expect(homeScreen.exists()).toBe(true)
    expect(homeScreen.element.childElementCount).toBe(1)
    expect(homeScreen.get('h1').text()).toBe('Overpressure')
    expect(homeScreen.text()).toBe('Overpressure')
  })

  it('should open the home screen at an unknown address without warnings', async () => {
    const consoleWarn = vi.spyOn(console, 'warn')

    await router.push('/nowhere')
    const wrapper = mount(App, {
      global: {
        plugins: [router],
      },
    })
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/')
    expect(wrapper.findComponent(HomeScreen).exists()).toBe(true)
    expect(consoleWarn).not.toHaveBeenCalled()
  })
})
