import {describe, it, expect} from 'vitest'
import {reactive} from 'vue'
import {mount} from '@vue/test-utils'
import CrankWheel from '@/components/controls/crank_wheel.vue'
import HoldButton from '@/components/controls/hold_button.vue'
import ValveWheel from '@/components/controls/valve_wheel.vue'
import WirePuzzle from '@/components/controls/wire_puzzle.vue'
import EngineRoom from '@/components/rooms/engine_room.vue'
import {ROOMS_BOW_TO_STERN, type RoomId} from '@/game/catalog'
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
 * Runs a mission for a while.
 * @param mission The mission.
 * @param seconds How long.
 */
function run(mission: Mission, seconds: number): void {
  for (let time = 0; time < seconds; time += Mission.STEP_SECONDS) {
    mission.step(Mission.STEP_SECONDS)
  }
}

/**
 * Mounts the engine room.
 * @param mission The mission aboard.
 */
function mountRoom(mission: Mission) {
  return mount(EngineRoom, {
    props: {
      mission: mission,
    },
  })
}

/**
 * Finds the power valve, a crank wheel.
 * @param wrapper The mounted room.
 */
function powerValve(wrapper: ReturnType<typeof mountRoom>) {
  const found = wrapper.findAllComponents(CrankWheel).find((candidate) => candidate.props('label') === 'Power valve')
  if (found === undefined) {
    throw new Error('No crank wheel named Power valve')
  }
  return found
}

/**
 * Finds the vent valve, a brass handwheel.
 * @param wrapper The mounted room.
 */
function ventValve(wrapper: ReturnType<typeof mountRoom>) {
  const found = wrapper.findAllComponents(ValveWheel).find((candidate) => candidate.props('label') === 'Vent valve')
  if (found === undefined) {
    throw new Error('No handwheel named Vent valve')
  }
  return found
}

/**
 * The reading a dial's needle shows.
 * @param wrapper The mounted room.
 * @param label The dial's name.
 */
function dialReading(wrapper: ReturnType<typeof mountRoom>, label: string): number {
  return Number(wrapper.get(`[role="meter"][aria-label="${label}"]`).attributes('aria-valuenow'))
}

