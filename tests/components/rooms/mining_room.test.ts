import {describe, it, expect, afterEach} from 'vitest'
import {reactive} from 'vue'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import AnalogDial from '@/components/controls/analog_dial.vue'
import HoldButton from '@/components/controls/hold_button.vue'
import WirePuzzle from '@/components/controls/wire_puzzle.vue'
import MiningRoom from '@/components/rooms/mining_room.vue'
import {RESOURCE_BALANCE} from '@/game/balance'
import {RESOURCE_NAMES, RESOURCES, ROOMS_BOW_TO_STERN, type RoomId} from '@/game/catalog'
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
 * Stops the boat in open water just above the first two methane deposits of the shelf, within the arm's reach of both.
 * @param mission The mission.
 */
function hoverOverMethane(mission: Mission): void {
  mission.body.x = 137.5
  mission.body.y = 230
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
 * Mounts the mining room.
 * @param mission The mission aboard.
 */
function mountRoom(mission: Mission) {
  return mount(MiningRoom, {
    props: {
      mission: mission,
    },
  })
}

/**
 * The notes under the arm, each as shown.
 * @param wrapper The mounted room.
 */
function armNotes(wrapper: ReturnType<typeof mountRoom>): string[] {
  return wrapper.findAll('section[aria-label="Robotic arm"] .room-note').map((note) => note.text())
}

/**
 * The reading a dial's needle shows.
 * @param wrapper The mounted room.
 * @param label The dial's name.
 */
function dialReading(wrapper: ReturnType<typeof mountRoom>, label: string): number {
  return Number(wrapper.get(`[role="meter"][aria-label="${label}"]`).attributes('aria-valuenow'))
}

/**
 * Finds a hold button by its name.
 * @param wrapper The mounted room.
 * @param label The button's name.
 */
function holdButton(wrapper: ReturnType<typeof mountRoom>, label: string) {
  const found = wrapper.findAllComponents(HoldButton).find((candidate) => candidate.props('label') === label)
  if (found === undefined) {
    throw new Error(`No hold button named ${label}`)
  }
  return found
}

/**
 * The extract buttons under the arm camera.
 * @param wrapper The mounted room.
 */
function extractButtons(wrapper: ReturnType<typeof mountRoom>) {
  return wrapper.findAllComponents(HoldButton).filter((button) => button.props('label').startsWith('Extract '))
}

/**
 * The note under a resource's gauge and dump button, or null when there is none.
 * @param wrapper The mounted room.
 * @param name The resource's name.
 */
function stowageNote(wrapper: ReturnType<typeof mountRoom>, name: string): string | null {
  const stowage = wrapper.findAll('.mining-stowage').find((candidate) => candidate.find(`[role="meter"][aria-label="${name}"]`).exists())
  if (stowage === undefined) {
    throw new Error(`No gauge named ${name} in the hold`)
  }
  const note = stowage.find('.room-note')
  return note.exists() ? note.text() : null
}

describe('MiningRoom', () => {
  enableAutoUnmount(afterEach)

  it('should show the arm camera and say when nothing is within reach', () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    const wrapper = mountRoom(mission)

    expect(wrapper.get('canvas').attributes('aria-label')).toBe('Arm camera')
    expect(armNotes(wrapper)).toEqual(['Nothing within reach of the arm'])
    expect(extractButtons(wrapper)).toHaveLength(0)
  })

  it('should offer one extract button for each deposit within reach', () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    hoverOverMethane(mission)
    const wrapper = mountRoom(mission)

    const buttons = extractButtons(wrapper)
    expect(mission.depositsInReach).toHaveLength(2)
    expect(buttons.map((button) => button.props('label'))).toEqual([
      'Extract methane',
      'Extract methane',
    ])
    expect(buttons.every((button) => !button.props('disabled'))).toBe(true)
    expect(armNotes(wrapper)).toEqual([])
    expect(wrapper.find('[aria-label="Steady, on"]').exists()).toBe(true)
  })

  it('should pull a deposit into the hold while its button is held', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    hoverOverMethane(mission)
    const wrapper = mountRoom(mission)

    const button = holdButton(wrapper, 'Extract methane')
    button.vm.$emit('hold-start')
    await wrapper.vm.$nextTick()
    expect(button.props('lit')).toBe(true)

    run(mission, mission.extractTime('methane') + 0.1)
    await wrapper.vm.$nextTick()

    expect(mission.cargo.units.methane).toBe(1)
    expect(extractButtons(wrapper)).toHaveLength(1)
    expect(dialReading(wrapper, 'Methane')).toBe(RESOURCE_BALANCE.methane.mass)
  })

  it('should block the arm and say why while the boat is moving too fast', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    hoverOverMethane(mission)
    const wrapper = mountRoom(mission)

    mission.body.velocityX = mission.balance.steadySpeed + 1
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[aria-label="Steady, off"]').exists()).toBe(true)
    expect(extractButtons(wrapper).every((button) => button.props('disabled'))).toBe(true)
    expect(armNotes(wrapper)).toEqual([
      'Too fast to mine',
      'Too fast to mine',
    ])
  })

  it('should block the arm while the player is in another room', () => {
    const mission = reactiveMission()
    hoverOverMethane(mission)
    const wrapper = mountRoom(mission)

    expect(extractButtons(wrapper).every((button) => button.props('disabled'))).toBe(true)
    expect(armNotes(wrapper)).toContain('Only from the mining room')
  })

  it('should block the arm once the hold is full', () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    hoverOverMethane(mission)
    mission.cargo.units.platinum = mission.balance.cargoCapacity / RESOURCE_BALANCE.platinum.mass
    const wrapper = mountRoom(mission)

    expect(armNotes(wrapper)).toContain('The hold is full')
  })

  it('should darken the arm and say why while it has no power', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    hoverOverMethane(mission)
    const wrapper = mountRoom(mission)

    mission.breakers.tripped.push({
      system: 'miningArm',
      puzzleSeed: 1,
    })
    await wrapper.vm.$nextTick()

    expect(wrapper.get('section[aria-label="Robotic arm"]').text()).toContain('No power')
    expect(armNotes(wrapper)[0]).toBe('Robotic arm breaker tripped')
    expect(extractButtons(wrapper).every((button) => button.props('disabled'))).toBe(true)

    mission.breakers.tripped = []
    mission.grid.blackout = true
    await wrapper.vm.$nextTick()

    expect(armNotes(wrapper)[0]).toBe('No power: the battery is flat')
  })

  it('should put the Steady lamp out while the arm has no power, however still the boat', async () => {
    const mission = reactiveMission()
    hoverOverMethane(mission)
    const wrapper = mountRoom(mission)
    expect(wrapper.find('[aria-label="Steady, on"]').exists()).toBe(true)

    mission.breakers.tripped.push({
      system: 'miningArm',
      puzzleSeed: 1,
    })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[aria-label="Steady, off"]').exists()).toBe(true)

    mission.breakers.tripped = []
    mission.grid.blackout = true
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[aria-label="Steady, off"]').exists()).toBe(true)
  })

  it('should show the load and a gauge of each resource\'s weight in tonnes, each on the hold\'s scale, and no money', () => {
    const mission = reactiveMission()
    mission.cargo.units.gold = 2
    mission.cargo.units.platinum = 1
    mission.cargo.units.uranium = 1
    const wrapper = mountRoom(mission)

    const cargo = wrapper.get('section[aria-label="Cargo hold"]')
    expect(cargo.findAll('[role="meter"]').map((dial) => dial.attributes('aria-label'))).toEqual([
      'Load',
      ...RESOURCES.map((resource) => RESOURCE_NAMES[resource]),
    ])
    for (const dial of cargo.findAll('[role="meter"]')) {
      expect(dial.attributes('aria-valuemax')).toBe(String(mission.balance.cargoCapacity))
    }
    expect(dialReading(wrapper, 'Load')).toBe(mission.cargo.mass)
    expect(dialReading(wrapper, 'Methane')).toBe(0)
    expect(dialReading(wrapper, 'Gold')).toBe(2 * RESOURCE_BALANCE.gold.mass)
    expect(dialReading(wrapper, 'Platinum')).toBe(RESOURCE_BALANCE.platinum.mass)
    expect(dialReading(wrapper, 'Uranium')).toBe(RESOURCE_BALANCE.uranium.mass)
    expect(cargo.text()).not.toContain('$')
  })

  it('should mark the hold\'s last share red on the load gauge and on every resource\'s gauge alike', () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    const dials = wrapper.get('section[aria-label="Cargo hold"]').findAllComponents(AnalogDial)

    expect(dials).toHaveLength(RESOURCES.length + 1)
    for (const dial of dials) {
      expect(dial.props('dangerAbove')).toBe(mission.balance.cargoCapacity * (1 - mission.balance.cargoWarningShare))
      expect(dial.findAll('.analog-dial-redline')).toHaveLength(1)
    }
  })

  it('should engrave "Dump" under each gauge, each button still named for its resource', () => {
    const wrapper = mountRoom(reactiveMission())

    const stowages = wrapper.findAll('.mining-stowage')
    expect(stowages.map((stowage) => stowage.get('.hold-button .label-plate').text())).toEqual(RESOURCES.map(() => 'Dump'))
    expect(stowages.map((stowage) => stowage.get('.hold-button-press').attributes('aria-label'))).toEqual(RESOURCES.map((resource) => `Dump ${RESOURCE_NAMES[resource].toLowerCase()}`))
  })

  it('should not dump a resource the hold has none of, leaving its gauge at 0 to say why', () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    mission.cargo.units.gold = 1
    const wrapper = mountRoom(mission)

    expect(holdButton(wrapper, 'Dump gold').props('disabled')).toBe(false)
    expect(stowageNote(wrapper, 'Gold')).toBeNull()
    expect(holdButton(wrapper, 'Dump platinum').props('disabled')).toBe(true)
    expect(dialReading(wrapper, 'Platinum')).toBe(0)
    expect(stowageNote(wrapper, 'Platinum')).toBeNull()
  })

  it('should dump a resource while its button is held, lightening the load', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    mission.cargo.units.gold = 2
    const wrapper = mountRoom(mission)
    const button = holdButton(wrapper, 'Dump gold')

    button.vm.$emit('hold-start')
    await wrapper.vm.$nextTick()
    expect(button.props('lit')).toBe(true)

    run(mission, mission.balance.dumpSecondsPerUnit + 0.1)
    await wrapper.vm.$nextTick()

    expect(mission.cargo.units.gold).toBe(1)
    expect(dialReading(wrapper, 'Gold')).toBe(RESOURCE_BALANCE.gold.mass)
    expect(dialReading(wrapper, 'Load')).toBe(RESOURCE_BALANCE.gold.mass)
  })

  it('should block dumping while the player is in another room', () => {
    const mission = reactiveMission()
    mission.cargo.units.gold = 1
    const wrapper = mountRoom(mission)

    expect(holdButton(wrapper, 'Dump gold').props('disabled')).toBe(true)
    expect(stowageNote(wrapper, 'Gold')).toBe('Only from the mining room')
  })

  it('should not burn methane while the hold has none, leaving its gauge at 0 to say why', () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    mission.reactor.fuel = 50
    const wrapper = mountRoom(mission)

    expect(holdButton(wrapper, 'Burn methane').props('disabled')).toBe(true)
    expect(dialReading(wrapper, 'Methane')).toBe(0)
    expect(wrapper.find('.mining-burn .room-note').exists()).toBe(false)
    expect(wrapper.text()).not.toMatch(/\d+ methane in the hold/)
  })

  it('should not burn methane while the tanks are full, and say why', () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    mission.cargo.units.methane = 1
    mission.reactor.fuel = mission.balance.fuelCapacity
    const wrapper = mountRoom(mission)

    expect(holdButton(wrapper, 'Burn methane').props('disabled')).toBe(true)
    expect(wrapper.get('.mining-burn .room-note').text()).toBe('The tanks are full')
  })

  it('should drop the reason once methane can be burned', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    mission.cargo.units.methane = 1
    mission.reactor.fuel = mission.balance.fuelCapacity
    const wrapper = mountRoom(mission)
    expect(wrapper.find('.mining-burn .room-note').exists()).toBe(true)

    mission.reactor.fuel = 50
    await wrapper.vm.$nextTick()

    expect(holdButton(wrapper, 'Burn methane').props('disabled')).toBe(false)
    expect(wrapper.find('.mining-burn .room-note').exists()).toBe(false)
  })

  it('should feed methane into the reactor while held, the fuel gauge rising, then let go once the hold is empty', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    mission.cargo.units.methane = 1
    mission.reactor.fuel = 50
    const wrapper = mountRoom(mission)
    expect(dialReading(wrapper, 'Fuel')).toBe(50)

    await wrapper.get('button[aria-label="Burn methane"]').trigger('pointerdown', {
      pointerId: 1,
    })
    expect(wrapper.text()).not.toMatch(/\d+ methane in the hold/)
    expect(wrapper.text()).not.toContain('feeding')
    expect(holdButton(wrapper, 'Burn methane').props('lit')).toBe(true)

    run(mission, mission.balance.burnSecondsPerUnit + 0.1)
    await wrapper.vm.$nextTick()

    expect(mission.cargo.units.methane).toBe(0)
    expect(dialReading(wrapper, 'Fuel')).toBeGreaterThan(50 + mission.balance.fuelPerMethane - 1)
    expect(mission.holding).toBeNull()
    expect(holdButton(wrapper, 'Burn methane').props('disabled')).toBe(true)
  })

  it('should read zero on the fuel gauge and dim its panel while its breaker is tripped, leaving the burn button working by hand over the wires', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    mission.reactor.fuel = 50
    mission.cargo.units.methane = 1
    const wrapper = mountRoom(mission)

    mission.breakers.tripped.push({
      system: 'holdFuelGauge',
      puzzleSeed: 1,
    })
    await wrapper.vm.$nextTick()

    const fuel = wrapper.get('section[aria-label="Fuel"]')
    expect(dialReading(wrapper, 'Fuel')).toBe(0)
    expect(fuel.classes('is-dark')).toBe(true)
    expect(fuel.text()).toContain('No power')
    expect(fuel.get('.station-panel-body').attributes('inert')).toBeUndefined()
    expect(fuel.find('.station-panel-foot').findComponent(WirePuzzle).exists()).toBe(true)
    expect(holdButton(wrapper, 'Burn methane').props('disabled')).toBe(false)
    expect(wrapper.get('section[aria-label="Robotic arm"]').classes('is-dark')).toBe(false)
  })

  it('should dim the fuel panel in a blackout, leaving the burn and dump buttons working by hand', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    mission.reactor.fuel = 50
    mission.cargo.units.methane = 1
    const wrapper = mountRoom(mission)

    mission.grid.blackout = true
    await wrapper.vm.$nextTick()

    const fuel = wrapper.get('section[aria-label="Fuel"]')
    expect(fuel.classes('is-dark')).toBe(true)
    expect(fuel.text()).toContain('No power')
    expect(dialReading(wrapper, 'Fuel')).toBe(0)
    expect(holdButton(wrapper, 'Burn methane').props('disabled')).toBe(false)
    expect(holdButton(wrapper, 'Dump methane').props('disabled')).toBe(false)
  })
})
