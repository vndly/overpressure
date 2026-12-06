import {describe, it, expect} from 'vitest'
import {reactive} from 'vue'
import {mount} from '@vue/test-utils'
import RoomStrip from '@/components/hud/room_strip.vue'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

/**
 * A reactive mission on the Kestrel trench, as the game screen makes it, so the strip follows its changes.
 * The player starts at the helm.
 * @param crewSize The crew size, solo by default.
 */
function reactiveMission(crewSize = 1): Mission {
  return reactive(new Mission({
    layout: KESTREL_TRENCH,
    crewSize: crewSize,
    seed: 1,
  })) as Mission
}

/**
 * Mounts the strip.
 * @param mission The mission aboard.
 * @param muted Whether sound is off.
 */
function mountStrip(mission: Mission, muted = false) {
  return mount(RoomStrip, {
    props: {
      mission: mission,
      muted: muted,
    },
  })
}

/**
 * Finds a room's button by the room's name.
 * @param wrapper The mounted strip.
 * @param name The room's name.
 */
function roomButton(wrapper: ReturnType<typeof mountStrip>, name: string) {
  const found = wrapper.findAll('button.room-strip-room').find((candidate) => candidate.get('.room-strip-name').text() === name)
  if (found === undefined) {
    throw new Error(`No room button for ${name}`)
  }
  return found
}

/**
 * Finds a tool button by its text.
 * @param wrapper The mounted strip.
 * @param text What the button says.
 */
function toolButton(wrapper: ReturnType<typeof mountStrip>, text: string) {
  const found = wrapper.findAll('button.room-strip-button').find((candidate) => candidate.text() === text)
  if (found === undefined) {
    throw new Error(`No button saying ${text}`)
  }
  return found
}

describe('RoomStrip', () => {
  it('should number the six rooms from the bow, matching their keys', () => {
    const wrapper = mountStrip(reactiveMission())

    const rooms = wrapper.findAll('button.room-strip-room').map((button) => [
      button.get('.room-strip-key').text(),
      button.get('.room-strip-name').text(),
      button.attributes('aria-keyshortcuts'),
    ])
    expect(rooms).toEqual([
      [
        '1',
        'Control room',
        '1',
      ],
      [
        '2',
        'Pilot station',
        '2',
      ],
      [
        '3',
        'Engine room',
        '3',
      ],
      [
        '4',
        'Maintenance',
        '4',
      ],
      [
        '5',
        'Mining room',
        '5',
      ],
      [
        '6',
        'Damage control',
        '6',
      ],
    ])
  })

  it('should mark the room the player stands in', () => {
    const wrapper = mountStrip(reactiveMission())

    const current = wrapper.findAll('[aria-current="location"]')
    expect(current).toHaveLength(1)
    expect(current[0]?.text()).toContain('Pilot station')
  })

  it('should walk the player to a room when it is clicked, marking where they are headed', async () => {
    const mission = reactiveMission()
    const wrapper = mountStrip(mission)

    await roomButton(wrapper, 'Engine room').trigger('click')
    mission.step(Mission.STEP_SECONDS)
    await wrapper.vm.$nextTick()

    expect(mission.crew.destination).toBe('engine')
    expect(roomButton(wrapper, 'Engine room').classes()).toContain('is-destination')
    expect(wrapper.find('[aria-current="location"]').exists()).toBe(false)
  })

  it('should flash a lamp on each room with an emergency for a solo player', async () => {
    const mission = reactiveMission()
    const wrapper = mountStrip(mission)
    expect(wrapper.findAll('.room-strip-lamp')).toHaveLength(6)
    expect(wrapper.findAll('.room-strip-lamp.is-blink')).toHaveLength(0)

    mission.fireWatch.ignite('engine')
    await wrapper.vm.$nextTick()

    expect(roomButton(wrapper, 'Engine room').find('.room-strip-lamp').classes()).toContain('is-blink')
    expect(wrapper.findAll('.room-strip-lamp.is-blink')).toHaveLength(1)
  })

  it('should have no emergency lamps for a full crew', () => {
    const mission = reactiveMission(4)
    mission.fireWatch.ignite('engine')

    const wrapper = mountStrip(mission)

    expect(wrapper.find('.room-strip-lamp').exists()).toBe(false)
  })

  it('should show the mission time in minutes and seconds', async () => {
    const mission = reactiveMission()
    const wrapper = mountStrip(mission)
    expect(wrapper.get('[aria-label="Mission time"]').text()).toBe('0:00')

    mission.time = 75.8
    await wrapper.vm.$nextTick()

    expect(wrapper.get('[aria-label="Mission time"]').text()).toBe('1:15')
  })

  it('should ask to mute, and say Sound on while muted', async () => {
    const wrapper = mountStrip(reactiveMission())

    await toolButton(wrapper, 'Mute').trigger('click')
    expect(wrapper.emitted('toggle-mute')).toHaveLength(1)

    await wrapper.setProps({
      muted: true,
    })
    await toolButton(wrapper, 'Sound on').trigger('click')
    expect(wrapper.emitted('toggle-mute')).toHaveLength(2)
  })

  it('should ask to pause', async () => {
    const wrapper = mountStrip(reactiveMission())

    await toolButton(wrapper, 'Pause').trigger('click')

    expect(wrapper.emitted('pause')).toHaveLength(1)
  })

  it('should ask for the dev drawer on the dev server', async () => {
    const wrapper = mountStrip(reactiveMission())

    await toolButton(wrapper, 'Dev').trigger('click')

    expect(wrapper.emitted('toggle-dev')).toHaveLength(1)
  })
})