describe('EngineRoom', () => {
  it('should raise the reactor power when the power valve turns clockwise', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'engine')
    const wrapper = mountRoom(mission)
    expect(dialReading(wrapper, 'Power')).toBeCloseTo(mission.balance.startPower * 100)

    powerValve(wrapper).vm.$emit('turn', Math.PI * 2)
    await wrapper.vm.$nextTick()

    const power = mission.balance.startPower + mission.balance.powerPerValveTurn
    expect(mission.reactor.power).toBeCloseTo(power)
    expect(dialReading(wrapper, 'Power')).toBeCloseTo(power * 100)
  })

  it('should release steam pressure when the vent valve turns', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'engine')
    mission.reactor.pressure = 60
    const wrapper = mountRoom(mission)

    ventValve(wrapper).vm.$emit('turn', -Math.PI)
    await wrapper.vm.$nextTick()

    const pressure = 60 - mission.balance.ventPerTurn / 2
    expect(mission.reactor.pressure).toBeCloseTo(pressure)
    expect(dialReading(wrapper, 'Steam pressure')).toBeCloseTo(pressure)
  })

  it('should leave the valves alone while the player is in another room', () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    powerValve(wrapper).vm.$emit('turn', Math.PI * 2)
    ventValve(wrapper).vm.$emit('turn', Math.PI * 2)

    expect(mission.reactor.power).toBe(mission.balance.startPower)
    expect(mission.reactor.pressure).toBe(mission.balance.pressureStart)
  })

  it('should not burn methane while the hold has none, and say why', () => {
    const mission = reactiveMission()
    placePlayer(mission, 'engine')
    const wrapper = mountRoom(mission)

    expect(wrapper.getComponent(HoldButton).props('disabled')).toBe(true)
    expect(wrapper.get('.engine-burn').text()).toContain('No methane in the hold')
    expect(wrapper.text()).not.toMatch(/\d+ methane in the hold/)
  })

  it('should drop the reason once methane can be burned', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'engine')
    mission.reactor.fuel = 50
    const wrapper = mountRoom(mission)

    mission.cargo.units.methane = 1
    await wrapper.vm.$nextTick()

    expect(wrapper.getComponent(HoldButton).props('disabled')).toBe(false)
    expect(wrapper.find('.engine-burn .room-note').exists()).toBe(false)
  })

  it('should feed methane into the reactor while held, then let go once the hold is empty', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'engine')
    mission.cargo.units.methane = 1
    mission.reactor.fuel = 50
    const wrapper = mountRoom(mission)
    const button = wrapper.get('button[aria-label="Burn methane"]')

    await button.trigger('pointerdown', {
      pointerId: 1,
    })
    expect(wrapper.text()).not.toMatch(/\d+ methane in the hold/)
    expect(wrapper.text()).not.toContain('feeding')
    expect(wrapper.getComponent(HoldButton).props('lit')).toBe(true)

    run(mission, mission.balance.burnSecondsPerUnit + 0.1)
    await wrapper.vm.$nextTick()

    expect(mission.cargo.units.methane).toBe(0)
    expect(mission.reactor.fuel).toBeGreaterThan(50 + mission.balance.fuelPerMethane - 1)
    expect(mission.holding).toBeNull()
    expect(wrapper.getComponent(HoldButton).props('disabled')).toBe(true)
  })

  it('should show whether the reactor is running, shut down or stopped', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    expect(wrapper.find('[aria-label="Running, on"]').exists()).toBe(true)

    mission.reactor.shutdownSeconds = 3
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[aria-label="Shut down, flashing"]').exists()).toBe(true)

    mission.reactor.shutdownSeconds = 0
    mission.reactor.fuel = 0
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[aria-label="Stopped, off"]').exists()).toBe(true)
  })

  it.each([
    [
      'reactorGauges',
      'Reactor',
      ['Power'],
    ],
    [
      'steamGauges',
      'Steam',
      ['Steam pressure'],
    ],
    [
      'fuelGauges',
      'Fuel',
      ['Fuel'],
    ],
    [
      'batteryGauges',
      'Battery',
      [
        'Charge',
        'Load',
      ],
    ],
  ] as const)('should read zero only on the %s panel\'s gauges while its breaker is tripped', async (system, panel, labels) => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    const allLabels = [
      'Power',
      'Steam pressure',
      'Fuel',
      'Charge',
      'Load',
    ]
    const before = new Map(allLabels.map((label) => [
      label,
      dialReading(wrapper, label),
    ]))

    mission.breakers.tripped.push({
      system: system,
      puzzleSeed: 1,
    })
    await wrapper.vm.$nextTick()

    for (const label of allLabels) {
      expect(dialReading(wrapper, label)).toBe((labels as readonly string[]).includes(label) ? 0 : before.get(label))
    }
    expect(wrapper.get(`section[aria-label="${panel}"]`).findComponent(WirePuzzle).exists()).toBe(true)
  })

  it.each([
    [
      'reactorGauges',
      'has-tripped-top-pair',
    ],
    [
      'steamGauges',
      'has-tripped-top-pair',
    ],
    [
      'batteryGauges',
      'has-tripped-bottom-pair',
    ],
    [
      'fuelGauges',
      'has-tripped-bottom-pair',
    ],
  ] as const)('should mark the row holding the %s panel while its breaker is tripped, so phones stack that row only', async (system, rowClass) => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    expect(wrapper.classes()).not.toContain('has-tripped-top-pair')
    expect(wrapper.classes()).not.toContain('has-tripped-bottom-pair')

    mission.breakers.tripped.push({
      system: system,
      puzzleSeed: 1,
    })
    await wrapper.vm.$nextTick()

    expect(wrapper.classes()).toContain(rowClass)
    expect(wrapper.classes()).not.toContain(rowClass === 'has-tripped-top-pair' ? 'has-tripped-bottom-pair' : 'has-tripped-top-pair')
  })

  it('should keep the hand valves and the burn button usable while their panel\'s breaker is tripped', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    for (const system of [
      'reactorGauges',
      'steamGauges',
      'fuelGauges',
    ] as const) {
      mission.breakers.tripped.push({
        system: system,
        puzzleSeed: 1,
      })
    }
    await wrapper.vm.$nextTick()

    for (const panel of [
      'Reactor',
      'Steam',
      'Fuel',
    ]) {
      const section = wrapper.get(`section[aria-label="${panel}"]`)
      expect(section.get('.station-panel-body').attributes('inert')).toBeUndefined()
      expect(section.find('.station-panel-foot').findComponent(WirePuzzle).exists()).toBe(true)
    }
  })

  it.each([
    [
      'reactorGauges',
      'Reactor',
    ],
    [
      'steamGauges',
      'Steam',
    ],
    [
      'fuelGauges',
      'Fuel',
    ],
    [
      'batteryGauges',
      'Battery',
    ],
  ] as const)('should dim only the %s panel and say it has no power while its breaker is tripped', async (system, panel) => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    mission.breakers.tripped.push({
      system: system,
      puzzleSeed: 1,
    })
    await wrapper.vm.$nextTick()

    for (const other of [
      'Reactor',
      'Steam',
      'Fuel',
      'Battery',
    ]) {
      const section = wrapper.get(`section[aria-label="${other}"]`)
      expect(section.classes('is-dark')).toBe(other === panel)
      expect(section.text().includes('No power')).toBe(other === panel)
    }
  })

  it('should dim every panel in a blackout, leaving the valves and the burn button working by hand', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'engine')
    mission.reactor.fuel = 50
    mission.cargo.units.methane = 1
    const wrapper = mountRoom(mission)

    mission.grid.blackout = true
    await wrapper.vm.$nextTick()

    for (const panel of [
      'Reactor',
      'Steam',
      'Fuel',
      'Battery',
    ]) {
      const section = wrapper.get(`section[aria-label="${panel}"]`)
      expect(section.classes('is-dark')).toBe(true)
      expect(section.text()).toContain('No power')
    }
    expect(wrapper.getComponent(HoldButton).props('disabled')).toBe(false)
    powerValve(wrapper).vm.$emit('turn', Math.PI * 2)
    expect(mission.reactor.power).toBeCloseTo(mission.balance.startPower + mission.balance.powerPerValveTurn)
  })

  it('should put the reactor lamp out while the reactor gauges have no power', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    expect(wrapper.find('[aria-label="Running, on"]').exists()).toBe(true)

    mission.breakers.tripped.push({
      system: 'reactorGauges',
      puzzleSeed: 1,
    })
    mission.reactor.shutdownSeconds = 3
    await wrapper.vm.$nextTick()

    expect(wrapper.get('.engine-lamp').attributes('aria-label')).toMatch(/, off$/)
  })
})
