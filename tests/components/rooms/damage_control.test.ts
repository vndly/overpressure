import {describe, it, expect} from 'vitest'
import {reactive} from 'vue'
import {mount} from '@vue/test-utils'
import PumpHandle from '@/components/controls/pump_handle.vue'
import DamageControl from '@/components/rooms/damage_control.vue'
import {ROOMS_BOW_TO_STERN, type RoomId, type SystemId} from '@/game/catalog'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

/**
 * A reactive mission on the Kestrel trench, as the game screen makes it, so the room follows its changes.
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
 * Mounts damage control.
 * @param mission The mission aboard.
 */
function mountRoom(mission: Mission) {
  return mount(DamageControl, {
    props: {
      mission: mission,
    },
  })
}

/**
 * Finds a tool rack button by its text.
 * @param wrapper The mounted room.
 * @param text What the button says.
 */
function rackButton(wrapper: ReturnType<typeof mountRoom>, text: string) {
  const found = wrapper.findAll('button.damage-tool').find((candidate) => candidate.text() === text)
  if (found === undefined) {
    throw new Error(`No rack button saying ${text}`)
  }
  return found
}

/**
 * The damage board's lamps for one room, each read out as its name and state.
 * @param wrapper The mounted room.
 * @param roomName The room's name on the board.
 */
function boardLamps(wrapper: ReturnType<typeof mountRoom>, roomName: string): string[] {
  const entry = wrapper.findAll('.damage-board-room').find((candidate) => candidate.get(':scope > .label-plate').text() === roomName)
  if (entry === undefined) {
    throw new Error(`No board entry for ${roomName}`)
  }
  return entry.findAll('[role="img"]').map((lamp) => lamp.attributes('aria-label') ?? '')
}

describe('DamageControl', () => {
  it('should hand a tool over from the rack and take it back', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'damage')
    const wrapper = mountRoom(mission)
    expect(wrapper.text()).toContain('In hand: nothing')

    await rackButton(wrapper, 'Take the welder').trigger('click')

    expect(mission.crew.tools).toEqual(['welder'])
    expect(wrapper.text()).toContain('In hand: welder')

    await rackButton(wrapper, 'Put back the welder').trigger('click')

    expect(mission.crew.tools).toEqual([])
    expect(rackButton(wrapper, 'Take the welder').exists()).toBe(true)
  })

  it('should let a solo player carry both tools at once', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'damage')
    const wrapper = mountRoom(mission)

    await rackButton(wrapper, 'Take the welder').trigger('click')
    await rackButton(wrapper, 'Take the extinguisher').trigger('click')

    expect(wrapper.text()).toContain('In hand: welder and extinguisher')
  })

  it('should not hand over another tool while the hands are full', async () => {
    const mission = reactiveMission(4)
    placePlayer(mission, 'damage')
    const wrapper = mountRoom(mission)

    await rackButton(wrapper, 'Take the extinguisher').trigger('click')

    expect(rackButton(wrapper, 'Take the welder').attributes('disabled')).toBeDefined()
    expect(rackButton(wrapper, 'Put back the extinguisher').attributes('disabled')).toBeUndefined()
  })

  it('should not hand over a tool while the player is in another room', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    await rackButton(wrapper, 'Take the welder').trigger('click')

    expect(mission.crew.tools).toEqual([])
    expect(rackButton(wrapper, 'Take the welder').exists()).toBe(true)
  })

  it('should pump water out of the bilge with each stroke of the handle', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'damage')
    mission.hull.flood = 50
    const wrapper = mountRoom(mission)

    wrapper.getComponent(PumpHandle).vm.$emit('stroke', 1)
    await wrapper.vm.$nextTick()

    expect(mission.hull.flood).toBeCloseTo(50 - mission.balance.pumpPerStroke)
    expect(Number(wrapper.get('[role="meter"][aria-label="Flooding"]').attributes('aria-valuenow'))).toBeCloseTo(mission.hull.flood)
  })

  it('should jam the pump and darken it while its breaker is tripped', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'damage')
    mission.hull.flood = 50
    const wrapper = mountRoom(mission)
    expect(wrapper.getComponent(PumpHandle).props('disabled')).toBe(false)

    trip(mission, 'bilgePump')
    await wrapper.vm.$nextTick()
    wrapper.getComponent(PumpHandle).vm.$emit('stroke', 1)

    expect(wrapper.getComponent(PumpHandle).props('disabled')).toBe(true)
    expect(wrapper.get('section[aria-label="Bilge pump"]').text()).toContain('No power')
    expect(mission.hull.flood).toBe(50)
  })

  it('should light each room\'s fire, leak and breaker lamps on the board', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    expect(boardLamps(wrapper, 'Engine room')).toEqual([
      'Fire, off',
      'Leak, off',
      'Breaker, off',
    ])

    mission.fireWatch.ignite('engine')
    mission.hull.openLeak('mining')
    trip(mission, 'helm')
    await wrapper.vm.$nextTick()

    expect(boardLamps(wrapper, 'Engine room')).toEqual([
      'Fire, flashing',
      'Leak, off',
      'Breaker, off',
    ])
    expect(boardLamps(wrapper, 'Mining room')).toEqual([
      'Fire, off',
      'Leak, flashing',
      'Breaker, off',
    ])
    expect(boardLamps(wrapper, 'Pilot station')).toEqual([
      'Fire, off',
      'Leak, off',
      'Breaker, on',
    ])
  })

  it('should list the rooms stern first, as the board draws the boat', () => {
    const wrapper = mountRoom(reactiveMission())

    expect(wrapper.findAll('.damage-board-room > .damage-board-name').map((plate) => plate.text())).toEqual([
      'Engine room',
      'Maintenance',
      'Damage control',
      'Mining room',
      'Control room',
      'Pilot station',
    ])
    expect(wrapper.findAll('.damage-board-room > .damage-board-short').map((plate) => plate.text())).toEqual([
      'Engine',
      'Maint.',
      'Damage',
      'Mining',
      'Control',
      'Pilot',
    ])
  })

  it('should keep the board dark while it has no power', async () => {
    const mission = reactiveMission()
    mission.fireWatch.ignite('engine')
    const wrapper = mountRoom(mission)

    trip(mission, 'damageBoard')
    await wrapper.vm.$nextTick()

    expect(boardLamps(wrapper, 'Engine room')).toEqual([
      'Fire, off',
      'Leak, off',
      'Breaker, off',
    ])
    expect(wrapper.get('section[aria-label="Damage board"]').text()).toContain('No power')
  })
})
