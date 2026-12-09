import {describe, it, expect} from 'vitest'
import {reactive} from 'vue'
import {mount} from '@vue/test-utils'
import HoldButton from '@/components/controls/hold_button.vue'
import RoomHazards from '@/components/rooms/room_hazards.vue'
import {ROOMS_BOW_TO_STERN, type RoomId} from '@/game/catalog'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

/**
 * A reactive solo mission on the Kestrel trench, as the game screen makes it, so the list follows its changes.
 * The player is put in the pilot station, where the tests start their fires and leaks.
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
 * Mounts the damage station of the pilot station.
 * @param mission The mission aboard.
 */
function mountHazards(mission: Mission) {
  return mount(RoomHazards, {
    props: {
      mission: mission,
      room: 'pilot',
    },
  })
}

/**
 * What the hazard lamps read out, Fire, Leak and Water, in that order.
 * @param wrapper The mounted station.
 */
function hazardLamps(wrapper: ReturnType<typeof mountHazards>): string[] {
  return wrapper.findAll('.room-hazards-lamp').map((lamp) => lamp.attributes('aria-label') ?? '')
}

/**
 * What the tool lamps read out, Extinguisher, Welder and Pump, in that order.
 * @param wrapper The mounted station.
 */
function toolLamps(wrapper: ReturnType<typeof mountHazards>): string[] {
  return wrapper.findAll('.room-hazards-tool').map((lamp) => lamp.attributes('aria-label') ?? '')
}

/**
 * A plate's job button, found by its name.
 * @param wrapper The mounted station.
 * @param label The button's name.
 */
function jobButton(wrapper: ReturnType<typeof mountHazards>, label: string) {
  const button = wrapper.findAllComponents(HoldButton).find((candidate) => candidate.props('label') === label)
  if (button === undefined) {
    throw new Error(`No ${label} button`)
  }
  return button
}

/**
 * A gauge's reading.
 * @param wrapper The mounted station.
 * @param kind The job the gauge's plate does: extinguish, weld or pump.
 */
function gauge(wrapper: ReturnType<typeof mountHazards>, kind: string): number {
  return (wrapper.get(`meter.is-${kind}`).element as HTMLMeterElement).value
}

