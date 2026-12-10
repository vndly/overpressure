import {describe, it, expect, vi, afterEach, beforeEach} from 'vitest'
import {enableAutoUnmount, flushPromises, mount, type VueWrapper} from '@vue/test-utils'
import App from '@/app.vue'
import ControlRoom from '@/components/rooms/control_room.vue'
import GameScreen from '@/components/screens/game_screen.vue'
import HomeScreen from '@/components/screens/home_screen.vue'
import NameScreen from '@/components/screens/name_screen.vue'
import router from '@/router'
import {loadPlayerName, playerName, savePlayerName} from '@/settings/player_name'

/**
 * Finds a button by its text.
 * @param wrapper The mounted app.
 * @param text What the button says.
 */
function button(wrapper: VueWrapper, text: string) {
  const found = wrapper.findAll('button').find((candidate) => candidate.text() === text)
  if (found === undefined) {
    throw new Error(`No button saying ${text}`)
  }
  return found
}

describe('App', () => {
  // Every app shares the one router, so one left mounted would follow the next test's navigation and hold it up
  enableAutoUnmount(afterEach)

  beforeEach(() => {
    window.localStorage.clear()
    loadPlayerName()
    savePlayerName('Ada')
  })

  afterEach(() => {
    vi.restoreAllMocks()
    window.localStorage.clear()
    loadPlayerName()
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
    expect(homeScreen.get('main').element.childElementCount).toBe(4)
    expect(homeScreen.get('h1').text()).toBe('Under Pressure')
    expect(homeScreen.get('p').text()).toBe('Kestrel trench')
    expect(homeScreen.get('a').text()).toBe('Start mission')
    expect(homeScreen.get('a').attributes('href')).toBe('/play')
    expect(homeScreen.get('main button').text()).toBe('Settings')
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

  describe('name screen', () => {
    beforeEach(() => {
      window.localStorage.clear()
      loadPlayerName()
    })

    it('should stand in for the home screen and the mission until the player gives a name', async () => {
      for (const address of [
        '/',
        '/play',
      ]) {
        await router.push(address)
        const wrapper = mount(App, {
          global: {
            plugins: [router],
          },
        })
        await flushPromises()

        expect(wrapper.findComponent(NameScreen).exists()).toBe(true)
        expect(wrapper.findComponent(HomeScreen).exists()).toBe(false)
        expect(wrapper.findComponent(GameScreen).exists()).toBe(false)
        expect(wrapper.get('h1').text()).toBe('Under Pressure')
        expect(button(wrapper, 'Continue').attributes('disabled')).toBeDefined()
        wrapper.unmount()
      }
    })

    it('should lay the home screen\'s photograph behind the name screen too', async () => {
      await router.push('/')
      const wrapper = mount(App, {
        global: {
          plugins: [router],
        },
      })
      await flushPromises()

      expect(wrapper.findComponent(NameScreen).classes()).toContain('photo-screen')
      await wrapper.get('input').setValue('Ada Lovelace')
      await wrapper.get('form').trigger('submit')
      expect(wrapper.findComponent(HomeScreen).classes()).toContain('photo-screen')
      wrapper.unmount()
    })

    it('should go on to the screen asked for once a name is given, and not ask again', async () => {
      await router.push('/?crew=3')
      const wrapper = mount(App, {
        global: {
          plugins: [router],
        },
      })
      await flushPromises()

      await wrapper.get('input').setValue('Ada Lovelace')
      await wrapper.get('form').trigger('submit')

      expect(playerName.value).toBe('Ada Lovelace')
      expect(wrapper.findComponent(NameScreen).exists()).toBe(false)
      expect(wrapper.text()).toContain('balanced for a crew of 3')
      wrapper.unmount()

      loadPlayerName()
      const reopened = mount(App, {
        global: {
          plugins: [router],
        },
      })
      await flushPromises()
      expect(reopened.findComponent(HomeScreen).exists()).toBe(true)
      reopened.unmount()
    })
  })

  describe('settings', () => {
    it('should open from the home screen with the keyboard in the name field, putting the screen behind out of reach', async () => {
      await router.push('/')
      const wrapper = mount(App, {
        global: {
          plugins: [router],
        },
        attachTo: document.body,
      })
      await flushPromises()

      await button(wrapper, 'Settings').trigger('click')

      expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
      expect(wrapper.get('main').attributes('inert')).toBeDefined()
      expect(document.activeElement).toBe(wrapper.get('[role="dialog"] input').element)
      wrapper.unmount()
    })

    it('should change the name, then hand the keyboard back to the Settings button', async () => {
      await router.push('/')
      const wrapper = mount(App, {
        global: {
          plugins: [router],
        },
        attachTo: document.body,
      })
      await flushPromises()

      await button(wrapper, 'Settings').trigger('click')
      await wrapper.get('[role="dialog"] input').setValue('Grace')
      await wrapper.get('[role="dialog"] form').trigger('submit')
      await flushPromises()

      expect(playerName.value).toBe('Grace')
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
      expect(wrapper.get('main').attributes('inert')).toBeUndefined()
      expect(document.activeElement).toBe(button(wrapper, 'Settings').element)
      wrapper.unmount()
    })

    it('should keep the old name on Cancel', async () => {
      await router.push('/')
      const wrapper = mount(App, {
        global: {
          plugins: [router],
        },
      })
      await flushPromises()

      await button(wrapper, 'Settings').trigger('click')
      await wrapper.get('[role="dialog"] input').setValue('Grace')
      await button(wrapper, 'Cancel').trigger('click')
      await flushPromises()

      expect(playerName.value).toBe('Ada')
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
      wrapper.unmount()
    })
  })
})
