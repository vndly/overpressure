import {describe, it, expect, vi, afterEach, beforeEach} from 'vitest'
import {flushPromises, mount, type VueWrapper} from '@vue/test-utils'
import App from '@/app.vue'
import MissionReport from '@/components/hud/mission_report.vue'
import RoomStrip from '@/components/hud/room_strip.vue'
import ControlRoom from '@/components/rooms/control_room.vue'
import EngineRoom from '@/components/rooms/engine_room.vue'
import MaintenanceRoom from '@/components/rooms/maintenance_room.vue'
import GameScreen from '@/components/screens/game_screen.vue'
import HomeScreen from '@/components/screens/home_screen.vue'
import type {Mission} from '@/game/mission'
import router from '@/router'
import {loadPlayerName, savePlayerName} from '@/settings/player_name'

let mounted: VueWrapper | null = null // the app under test, unmounted after each test

/**
 * Opens the mission in the whole app, its frames run by the fake clock.
 * @param query The address's query, such as '?crew=3'.
 */
async function openMission(query = '') {
  await router.push(`/play${query}`)
  const wrapper = mount(App, {
    global: {
      plugins: [router],
    },
  })
  mounted = wrapper
  await flushPromises()
  return wrapper
}

/**
 * The mission being played, as the screen hands it to its room strip.
 * @param wrapper The mounted app.
 */
function missionOf(wrapper: VueWrapper): Mission {
  return wrapper.getComponent(RoomStrip).props('mission')
}

/**
 * Presses a key anywhere on the page.
 * @param key The key.
 * @param options Modifiers and the like.
 */
async function press(key: string, options: KeyboardEventInit = {}): Promise<void> {
  window.dispatchEvent(new KeyboardEvent('keydown', {
    ...options,
    key: key,
  }))
  await flushPromises()
}

/**
 * Sends the tab into the background for a moment, as switching to another tab does.
 */
async function hideTab(): Promise<void> {
  Object.defineProperty(document, 'hidden', {
    value: true,
    configurable: true,
  })
  try {
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
  } finally {
    Reflect.deleteProperty(document, 'hidden')
  }
}

/**
 * Lets real time pass, running every animation frame in it.
 * @param milliseconds How long.
 */
async function wait(milliseconds: number): Promise<void> {
  vi.advanceTimersByTime(milliseconds)
  await flushPromises()
}

/**
 * The Paused dialog, which may not be open.
 * @param wrapper The mounted app.
 */
function pausedDialog(wrapper: VueWrapper) {
  return wrapper.find('[role="dialog"][aria-labelledby="game-paused-title"]')
}

/**
 * Finds a button by its text or, failing that, its accessible label.
 * @param wrapper The mounted app.
 * @param name What the button says or is labelled.
 */
function button(wrapper: VueWrapper, name: string) {
  const found = wrapper.findAll('button').find((candidate) => candidate.text() === name || candidate.attributes('aria-label') === name)
  if (found === undefined) {
    throw new Error(`No button named ${name}`)
  }
  return found
}

/**
 * The text of the mission clock.
 * @param wrapper The mounted app.
 */
function clock(wrapper: VueWrapper): string {
  return wrapper.get('[aria-label="Mission time"]').text()
}

/**
 * Wrecks the hull so the mission is lost on the next step.
 * @param wrapper The mounted app.
 */
async function loseTheBoat(wrapper: VueWrapper): Promise<void> {
  missionOf(wrapper).hull.strength = 0
  await wait(50)
}