describe('RoomHazards', () => {
  it('should keep its Fire, Leak and Water plates on the wall while the room is undamaged, lamps dark and buttons dead, whatever burns elsewhere', () => {
    const mission = reactiveMission()
    mission.fireWatch.ignite('engine')
    mission.hull.openLeak('engine')

    const wrapper = mountHazards(mission)

    expect(hazardLamps(wrapper)).toEqual([
      'Fire, off',
      'Leak, off',
      'Water, off',
    ])
    expect(wrapper.findAllComponents(HoldButton).map((button) => [
      button.props('label'),
      button.props('disabled'),
    ])).toEqual([
      [
        'Spray fire',
        true,
      ],
      [
        'Weld leak',
        true,
      ],
      [
        'Pump water',
        true,
      ],
    ])
    expect(gauge(wrapper, 'extinguish')).toBe(0)
    expect(gauge(wrapper, 'weld')).toBe(0)
    expect(gauge(wrapper, 'pump')).toBe(0)
    expect(wrapper.findAll('.hold-button .label-plate').map((plate) => plate.text())).toEqual([
      'Spray',
      'Weld',
      'Pump',
    ])
    expect(wrapper.find('.room-note').exists()).toBe(false)
  })

  it('should flash the lamp of each hazard in the room', () => {
    const mission = reactiveMission()
    mission.hull.openLeak('pilot')
    mission.fireWatch.ignite('pilot')
    mission.hull.water.pilot = 25

    const wrapper = mountHazards(mission)

    expect(hazardLamps(wrapper)).toEqual([
      'Fire, flashing',
      'Leak, flashing',
      'Water, flashing',
    ])
    expect(gauge(wrapper, 'pump')).toBeCloseTo(0.25)
  })

  it('should show how big a fire has grown', () => {
    const mission = reactiveMission()
    mission.fireWatch.ignite('pilot')

    const wrapper = mountHazards(mission)

    expect(gauge(wrapper, 'extinguish')).toBeCloseTo(mission.balance.fireStartIntensity)
  })

  it('should block a job, its tool lamp dark and no words, while its tool is not in hand', () => {
    const mission = reactiveMission()
    mission.fireWatch.ignite('pilot')
    mission.hull.water.pilot = 25
    mission.crew.tools.push('welder')

    const wrapper = mountHazards(mission)

    expect(jobButton(wrapper, 'Spray fire').props('disabled')).toBe(true)
    expect(jobButton(wrapper, 'Pump water').props('disabled')).toBe(true)
    expect(toolLamps(wrapper)).toEqual([
      'Extinguisher, off',
      'Welder, on',
      'Pump, off',
    ])
    expect(wrapper.text()).not.toContain('in hand')
  })

  it('should light the tool lamp of the tool in hand', () => {
    const mission = reactiveMission()
    mission.crew.tools.push('extinguisher')

    const wrapper = mountHazards(mission)

    expect(toolLamps(wrapper)).toEqual([
      'Extinguisher, on',
      'Welder, off',
      'Pump, off',
    ])
  })

  it('should leave the Welder lamp dark, and the weld dead, while the welder has no power, in hand as it is', async () => {
    const mission = reactiveMission()
    mission.crew.tools.push('welder')
    mission.hull.openLeak('pilot')
    const wrapper = mountHazards(mission)
    expect(toolLamps(wrapper)[1]).toBe('Welder, on')

    mission.breakers.tripped.push({
      system: 'welder',
      puzzleSeed: 1,
    })
    await wrapper.vm.$nextTick()
    expect(toolLamps(wrapper)[1]).toBe('Welder, off')
    expect(jobButton(wrapper, 'Weld leak').props('disabled')).toBe(true)

    mission.breakers.tripped = []
    mission.grid.blackout = true
    await wrapper.vm.$nextTick()
    expect(toolLamps(wrapper)[1]).toBe('Welder, off')
    expect(jobButton(wrapper, 'Weld leak').props('disabled')).toBe(true)
  })

  it('should block the job while the player stands in another room', () => {
    const mission = reactiveMission()
    placePlayer(mission, 'engine')
    mission.crew.tools.push('extinguisher')
    mission.fireWatch.ignite('pilot')

    const wrapper = mountHazards(mission)

    expect(jobButton(wrapper, 'Spray fire').props('disabled')).toBe(true)
  })

  it('should spray the fire while the button is held, lit, and stop on release', async () => {
    const mission = reactiveMission()
    mission.crew.tools.push('extinguisher')
    const fire = mission.fireWatch.ignite('pilot')
    const wrapper = mountHazards(mission)
    const button = jobButton(wrapper, 'Spray fire')
    expect(button.props('disabled')).toBe(false)

    button.vm.$emit('hold-start')
    await wrapper.vm.$nextTick()

    expect(mission.isHolding({
      kind: 'extinguish',
      fireId: fire.id,
    })).toBe(true)
    expect(button.props('lit')).toBe(true)

    button.vm.$emit('hold-end')
    await wrapper.vm.$nextTick()

    expect(mission.holding).toBeNull()
    expect(button.props('lit')).toBe(false)
  })

  it('should put the fire out while Spray is held, then let go and kill the button, its lamp dark', async () => {
    const mission = reactiveMission()
    mission.crew.tools.push('extinguisher')
    mission.fireWatch.ignite('pilot')
    const wrapper = mountHazards(mission)

    jobButton(wrapper, 'Spray fire').vm.$emit('hold-start')
    run(mission, mission.balance.fireStartIntensity / mission.balance.extinguishPerSecond * 2)
    await wrapper.vm.$nextTick()

    expect(mission.outcome).toBeNull()
    expect(mission.fireWatch.fires).toHaveLength(0)
    expect(mission.holding).toBeNull()
    expect(hazardLamps(wrapper)[0]).toBe('Fire, off')
    expect(jobButton(wrapper, 'Spray fire').props('disabled')).toBe(true)
    expect(gauge(wrapper, 'extinguish')).toBe(0)
  })

  it('should show the largest leak on its plate and weld that one', async () => {
    const mission = reactiveMission()
    mission.crew.tools.push('welder')
    mission.hull.openLeak('pilot', 0.3)
    mission.hull.openLeak('pilot', 0.9)
    const largest = mission.hull.leaks.find((leak) => leak.size === 0.9)
    const wrapper = mountHazards(mission)

    expect(wrapper.findAll('meter.is-weld')).toHaveLength(1)
    expect(gauge(wrapper, 'weld')).toBe(0.9)
    expect(wrapper.get('.room-hazards-gauge').text()).toBe('Size')

    jobButton(wrapper, 'Weld leak').vm.$emit('hold-start')
    await wrapper.vm.$nextTick()

    expect(mission.holding).toEqual({
      kind: 'weld',
      leakId: largest?.id,
    })
  })

  it('should shrink the leak as it is welded, then let go once it is shut and show the next, for a new press to weld', async () => {
    const mission = reactiveMission()
    mission.crew.tools.push('welder')
    mission.hull.openLeak('pilot', 0.3)
    mission.hull.openLeak('pilot', 1)
    const wrapper = mountHazards(mission)
    expect(gauge(wrapper, 'weld')).toBe(1)

    jobButton(wrapper, 'Weld leak').vm.$emit('hold-start')
    run(mission, mission.balance.weldSeconds / 2)
    await wrapper.vm.$nextTick()

    expect(gauge(wrapper, 'weld')).toBeGreaterThan(0.4)
    expect(gauge(wrapper, 'weld')).toBeLessThan(0.6)

    run(mission, mission.balance.weldSeconds / 2 + 0.2)
    await wrapper.vm.$nextTick()

    expect(mission.outcome).toBeNull()
    expect(mission.hull.leaks.map((leak) => leak.size)).toEqual([0.3])
    expect(mission.holding).toBeNull()
    expect(jobButton(wrapper, 'Weld leak').props('lit')).toBe(false)
    expect(gauge(wrapper, 'weld')).toBe(0.3)
    expect(hazardLamps(wrapper)).toEqual([
      'Fire, off',
      'Leak, flashing',
      'Water, flashing',
    ])

    run(mission, 1)
    expect(mission.hull.leaks.map((leak) => leak.size)).toEqual([0.3])
  })

  it('should keep the leak being welded on its plate, lit, once it shrinks below another, until it is shut', async () => {
    const mission = reactiveMission()
    mission.crew.tools.push('welder')
    mission.hull.openLeak('pilot', 1)
    mission.hull.openLeak('pilot', 0.6)
    const wrapper = mountHazards(mission)

    jobButton(wrapper, 'Weld leak').vm.$emit('hold-start')
    run(mission, mission.balance.weldSeconds * 0.6)
    await wrapper.vm.$nextTick()

    const welded = mission.hull.leaks.find((leak) => mission.isHolding({
      kind: 'weld',
      leakId: leak.id,
    }))
    expect(welded?.size).toBeLessThan(0.6)
    expect(gauge(wrapper, 'weld')).toBeCloseTo(welded?.size ?? -1)
    expect(jobButton(wrapper, 'Weld leak').props('lit')).toBe(true)
  })

  it('should pump while the button is held, then let go once the room is dry, its lamp dark and the plate still there', async () => {
    const mission = reactiveMission()
    mission.crew.tools.push('pump')
    mission.hull.water.pilot = mission.balance.pumpPerSecond * 2
    const wrapper = mountHazards(mission)
    const button = jobButton(wrapper, 'Pump water')
    expect(button.props('disabled')).toBe(false)

    button.vm.$emit('hold-start')
    run(mission, 1)
    await wrapper.vm.$nextTick()

    expect(button.props('lit')).toBe(true)
    expect(gauge(wrapper, 'pump')).toBeCloseTo(mission.balance.pumpPerSecond / 100, 1)

    run(mission, 1.2)
    await wrapper.vm.$nextTick()

    expect(mission.outcome).toBeNull()
    expect(mission.hull.water.pilot).toBe(0)
    expect(mission.holding).toBeNull()
    expect(hazardLamps(wrapper)[2]).toBe('Water, off')
    expect(jobButton(wrapper, 'Pump water').props('disabled')).toBe(true)
  })
})
