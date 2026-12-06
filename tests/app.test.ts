import {describe, it, expect, vi, afterEach} from 'vitest'
import {flushPromises, mount} from '@vue/test-utils'
import App from '@/app.vue'
import ControlRoom from '@/components/rooms/control_room.vue'
import GameScreen from '@/components/screens/game_screen.vue'
import HomeScreen from '@/components/screens/home_screen.vue'
import router from '@/router'

describe('App', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should open on a home screen with the app name as its heading and a start button', async () => {
    await router.push('/')
    const wrapper = mount(App, {
      global: {
        plugins: [router],
      },
    })
    await flushPromises()

    const homeScreen = wrapper.findComponent(HomeScreen)
    expect(homeScreen.exists()).toBe(true)
    expect(homeScreen.element.childElementCount).toBe(3)
    expect(homeScreen.get('h1').text()).toBe('Overpressure')
    expect(homeScreen.get('p').text()).toBe('Kestrel trench')
    expect(homeScreen.get('a').text()).toBe('Start mission')
    expect(homeScreen.get('a').attributes('href')).toBe('/play')
  })

  it('should carry a bigger crew from the address to the start button', async () => {
    await router.push('/?crew=3')
    const wrapper = mount(App, {
      global: {
        plugins: [router],
      },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('balanced for a crew of 3')
    expect(wrapper.get('a').attributes('href')).toBe('/play?crew=3')
  })

  it('should start the mission in the control room when the start button is pressed', async () => {
    await router.push('/')
    const wrapper = mount(App, {
      global: {
        plugins: [router],
      },
      attachTo: document.body,
    })
    await flushPromises()

    await wrapper.get('a').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('play')
    expect(wrapper.findComponent(GameScreen).exists()).toBe(true)
    expect(wrapper.findComponent(ControlRoom).exists()).toBe(true)
    wrapper.unmount()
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
