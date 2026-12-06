import {describe, it, expect} from 'vitest'
import {reactive} from 'vue'
import {mount} from '@vue/test-utils'
import ControlLever from '@/components/controls/control_lever.vue'
import WirePuzzle from '@/components/controls/wire_puzzle.vue'
import PilotStation from '@/components/rooms/pilot_station.vue'
import {ROOMS_BOW_TO_STERN, type RoomId, type SystemId} from '@/game/catalog'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

/**
 * A reactive solo mission on the Kestrel trench, as the game screen makes it, so the station follows its changes.
 * The player is put at the helm.
 */
function reactiveMission(): Mission {
  const mission = reactive(new Mission({
    layout: KESTREL_TRENCH,
    crewSize: 1,
    seed: 1,
  })) as Mission
  placePlayer(mission, 'pilot')
  return mission
}

/**
 * Puts the player in a room at once, without the walk.
 * @param mission The mission.
 * @param room Where the player stands.
 */
function placePlayer(mission: Mission, room: RoomId): void {
  mission.crew.destination = room
  mission.crew.position = ROOMS_BOW_TO_STERN.indexOf(room)
}

/**
 * Trips a system's breaker.
 * @param mission The mission.
 * @param system The system cut off.
 */
function trip(mission: Mission, system: SystemId): void {
  mission.breakers.tripped.push({
    system: system,
    puzzleSeed: 1,
  })
}

/**
 * Mounts the pilot station.
 * @param mission The mission aboard.
 */
function mountStation(mission: Mission) {
  return mount(PilotStation, {
    props: {
      mission: mission,
    },
  })
}

/**
 * Finds a helm lever by its name.
 * @param wrapper The mounted station.
 * @param label The lever's name.
 */
function lever(wrapper: ReturnType<typeof mountStation>, label: string) {
  const found = wrapper.findAllComponents(ControlLever).find((candidate) => candidate.props('label') === label)
  if (found === undefined) {
    throw new Error(`No lever named ${label}`)
  }
  return found
}

/**
 * The reading a dial's needle shows.
 * @param wrapper The mounted station.
 * @param label The dial's name.
 */
function dialReading(wrapper: ReturnType<typeof mountStation>, label: string): number {
  return Number(wrapper.get(`[role="meter"][aria-label="${label}"]`).attributes('aria-valuenow'))
}

describe('PilotStation', () => {
  it('should set the thrust from its lever', async () => {
    const mission = reactiveMission()
    const wrapper = mountStation(mission)

    lever(wrapper, 'Thrust').vm.$emit('update:modelValue', 0.6)
    await wrapper.vm.$nextTick()

    expect(mission.helm.thrust).toBe(0.6)
    expect(lever(wrapper, 'Thrust').props('modelValue')).toBe(0.6)
  })

  it('should dive when the dive lever is pushed down and rise when it is pulled up', async () => {
    const mission = reactiveMission()
    const wrapper = mountStation(mission)

    lever(wrapper, 'Dive planes').vm.$emit('update:modelValue', -0.5)
    await wrapper.vm.$nextTick()

    expect(mission.helm.dive).toBe(0.5)
    expect(lever(wrapper, 'Dive planes').props('modelValue')).toBe(-0.5)

    lever(wrapper, 'Dive planes').vm.$emit('update:modelValue', 1)
    expect(mission.helm.dive).toBe(-1)
  })

  it('should leave the levers alone while the player is in another room', () => {
    const mission = reactiveMission()
    placePlayer(mission, 'engine')
    const wrapper = mountStation(mission)

    lever(wrapper, 'Thrust').vm.$emit('update:modelValue', 1)
    lever(wrapper, 'Dive planes').vm.$emit('update:modelValue', 1)

    expect(mission.helm.thrust).toBe(0)
    expect(mission.helm.dive).toBe(0)
  })

  it('should say when low hydraulic pressure slows or sticks the levers', async () => {
    const mission = reactiveMission()
    const wrapper = mountStation(mission)
    expect(wrapper.text()).not.toContain('hydraulic pressure')

    mission.hydraulics.pressure = mission.balance.hydraulicsSlowBelow / 2
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('Low hydraulic pressure: the levers are slow')

    mission.hydraulics.pressure = 0
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('No hydraulic pressure: the levers are stuck')
  })

  it('should read the depth and light the depth lamp near and below the limit', async () => {
    const mission = reactiveMission()
    const wrapper = mountStation(mission)
    expect(dialReading(wrapper, 'Depth')).toBeCloseTo(mission.body.depth)
    expect(wrapper.find('[aria-label="Depth limit, off"]').exists()).toBe(true)

    mission.body.y = mission.balance.depthLimit - 5
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[aria-label="Depth limit, on"]').exists()).toBe(true)

    mission.body.y = mission.balance.depthLimit + 5
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[aria-label="Depth limit, flashing"]').exists()).toBe(true)
  })

  it('should drop the gauges to zero and darken them without power', async () => {
    const mission = reactiveMission()
    mission.body.y = mission.balance.depthLimit + 5
    const wrapper = mountStation(mission)

    trip(mission, 'pilotPanel')
    await wrapper.vm.$nextTick()

    expect(dialReading(wrapper, 'Depth')).toBe(0)
    expect(wrapper.find('[aria-label="Depth limit, off"]').exists()).toBe(true)
    expect(wrapper.get('section[aria-label="Pilot gauges"]').text()).toContain('No power')
  })

  it('should darken the helm while its breaker is tripped', async () => {
    const mission = reactiveMission()
    const wrapper = mountStation(mission)
    expect(wrapper.get('section[aria-label="Helm"]').text()).not.toContain('No power')

    trip(mission, 'helm')
    await wrapper.vm.$nextTick()

    expect(wrapper.get('section[aria-label="Helm"]').text()).toContain('No power')
  })

  it('should keep the levers usable, with the wires under them, while the helm breaker is tripped', async () => {
    const mission = reactiveMission()
    const wrapper = mountStation(mission)

    trip(mission, 'helm')
    await wrapper.vm.$nextTick()
    lever(wrapper, 'Thrust').vm.$emit('update:modelValue', 0)
    await wrapper.vm.$nextTick()

    const helm = wrapper.get('section[aria-label="Helm"]')
    expect(helm.get('.station-panel-body').attributes('inert')).toBeUndefined()
    expect(helm.find('.station-panel-foot').findComponent(WirePuzzle).exists()).toBe(true)
    expect(mission.helm.thrust).toBe(0)
  })

  it('should lay the wires over the dead gauges while the pilot gauges breaker is tripped', async () => {
    const mission = reactiveMission()
    const wrapper = mountStation(mission)

    trip(mission, 'pilotPanel')
    await wrapper.vm.$nextTick()

    const gauges = wrapper.get('section[aria-label="Pilot gauges"]')
    expect(gauges.find('[aria-label="Pilot gauges breaker, tripped"]').exists()).toBe(true)
    expect(gauges.get('.station-panel-body').attributes('inert')).toBeDefined()
    expect(gauges.find('.station-panel-cover').findComponent(WirePuzzle).exists()).toBe(true)
  })
})
