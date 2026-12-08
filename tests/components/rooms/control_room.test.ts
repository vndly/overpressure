import {describe, it, expect, vi, afterEach} from 'vitest'
import {reactive} from 'vue'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import AnalogDial from '@/components/controls/analog_dial.vue'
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
 * What every alarm lamp on the alarm panel reads out, in panel order.
 * @param wrapper The mounted room.
 */
function alarmLamps(wrapper: ReturnType<typeof mountRoom>): string[] {
  return wrapper.findAll('section[aria-label="Alarms"] .control-alarms [role="img"]').map((lamp) => lamp.attributes('aria-label') ?? '')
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
 * The sonar's ping button, found by its name.
 * @param wrapper The mounted room.
 */
function pingButton(wrapper: ReturnType<typeof mountRoom>) {
  return wrapper.get('button[aria-label="Ping"]')
}

/**
 * How many lamps round the ping button are lit.
 * @param wrapper The mounted room.
 */
function litPingLamps(wrapper: ReturnType<typeof mountRoom>): number {
  return pingButton(wrapper).findAll('.ping-button-lamp.is-lit').length
}

/**
 * Runs the mission on for a while at its fixed step.
 * @param mission The mission.
 * @param seconds How long to run it.
 */
function runFor(mission: Mission, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / Mission.STEP_SECONDS); i++) {
    mission.step(Mission.STEP_SECONDS)
  }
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
    expect(pingButton(wrapper).attributes('disabled')).toBeUndefined()
    expect(litPingLamps(wrapper)).toBe(12)

    await pingButton(wrapper).trigger('click')

    expect(mission.sonar.lastPing).not.toBeNull()
    expect(mission.grid.battery).toBeCloseTo(battery - mission.balance.sonarPingEnergy)
    expect(pingButton(wrapper).attributes('disabled')).toBeDefined()
    expect(litPingLamps(wrapper)).toBe(0)
  })

  it('should relight the ping button\'s lamps through the sonar\'s wait, then offer the next ping', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    await pingButton(wrapper).trigger('click')

    runFor(mission, 1.5)
    await wrapper.vm.$nextTick()

    expect(litPingLamps(wrapper)).toBe(4)
    expect(pingButton(wrapper).attributes('disabled')).toBeDefined()

    runFor(mission, mission.balance.sonarCooldown)
    await wrapper.vm.$nextTick()

    expect(litPingLamps(wrapper)).toBe(12)
    expect(pingButton(wrapper).attributes('disabled')).toBeUndefined()
  })

  it('should keep the ping button\'s lamps dark through the wait once the sonar loses its power', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    await pingButton(wrapper).trigger('click')
    runFor(mission, 0.5)

    trip(mission, 'sonar')
    runFor(mission, 1.5)
    await wrapper.vm.$nextTick()

    expect(mission.sonar.cooldown).toBeGreaterThan(0)
    expect(litPingLamps(wrapper)).toBe(0)
  })

  it('should keep the ping button\'s lamps dark through the wait while the battery can\'t pay for the next ping', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    await pingButton(wrapper).trigger('click')
    runFor(mission, 2)

    mission.grid.battery = mission.balance.sonarPingEnergy - 1
    await wrapper.vm.$nextTick()

    expect(mission.sonar.cooldown).toBeGreaterThan(0)
    expect(litPingLamps(wrapper)).toBe(0)
  })

  it('should show a breaker lamp on each of its panels', () => {
    const wrapper = mountRoom(reactiveMission())

    expect(wrapper.find('section[aria-label="Chart table"] [aria-label="Chart table breaker, on"]').exists()).toBe(true)
    expect(wrapper.find('section[aria-label="Sonar"] [aria-label="Sonar breaker, on"]').exists()).toBe(true)
    expect(wrapper.find('section[aria-label="Panel"] [aria-label="Panel breaker, on"]').exists()).toBe(true)
    expect(wrapper.find('section[aria-label="Alarms"] [aria-label="Alarms breaker, on"]').exists()).toBe(true)
  })

  it('should not ping and should go dark, offering the wires on the sonar, while its breaker is tripped', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    trip(mission, 'sonar')
    await wrapper.vm.$nextTick()

    const sonar = wrapper.get('section[aria-label="Sonar"]')
    expect(pingButton(wrapper).attributes('disabled')).toBeDefined()
    expect(sonar.text()).toContain('No power')
    expect(sonar.find('[aria-label="Sonar breaker, tripped"]').exists()).toBe(true)
    expect(sonar.findComponent(WirePuzzle).exists()).toBe(true)
  })

  it('should dim the chart table and say it has no power while its breaker is tripped, still showing the map', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    expect(wrapper.get('section[aria-label="Chart table"]').classes('is-dark')).toBe(false)

    trip(mission, 'chart')
    await wrapper.vm.$nextTick()

    const chart = wrapper.get('section[aria-label="Chart table"]')
    expect(chart.classes('is-dark')).toBe(true)
    expect(chart.text()).toContain('No power')
    expect(chart.findComponent(ChartTable).exists()).toBe(true)
    expect(chart.findComponent(WirePuzzle).exists()).toBe(true)
  })

  it('should dim the chart table in a blackout', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    mission.grid.blackout = true
    await wrapper.vm.$nextTick()

    const chart = wrapper.get('section[aria-label="Chart table"]')
    expect(chart.classes('is-dark')).toBe(true)
    expect(chart.text()).toContain('No power')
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

  it('should mark the hull gauge red below the hull warning', () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    const hull = wrapper.findAllComponents(AnalogDial).find((dial) => dial.props('label') === 'Hull')
    if (hull === undefined) {
      throw new Error('No hull gauge')
    }
    expect(hull.props('dangerBelow')).toBe(mission.balance.hullWarning)
  })

  it('should mark the last tenth of the cargo gauge red, as the cargo hold\'s gauge does', () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    const cargo = wrapper.findAllComponents(AnalogDial).find((dial) => dial.props('label') === 'Cargo')
    if (cargo === undefined) {
      throw new Error('No cargo gauge')
    }
    expect(cargo.props('max')).toBe(mission.balance.cargoCapacity)
    expect(cargo.props('dangerAbove')).toBeCloseTo(mission.balance.cargoCapacity * 0.9)
    expect(cargo.props('dangerBelow')).toBeUndefined()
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

    trip(mission, 'welder')
    await wrapper.vm.$nextTick()

    expect(soundingAlarms(wrapper)).toEqual(['Breaker, alarm'])
    expect(messages(wrapper)).toEqual(['Welder breaker tripped'])
  })

  it('should list each of two leaks in one room on a line of its own, whatever comes and goes around them', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    const fire = mission.fireWatch.ignite('engine')
    mission.hull.openLeak('engine')
    mission.hull.openLeak('engine')
    await wrapper.vm.$nextTick()
    expect(messages(wrapper)).toEqual([
      'Fire in the engine room',
      'Leak in the engine room',
      'Leak in the engine room',
    ])

    // The list changes at both ends at once, so its rows are matched up by their keys
    mission.fireWatch.extinguish(fire.id, Infinity)
    mission.oxygen.level = mission.balance.oxygenWarning - 1
    await wrapper.vm.$nextTick()
    expect(messages(wrapper)).toEqual([
      'Leak in the engine room',
      'Leak in the engine room',
      'Oxygen low',
    ])
    expect(warn.mock.calls.flat().join(' ')).not.toContain('Duplicate keys')
    warn.mockRestore()
  })

  it('should zero the gauges and empty the list while the status panel has no power, leaving the alarm lamps lit', async () => {
    const mission = reactiveMission()
    mission.fireWatch.ignite('engine')
    const wrapper = mountRoom(mission)

    trip(mission, 'controlPanel')
    await wrapper.vm.$nextTick()

    expect(messages(wrapper)).toEqual([])
    expect(dialReading(wrapper, 'Battery')).toBe(0)
    expect(wrapper.get('section[aria-label="Panel"]').text()).toContain('No power')
    expect(soundingAlarms(wrapper)).toEqual([
      'Fire, alarm',
      'Breaker, alarm',
    ])
    expect(wrapper.get('section[aria-label="Alarms"]').text()).not.toContain('No power')
  })

  it('should turn every alarm lamp off, offering the wires on the alarm panel, while its breaker is tripped', async () => {
    const mission = reactiveMission()
    mission.fireWatch.ignite('engine')
    const wrapper = mountRoom(mission)

    trip(mission, 'alarmPanel')
    await wrapper.vm.$nextTick()

    const alarmPanel = wrapper.get('section[aria-label="Alarms"]')
    expect(alarmLamps(wrapper)).toHaveLength(11)
    expect(alarmLamps(wrapper).every((name) => name.endsWith(', off'))).toBe(true)
    expect(alarmPanel.text()).toContain('No power')
    expect(alarmPanel.find('[aria-label="Alarms breaker, tripped"]').exists()).toBe(true)
    expect(alarmPanel.findComponent(WirePuzzle).exists()).toBe(true)
    expect(messages(wrapper)).toEqual([
      'Fire in the engine room',
      'Alarms breaker tripped',
    ])
    expect(dialReading(wrapper, 'Battery')).toBeGreaterThan(0)
  })

  it('should not offer a ping the battery cannot pay for, and say why', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    mission.grid.battery = mission.balance.sonarPingEnergy - 1
    await wrapper.vm.$nextTick()

    expect(pingButton(wrapper).attributes('disabled')).toBeDefined()
    expect(litPingLamps(wrapper)).toBe(0)
    expect(wrapper.get('section[aria-label="Sonar"]').text()).toContain('Not enough charge to ping')
  })
})