describe('GameScreen', () => {
  beforeEach(() => {
    savePlayerName('Ada')
    vi.useFakeTimers({
      toFake: [
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
      ],
    })
  })

  afterEach(() => {
    mounted?.unmount()
    mounted = null
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    window.localStorage.clear()
    loadPlayerName()
  })

  it('should start in the control room with the clock at zero', async () => {
    const wrapper = await openMission()

    expect(wrapper.findComponent(GameScreen).exists()).toBe(true)
    expect(wrapper.findComponent(ControlRoom).exists()).toBe(true)
    expect(clock(wrapper)).toBe('0:00')
    expect(pausedDialog(wrapper).exists()).toBe(false)
    expect(wrapper.findComponent(MissionReport).exists()).toBe(false)
  })

  it('should run the mission as frames go by', async () => {
    const wrapper = await openMission()

    await wait(2100)

    expect(missionOf(wrapper).time).toBeGreaterThan(2)
    expect(clock(wrapper)).toBe('0:02')
  })

  it('should balance the mission for the crew size in the address', async () => {
    const wrapper = await openMission('?crew=4')

    expect(missionOf(wrapper).crewSize).toBe(4)
  })

  it.each([
    [
      '2',
      'the pilot station',
    ],
    [
      '3',
      'the engine room',
    ],
    [
      '4',
      'maintenance',
    ],
    [
      '5',
      'the mining room',
    ],
    [
      '6',
      'damage control',
    ],
  ])('should start walking when %s is pressed, saying only that it walks to %s', async (key, room) => {
    const wrapper = await openMission()

    await press(key)

    expect(wrapper.findComponent(ControlRoom).exists()).toBe(false)
    expect(wrapper.get('.game-corridor-plate').text()).toBe(`Walking to ${room}`)
    expect(wrapper.get('.game-corridor').findAll('*')).toHaveLength(1)
  })

  it('should show the room once the walk there is over, and walk back to the control room with 1', async () => {
    const wrapper = await openMission()

    await press('4')
    await wait(3500)
    expect(wrapper.findComponent(MaintenanceRoom).exists()).toBe(true)

    await press('1')
    expect(wrapper.get('.game-corridor-plate').text()).toBe('Walking to the control room')
    await wait(3500)
    expect(wrapper.findComponent(ControlRoom).exists()).toBe(true)
  })

  it('should walk to a room clicked on the strip', async () => {
    const wrapper = await openMission()

    const engineButton = wrapper.findAll('button.room-strip-room').find((candidate) => candidate.text().includes('Engine room'))
    await engineButton?.trigger('click')
    await wait(3500)

    expect(wrapper.findComponent(EngineRoom).exists()).toBe(true)
  })

  it('should ignore room keys pressed with a modifier or repeated by holding the key', async () => {
    const wrapper = await openMission()

    await press('2', {
      ctrlKey: true,
    })
    await press('2', {
      altKey: true,
    })
    await press('2', {
      repeat: true,
    })

    expect(missionOf(wrapper).crew.destination).toBe('control')
    expect(wrapper.findComponent(ControlRoom).exists()).toBe(true)
  })

  it('should pause with P, stopping the clock, and resume with Escape', async () => {
    const wrapper = await openMission()
    const mission = missionOf(wrapper)

    await press('p')
    expect(pausedDialog(wrapper).exists()).toBe(true)
    expect(pausedDialog(wrapper).get('h2').text()).toBe('Paused')
    const time = mission.time
    await wait(1000)
    expect(mission.time).toBe(time)

    await press('Escape')
    expect(pausedDialog(wrapper).exists()).toBe(false)
    await wait(1000)
    expect(mission.time).toBeGreaterThan(time)
  })

  it('should not walk while paused', async () => {
    const wrapper = await openMission()

    await press('P')
    await press('2')

    expect(missionOf(wrapper).crew.destination).toBe('control')
  })

  it('should let go of a held control when it pauses', async () => {
    const wrapper = await openMission()
    const mission = missionOf(wrapper)
    mission.hold({
      kind: 'oxygen',
    })

    await press('p')

    expect(mission.holding).toBeNull()
  })

  it('should pause from the strip and resume from the dialog', async () => {
    const wrapper = await openMission()

    await button(wrapper, 'Pause').trigger('click')
    expect(pausedDialog(wrapper).exists()).toBe(true)

    await button(wrapper, 'Resume').trigger('click')
    expect(pausedDialog(wrapper).exists()).toBe(false)
  })

  it('should pause when the tab goes into the background in the built game', async () => {
    vi.stubEnv('DEV', false)
    const wrapper = await openMission()

    await hideTab()

    expect(pausedDialog(wrapper).exists()).toBe(true)
  })

  it('should not pause when the tab goes into the background on the dev server', async () => {
    vi.stubEnv('DEV', true)
    const wrapper = await openMission()

    await hideTab()
    const time = missionOf(wrapper).time
    await wait(1000)

    expect(pausedDialog(wrapper).exists()).toBe(false)
    expect(missionOf(wrapper).time).toBeGreaterThan(time)
  })

  it('should not pause a bigger crew\'s mission, from the strip, by key or when the tab goes into the background', async () => {
    vi.stubEnv('DEV', false)
    const wrapper = await openMission('?crew=2')
    const mission = missionOf(wrapper)
    expect(wrapper.find('button[aria-label="Pause"]').exists()).toBe(false)

    await press('p')
    await press('Escape')
    await hideTab()
    const time = mission.time
    await wait(1000)

    expect(pausedDialog(wrapper).exists()).toBe(false)
    expect(mission.time).toBeGreaterThan(time)
  })

  it('should turn the sound off and on with M', async () => {
    const wrapper = await openMission()
    expect(button(wrapper, 'Mute').exists()).toBe(true)

    await press('m')
    expect(button(wrapper, 'Sound on').exists()).toBe(true)

    await press('M')
    expect(button(wrapper, 'Mute').exists()).toBe(true)
  })

  it('should turn the sound off and on from the strip', async () => {
    const wrapper = await openMission()

    await button(wrapper, 'Mute').trigger('click')

    expect(button(wrapper, 'Sound on').exists()).toBe(true)
  })

  it('should open the dev drawer with ` or the strip on the dev server, and close it again', async () => {
    const wrapper = await openMission()

    // The drawer's code loads on first use, which takes real time
    await press('`')
    await vi.waitFor(() => {
      expect(wrapper.find('.dev-panel').exists()).toBe(true)
    })

    await button(wrapper, 'Close').trigger('click')
    expect(wrapper.find('.dev-panel').exists()).toBe(false)

    await button(wrapper, 'Dev').trigger('click')
    expect(wrapper.find('.dev-panel').exists()).toBe(true)
  })

  it('should show the report once the boat is lost, and no longer pause', async () => {
    const wrapper = await openMission()

    await loseTheBoat(wrapper)

    const report = wrapper.getComponent(MissionReport)
    expect(report.get('h2').text()).toBe('Boat lost')
    expect(report.text()).toContain('The hull gave way.')

    await press('p')
    expect(pausedDialog(wrapper).exists()).toBe(false)
  })

  it('should start a fresh mission in the control room on Play again', async () => {
    const wrapper = await openMission()
    await press('2')
    await wait(3500)
    const lostMission = missionOf(wrapper)
    await loseTheBoat(wrapper)

    await button(wrapper, 'Play again').trigger('click')
    await flushPromises()

    const freshMission = missionOf(wrapper)
    expect(freshMission).not.toBe(lostMission)
    expect(freshMission.outcome).toBeNull()
    expect(wrapper.findComponent(MissionReport).exists()).toBe(false)
    expect(wrapper.findComponent(ControlRoom).exists()).toBe(true)
    expect(clock(wrapper)).toBe('0:00')
  })

  it('should go back to the start screen from the report, keeping the crew size', async () => {
    const wrapper = await openMission('?crew=3')
    await loseTheBoat(wrapper)

    await button(wrapper, 'Back to the start screen').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('home')
    expect(router.currentRoute.value.query.crew).toBe('3')
    expect(wrapper.findComponent(HomeScreen).exists()).toBe(true)
  })

  it('should leave the mission from the Paused dialog', async () => {
    const wrapper = await openMission()

    await press('Escape')
    await button(wrapper, 'Leave the mission').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('home')
    expect(wrapper.findComponent(GameScreen).exists()).toBe(false)
  })

  it('should stop its frames and stop listening for keys once it is gone', async () => {
    const wrapper = await openMission()
    const mission = missionOf(wrapper)

    wrapper.unmount()
    mounted = null
    await press('2')
    await wait(1000)

    expect(vi.getTimerCount()).toBe(0)
    expect(mission.crew.destination).toBe('control')
    expect(mission.time).toBe(0)
  })

  it('should put the strip and the room out of reach while the Paused dialog is open', async () => {
    const wrapper = await openMission()

    await press('p')
    expect(wrapper.get('header.room-strip').attributes('inert')).toBeDefined()
    expect(wrapper.get('main.game-room').attributes('inert')).toBeDefined()

    await press('p')
    expect(wrapper.get('header.room-strip').attributes('inert')).toBeUndefined()
    expect(wrapper.get('main.game-room').attributes('inert')).toBeUndefined()
  })

  it('should put the strip and the room out of reach once the report shows', async () => {
    const wrapper = await openMission()

    missionOf(wrapper).oxygen.level = 0
    await wait(100)

    expect(wrapper.findComponent(MissionReport).exists()).toBe(true)
    expect(wrapper.get('header.room-strip').attributes('inert')).toBeDefined()
    expect(wrapper.get('main.game-room').attributes('inert')).toBeDefined()
  })

  it('should close the Paused dialog when the mission ends while paused, leaving the report alone', async () => {
    const wrapper = await openMission()

    await press('p')
    missionOf(wrapper).end({
      kind: 'lost',
      cause: 'hull',
    })
    await flushPromises()

    expect(wrapper.findComponent(MissionReport).exists()).toBe(true)
    expect(wrapper.find('#game-paused-title').exists()).toBe(false)
    expect(wrapper.findAll('[role="dialog"]')).toHaveLength(1)
  })
})
