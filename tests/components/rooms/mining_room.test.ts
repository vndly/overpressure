import {describe, it, expect, afterEach} from 'vitest'
import {reactive} from 'vue'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import HoldButton from '@/components/controls/hold_button.vue'
import MiningRoom from '@/components/rooms/mining_room.vue'
import {RESOURCE_BALANCE} from '@/game/balance'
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
 * The cells of the manifest row of a resource.
 * @param wrapper The mounted room.
 * @param name The resource's name.
 */
function manifestRow(wrapper: ReturnType<typeof mountRoom>, name: string): string[] {
  const row = wrapper.findAll('.mining-manifest tr').find((candidate) => candidate.get('th').text() === name)
  if (row === undefined) {
    throw new Error(`No manifest row for ${name}`)
  }
  return row.findAll('td').map((cell) => cell.text())
}

describe('MiningRoom', () => {
  enableAutoUnmount(afterEach)

  it('should show the arm camera and say when nothing is within reach', () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    const wrapper = mountRoom(mission)

    expect(wrapper.get('canvas').attributes('aria-label')).toBe('Arm camera')
    expect(armNotes(wrapper)).toEqual(['Nothing within reach of the arm'])
    expect(wrapper.findComponent(HoldButton).exists()).toBe(false)
  })

  it('should offer one extract button for each deposit within reach', () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    hoverOverMethane(mission)
    const wrapper = mountRoom(mission)

    const buttons = wrapper.findAllComponents(HoldButton)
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

    const button = wrapper.getComponent(HoldButton)
    button.vm.$emit('hold-start')
    await wrapper.vm.$nextTick()
    expect(button.props('lit')).toBe(true)

    run(mission, mission.extractTime('methane') + 0.1)
    await wrapper.vm.$nextTick()

    expect(mission.cargo.units.methane).toBe(1)
    expect(wrapper.findAllComponents(HoldButton)).toHaveLength(1)
    expect(manifestRow(wrapper, 'Methane')).toEqual([String(RESOURCE_BALANCE.methane.mass)])
  })

  it('should block the arm and say why while the boat is moving too fast', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    hoverOverMethane(mission)
    const wrapper = mountRoom(mission)

    mission.body.velocityX = mission.balance.steadySpeed + 1
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[aria-label="Steady, off"]').exists()).toBe(true)
    expect(wrapper.findAllComponents(HoldButton).every((button) => button.props('disabled'))).toBe(true)
    expect(armNotes(wrapper)).toEqual([
      'Too fast to mine',
      'Too fast to mine',
    ])
  })

  it('should block the arm while the player is in another room', () => {
    const mission = reactiveMission()
    hoverOverMethane(mission)
    const wrapper = mountRoom(mission)

    expect(wrapper.findAllComponents(HoldButton).every((button) => button.props('disabled'))).toBe(true)
    expect(armNotes(wrapper)).toContain('Only from the mining room')
  })

  it('should block the arm once the hold is full', () => {
    const mission = reactiveMission()
    placePlayer(mission, 'mining')
    hoverOverMethane(mission)
    mission.cargo.units.gold = mission.balance.cargoCapacity / RESOURCE_BALANCE.gold.mass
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
    expect(wrapper.findAllComponents(HoldButton).every((button) => button.props('disabled'))).toBe(true)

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

  it('should list every resource in the hold with its weight in tonnes, and no money or total', () => {
    const mission = reactiveMission()
    mission.cargo.units.gold = 2
    mission.cargo.units.cobalt = 1
    const wrapper = mountRoom(mission)

    expect(wrapper.findAll('.mining-manifest thead th').map((cell) => cell.text())).toEqual([
      'Resource',
      'Weight',
    ])
    expect(manifestRow(wrapper, 'Methane')).toEqual(['0'])
    expect(manifestRow(wrapper, 'Gold')).toEqual([String(2 * RESOURCE_BALANCE.gold.mass)])
    expect(manifestRow(wrapper, 'Cobalt')).toEqual([String(RESOURCE_BALANCE.cobalt.mass)])
    expect(wrapper.find('.mining-manifest tfoot').exists()).toBe(false)
    expect(wrapper.get('.mining-manifest').text()).not.toContain('$')
    expect(Number(wrapper.get('[role="meter"][aria-label="Load"]').attributes('aria-valuenow'))).toBe(mission.cargo.mass)
  })
})
