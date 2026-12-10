import {describe, it, expect, afterEach} from 'vitest'
import {reactive} from 'vue'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import AnalogDial from '@/components/controls/analog_dial.vue'
import WirePuzzle from '@/components/controls/wire_puzzle.vue'
import PaperChart from '@/components/displays/paper_chart.vue'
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

    expect(wrapper.getComponent(PaperChart).props('mission')).toBe(mission)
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

    // A little over a third of the wait relights a third of the twelve lamps
    runFor(mission, mission.balance.sonarCooldown * 0.35)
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

  it('should show a breaker lamp on each of its powered panels, and none on the paper chart', () => {
    const wrapper = mountRoom(reactiveMission())

    expect(wrapper.get('section[aria-label="Chart"]').find('[aria-label$="breaker, on"]').exists()).toBe(false)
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
    expect(sonar.classes()).toContain('is-dark')
    expect(sonar.find('[aria-label="Sonar breaker, tripped"]').exists()).toBe(true)
    expect(sonar.findComponent(WirePuzzle).exists()).toBe(true)
  })

  it('should keep the paper chart lit and readable in a blackout, as it needs no power', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    mission.grid.blackout = true
    await wrapper.vm.$nextTick()

    const chart = wrapper.get('section[aria-label="Chart"]')
    expect(chart.classes('is-dark')).toBe(false)
    expect(chart.findComponent(PaperChart).exists()).toBe(true)
  })

  it('should throw the Auto switch both ways, lighting its green lamp while it is up', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    const autoSwitch = wrapper.get('button[role="switch"][aria-label="Auto"]')
    expect(autoSwitch.attributes('aria-checked')).toBe('false')
    expect(wrapper.find('[role="img"][aria-label="Auto, off"]').exists()).toBe(true)

    await autoSwitch.trigger('click')
    expect(mission.sonar.auto).toBe(true)
    expect(autoSwitch.attributes('aria-checked')).toBe('true')
    expect(wrapper.find('[role="img"][aria-label="Auto, on"]').exists()).toBe(true)

    await autoSwitch.trigger('click')
    expect(mission.sonar.auto).toBe(false)
    expect(wrapper.find('[role="img"][aria-label="Auto, on"]').exists()).toBe(false)
  })

  it('should put the Auto lamp out while the sonar has no power, the switch still up', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    await wrapper.get('button[role="switch"][aria-label="Auto"]').trigger('click')

    mission.grid.blackout = true
    await wrapper.vm.$nextTick()

    expect(mission.sonar.auto).toBe(true)
    expect(wrapper.find('[role="img"][aria-label="Auto, off"]').exists()).toBe(true)
  })

  it('should ping again on its own once the sonar is ready, while Auto is up', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    await wrapper.get('button[role="switch"][aria-label="Auto"]').trigger('click')

    runFor(mission, 0.1)
    const first = mission.sonar.lastPing?.time
    expect(first).toBeDefined()
    runFor(mission, mission.balance.sonarCooldown + 0.1)

    expect(mission.sonar.lastPing?.time).toBeGreaterThan(first ?? Infinity)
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
  })

  it('should flash red for something broken and show amber for a warning', async () => {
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
  })

  it('should flash the breaker alarm for a breaker tripped in any room', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    trip(mission, 'welder')
    await wrapper.vm.$nextTick()

    expect(soundingAlarms(wrapper)).toEqual(['Breaker, alarm'])
  })

  it('should say nothing in words on the status panel, whatever is wrong: the alarm lamps beside it say it', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    mission.oxygen.level = mission.balance.oxygenWarning - 1
    mission.reactor.shutdownSeconds = 10
    mission.hydraulics.pressure = 0
    await wrapper.vm.$nextTick()

    expect(soundingAlarms(wrapper)).toEqual([
      'Reactor, alarm',
      'Oxygen, warning',
      'Hydraulics, warning',
    ])
    const panel = wrapper.get('section[aria-label="Panel"]')
    expect(panel.findAll('li')).toHaveLength(0)
    expect(panel.text()).not.toContain('Oxygen low')
    expect(panel.text()).not.toContain('Reactor shut down')
  })

  it('should zero the gauges while the status panel has no power, leaving the alarm lamps lit', async () => {
    const mission = reactiveMission()
    mission.fireWatch.ignite('engine')
    mission.oxygen.level = mission.balance.oxygenWarning - 1
    const wrapper = mountRoom(mission)

    trip(mission, 'controlPanel')
    await wrapper.vm.$nextTick()

    expect(dialReading(wrapper, 'Battery')).toBe(0)
    expect(wrapper.get('section[aria-label="Panel"]').classes()).toContain('is-dark')
    expect(soundingAlarms(wrapper)).toEqual([
      'Fire, alarm',
      'Oxygen, warning',
      'Breaker, alarm',
    ])
    expect(wrapper.get('section[aria-label="Alarms"]').classes()).not.toContain('is-dark')
  })

  it('should turn every alarm lamp off, offering the wires on the alarm panel, while its breaker is tripped', async () => {
    const mission = reactiveMission()
    mission.fireWatch.ignite('engine')
    mission.oxygen.level = mission.balance.oxygenWarning - 1
    const wrapper = mountRoom(mission)

    trip(mission, 'alarmPanel')
    await wrapper.vm.$nextTick()

    const alarmPanel = wrapper.get('section[aria-label="Alarms"]')
    expect(alarmLamps(wrapper)).toHaveLength(11)
    expect(alarmLamps(wrapper).every((name) => name.endsWith(', off'))).toBe(true)
    expect(alarmPanel.classes()).toContain('is-dark')
    expect(alarmPanel.find('[aria-label="Alarms breaker, tripped"]').exists()).toBe(true)
    expect(alarmPanel.findComponent(WirePuzzle).exists()).toBe(true)
    expect(dialReading(wrapper, 'Battery')).toBeGreaterThan(0)
  })

  it('should not offer a ping the battery cannot pay for, and light the Low charge lamp', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    expect(wrapper.get('[aria-label="Low charge, off"]').classes()).toContain('is-off')

    mission.grid.battery = mission.balance.sonarPingEnergy - 1
    await wrapper.vm.$nextTick()

    expect(pingButton(wrapper).attributes('disabled')).toBeDefined()
    expect(litPingLamps(wrapper)).toBe(0)
    const sonar = wrapper.get('section[aria-label="Sonar"]')
    expect(sonar.get('[aria-label="Low charge, on"]').classes()).toContain('is-on')
    expect(sonar.text()).not.toContain('Not enough charge')
  })

  it('should keep the Low charge lamp dark while the sonar has no power, low as the battery is', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    mission.grid.battery = mission.balance.sonarPingEnergy - 1
    trip(mission, 'sonar')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[aria-label="Low charge, off"]').exists()).toBe(true)
  })
})
