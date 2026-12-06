import {describe, it, expect, afterEach} from 'vitest'
import {reactive} from 'vue'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import WirePuzzle from '@/components/controls/wire_puzzle.vue'
import ChartTable from '@/components/displays/chart_table.vue'
import SonarScope from '@/components/displays/sonar_scope.vue'
import ControlRoom from '@/components/rooms/control_room.vue'
import {ROOMS_BOW_TO_STERN, type RoomId, type SystemId} from '@/game/catalog'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

/**
 * A reactive solo mission on the Kestrel trench, as the game screen makes it, so the room follows its changes.
 */
function reactiveMission(): Mission {
  return reactive(new Mission({
    layout: KESTREL_TRENCH,
    crewSize: 1,
    seed: 1,
  })) as Mission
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
 * Mounts the control room with the player standing in it.
 * @param mission The mission aboard.
 */
function mountRoom(mission: Mission) {
  placePlayer(mission, 'control')
  return mount(ControlRoom, {
    props: {
      mission: mission,
    },
  })
}

/**
 * What every alarm lamp on the status panel reads out, in panel order.
 * @param wrapper The mounted room.
 */
function alarmLamps(wrapper: ReturnType<typeof mountRoom>): string[] {
  return wrapper.findAll('.control-alarms [role="img"]').map((lamp) => lamp.attributes('aria-label') ?? '')
}

/**
 * The alarm lamps showing a warning or an alarm, as they read out.
 * @param wrapper The mounted room.
 */
function soundingAlarms(wrapper: ReturnType<typeof mountRoom>): string[] {
  return alarmLamps(wrapper).filter((name) => !name.endsWith(', clear'))
}

/**
 * The emergency messages the status panel lists.
 * @param wrapper The mounted room.
 */
function messages(wrapper: ReturnType<typeof mountRoom>): string[] {
  return wrapper.findAll('.control-emergencies li').map((item) => item.text())
}

/**
 * The reading a dial's needle shows.
 * @param wrapper The mounted room.
 * @param label The dial's name.
 */
function dialReading(wrapper: ReturnType<typeof mountRoom>, label: string): number {
  return Number(wrapper.get(`[role="meter"][aria-label="${label}"]`).attributes('aria-valuenow'))
}

describe('ControlRoom', () => {
  enableAutoUnmount(afterEach)

  it('should show the chart and the sonar scope of the mission', () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    expect(wrapper.getComponent(ChartTable).props('mission')).toBe(mission)
    expect(wrapper.getComponent(SonarScope).props('mission')).toBe(mission)
  })

  it('should send a ping, paying for it, and wait for the sonar to be ready again', async () => {
    const mission = reactiveMission()
    const battery = mission.grid.battery
    const wrapper = mountRoom(mission)
    const pingButton = wrapper.get('button.control-ping')
    expect(pingButton.attributes('disabled')).toBeUndefined()
    expect(pingButton.classes()).toContain('is-ready')

    await pingButton.trigger('click')

    expect(mission.sonar.lastPing).not.toBeNull()
    expect(mission.grid.battery).toBeCloseTo(battery - mission.balance.sonarPingEnergy)
    expect(pingButton.attributes('disabled')).toBeDefined()
    expect(pingButton.classes()).not.toContain('is-ready')
  })

  it('should show a breaker lamp on each of its panels', () => {
    const wrapper = mountRoom(reactiveMission())

    expect(wrapper.find('section[aria-label="Chart table"] [aria-label="Chart table breaker, on"]').exists()).toBe(true)
    expect(wrapper.find('section[aria-label="Sonar"] [aria-label="Sonar breaker, on"]').exists()).toBe(true)
    expect(wrapper.find('section[aria-label="Status panel"] [aria-label="Status panel breaker, on"]').exists()).toBe(true)
  })

  it('should not ping and should go dark, offering the wires on the sonar, while its breaker is tripped', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    trip(mission, 'sonar')
    await wrapper.vm.$nextTick()

    const sonar = wrapper.get('section[aria-label="Sonar"]')
    expect(wrapper.get('button.control-ping').attributes('disabled')).toBeDefined()
    expect(sonar.text()).toContain('No power')
    expect(sonar.find('[aria-label="Sonar breaker, tripped"]').exists()).toBe(true)
    expect(sonar.findComponent(WirePuzzle).exists()).toBe(true)
  })

  it('should read the status gauges from the mission', () => {
    const mission = reactiveMission()
    mission.grid.battery = 64
    mission.hull.strength = 72
    const wrapper = mountRoom(mission)

    expect(dialReading(wrapper, 'Battery')).toBe(64)
    expect(dialReading(wrapper, 'Hull')).toBe(72)
    expect(dialReading(wrapper, 'Oxygen')).toBe(100)
  })

  it('should show every alarm lamp green while nothing is wrong', () => {
    const wrapper = mountRoom(reactiveMission())

    expect(alarmLamps(wrapper)).toEqual([
      'Fire, clear',
      'Leak, clear',
      'Flooding, clear',
      'Depth, clear',
      'Steam, clear',
      'Reactor, clear',
      'Oxygen, clear',
      'Hydraulics, clear',
      'Breaker, clear',
      'Battery, clear',
      'Fuel, clear',
    ])
    expect(messages(wrapper)).toEqual([])
  })

  it('should flash red for something broken, show amber for a warning, and list what is wrong', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    mission.fireWatch.ignite('engine')
    mission.oxygen.level = mission.balance.oxygenWarning - 1
    await wrapper.vm.$nextTick()

    expect(soundingAlarms(wrapper)).toEqual([
      'Fire, alarm',
      'Oxygen, warning',
    ])
    expect(wrapper.get('.control-alarms [aria-label="Fire, alarm"]').classes()).toContain('is-blink')
    expect(wrapper.get('.control-alarms [aria-label="Oxygen, warning"]').classes()).toContain('is-on')
    expect(messages(wrapper)).toEqual([
      'Fire in the engine room',
      'Oxygen low',
    ])
  })

  it('should flash the breaker alarm for a breaker tripped in any room', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    trip(mission, 'bilgePump')
    await wrapper.vm.$nextTick()

    expect(soundingAlarms(wrapper)).toEqual(['Breaker, alarm'])
    expect(messages(wrapper)).toEqual(['Bilge pump breaker tripped'])
  })

  it('should turn every alarm lamp off and zero the gauges while the status panel has no power', async () => {
    const mission = reactiveMission()
    mission.fireWatch.ignite('engine')
    const wrapper = mountRoom(mission)

    trip(mission, 'controlPanel')
    await wrapper.vm.$nextTick()

    expect(alarmLamps(wrapper).every((name) => name.endsWith(', off'))).toBe(true)
    expect(messages(wrapper)).toEqual([])
    expect(dialReading(wrapper, 'Battery')).toBe(0)
    expect(wrapper.get('section[aria-label="Status panel"]').text()).toContain('No power')
  })

  it('should not offer a ping the battery cannot pay for, and say why', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    mission.grid.battery = mission.balance.sonarPingEnergy - 1
    await wrapper.vm.$nextTick()

    expect(wrapper.get('button.control-ping').attributes('disabled')).toBeDefined()
    expect(wrapper.get('section[aria-label="Sonar"]').text()).toContain('Not enough charge to ping')
  })
})
