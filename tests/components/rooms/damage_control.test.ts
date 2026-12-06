import {describe, it, expect} from 'vitest'
import {reactive} from 'vue'
import {mount} from '@vue/test-utils'
import HoldButton from '@/components/controls/hold_button.vue'
import WirePuzzle from '@/components/controls/wire_puzzle.vue'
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
 * The bilge pump's push button.
 * @param wrapper The mounted room.
 */
function pumpButton(wrapper: ReturnType<typeof mountRoom>) {
  return wrapper.get('section[aria-label="Bilge pump"]').getComponent(HoldButton)
}

/**
 * Finds a compartment of the tool rack's cabinet by its name.
 * @param wrapper The mounted room.
 * @param label What pressing it does, such as 'Take the welder'.
 */
function rackButton(wrapper: ReturnType<typeof mountRoom>, label: string) {
  const found = wrapper.get('section[aria-label="Tool rack"]').findAll('button').find((candidate) => candidate.attributes('aria-label') === label)
  if (found === undefined) {
    throw new Error(`No rack button named ${label}`)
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

  it('should pump the bilge for one press of the button, then go dark until it is let go and pressed again', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'damage')
    mission.hull.flood = 50
    const wrapper = mountRoom(mission)

    pumpButton(wrapper).vm.$emit('hold-start')
    await wrapper.vm.$nextTick()
    expect(pumpButton(wrapper).props('lit')).toBe(true)

    run(mission, mission.balance.bilgePressSeconds + 0.5)
    await wrapper.vm.$nextTick()

    expect(mission.hull.flood).toBeCloseTo(50 - mission.balance.pumpPerPress, 0)
    expect(pumpButton(wrapper).props('lit')).toBe(false)
    expect(Number(wrapper.get('[role="meter"][aria-label="Flooding"]').attributes('aria-valuenow'))).toBeCloseTo(mission.hull.flood)

    pumpButton(wrapper).vm.$emit('hold-end')
    pumpButton(wrapper).vm.$emit('hold-start')
    await wrapper.vm.$nextTick()
    expect(pumpButton(wrapper).props('lit')).toBe(true)
  })

  it('should jam the pump, darken it and offer the wires over it while its breaker is tripped', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'damage')
    mission.hull.flood = 50
    const wrapper = mountRoom(mission)
    expect(pumpButton(wrapper).props('disabled')).toBe(false)

    trip(mission, 'bilgePump')
    await wrapper.vm.$nextTick()
    pumpButton(wrapper).vm.$emit('hold-start')
    run(mission, 0.5)
    await wrapper.vm.$nextTick()

    const panel = wrapper.get('section[aria-label="Bilge pump"]')
    expect(pumpButton(wrapper).props('disabled')).toBe(true)
    expect(panel.text()).toContain('No power')
    expect(panel.get('.station-panel-body').attributes('inert')).toBeDefined()
    expect(panel.find('.station-panel-cover').findComponent(WirePuzzle).exists()).toBe(true)
    expect(mission.hull.flood).toBeGreaterThanOrEqual(50)
  })

  it.each([
    'welder',
    'bilgePump',
  ] as const)('should mark the tool rack and pump row as holding a tripped breaker while the %s is out, so phones stack it', async (system) => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)
    expect(wrapper.classes()).not.toContain('has-tripped-pair')

    trip(mission, system)
    await wrapper.vm.$nextTick()
    expect(wrapper.classes()).toContain('has-tripped-pair')

    mission.breakers.reset(system)
    await wrapper.vm.$nextTick()
    expect(wrapper.classes()).not.toContain('has-tripped-pair')
  })

  it('should not stack the tool rack and pump row for a tripped damage board breaker', async () => {
    const mission = reactiveMission()
    const wrapper = mountRoom(mission)

    trip(mission, 'damageBoard')
    await wrapper.vm.$nextTick()

    expect(wrapper.classes()).not.toContain('has-tripped-pair')
  })

  it('should keep the tool rack usable, with the welder\'s wires under it, while the welder breaker is tripped', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'damage')
    const wrapper = mountRoom(mission)

    trip(mission, 'welder')
    await wrapper.vm.$nextTick()

    const rack = wrapper.get('section[aria-label="Tool rack"]')
    expect(rack.find('[aria-label="Welder breaker, tripped"]').exists()).toBe(true)
    expect(rack.find('.station-panel-foot').findComponent(WirePuzzle).exists()).toBe(true)
    await rackButton(wrapper, 'Take the extinguisher').trigger('click')
    expect(mission.crew.tools).toEqual(['extinguisher'])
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

  it('should list the rooms bow first, as the board and the room strip draw the boat', () => {
    const wrapper = mountRoom(reactiveMission())

    expect(wrapper.findAll('.damage-board-room > .damage-board-name').map((plate) => plate.text())).toEqual([
      'Control room',
      'Pilot station',
      'Engine room',
      'Maintenance',
      'Mining room',
      'Damage control',
    ])
    expect(wrapper.findAll('.damage-board-room > .damage-board-short').map((plate) => plate.text())).toEqual([
      'Control',
      'Pilot',
      'Engine',
      'Maint.',
      'Mining',
      'Damage',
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
