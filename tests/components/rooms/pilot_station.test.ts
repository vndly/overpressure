import {describe, it, expect} from 'vitest'
import {reactive, ref, type Component} from 'vue'
import {mount, type VueWrapper} from '@vue/test-utils'
import ControlLever from '@/components/controls/control_lever.vue'
import WirePuzzle from '@/components/controls/wire_puzzle.vue'
import {CREW_NAMES} from '@/components/crew/crew_names_key'
import PilotStation from '@/components/rooms/pilot_station.vue'
import {ROOMS_BOW_TO_STERN, type RoomId, type SystemId} from '@/game/catalog'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

/**
 * A reactive crew of two's mission as crew member 0's computer sees it, both standing in a room.
 * @param room Where both stand.
 */
function crewOfTwoIn(room: RoomId): Mission {
  const mission = reactive(new Mission({
    layout: KESTREL_TRENCH,
    crewSize: 2,
    seed: 1,
    crewMembers: 2,
    localMember: 0,
  })) as Mission
  for (const member of mission.crewMembers) {
    member.destination = room
    member.position = ROOMS_BOW_TO_STERN.indexOf(room)
  }
  return mission
}

/**
 * Mounts a room on a crew's mission, the crew named Sam and Ana.
 * @param room The room's view.
 * @param mission The mission.
 */
function mountForCrew(room: Component, mission: Mission) {
  return mount(room, {
    props: {
      mission: mission,
    },
    global: {
      provide: {
        [CREW_NAMES]: ref([
          'Sam',
          'Ana',
        ]),
      },
    },
  })
}

/**
 * The crewmates' name plates pinned to the room's controls, each as the box it is pinned to and the name.
 * @param wrapper The mounted room.
 * @param host The class of the box round the control.
 */
function pinsIn(wrapper: VueWrapper, host: string): string[] {
  return wrapper.findAll(`.${host}`).flatMap((box) => box.findAll('.crew-pin').map((pin) => pin.text()))
}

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

  it('should flood the tanks when the ballast lever is pushed down and blow them when it is pulled up', async () => {
    const mission = reactiveMission()
    const wrapper = mountStation(mission)
    expect(lever(wrapper, 'Ballast').props('modelValue')).toBeCloseTo(1 - mission.balance.ballastStartFill)

    lever(wrapper, 'Ballast').vm.$emit('update:modelValue', 0.2)
    await wrapper.vm.$nextTick()

    expect(mission.helm.ballast).toBeCloseTo(0.8)
    expect(lever(wrapper, 'Ballast').props('modelValue')).toBeCloseTo(0.2)

    lever(wrapper, 'Ballast').vm.$emit('update:modelValue', 1)
    expect(mission.helm.ballast).toBe(0)
  })

  it('should show how full the tanks really are on the ballast lever\'s pointer', async () => {
    const mission = reactiveMission()
    const wrapper = mountStation(mission)

    mission.helm.actualBallast = 0.25
    await wrapper.vm.$nextTick()

    expect(lever(wrapper, 'Ballast').props('actual')).toBeCloseTo(0.75)
  })

  it('should leave the levers alone while the player is in another room', () => {
    const mission = reactiveMission()
    placePlayer(mission, 'engine')
    const wrapper = mountStation(mission)

    lever(wrapper, 'Thrust').vm.$emit('update:modelValue', 1)
    lever(wrapper, 'Ballast').vm.$emit('update:modelValue', 1)

    expect(mission.helm.thrust).toBe(0)
    expect(mission.helm.ballast).toBe(mission.balance.ballastStartFill)
  })

  it('should read how much heavier or lighter the boat is than the water it displaces', async () => {
    const mission = reactiveMission()
    const wrapper = mountStation(mission)
    expect(wrapper.find('[role="meter"][aria-label="Heading"]').exists()).toBe(false)
    expect(dialReading(wrapper, 'Buoyancy')).toBeCloseTo(0)

    mission.cargo.add('gold')
    await wrapper.vm.$nextTick()
    expect(dialReading(wrapper, 'Buoyancy')).toBeCloseTo(mission.weights.imbalance)
    expect(dialReading(wrapper, 'Buoyancy')).toBeGreaterThan(0)

    mission.helm.actualBallast = 0
    await wrapper.vm.$nextTick()
    expect(dialReading(wrapper, 'Buoyancy')).toBe(-40)
  })

  it('should light the Hydraulics lamp amber while low pressure slows the levers and flash it red while none sticks them', async () => {
    const mission = reactiveMission()
    const wrapper = mountStation(mission)
    const lamp = () => wrapper.get('section[aria-label="Helm"] [aria-label^="Hydraulics"]')
    expect(lamp().attributes('aria-label')).toBe('Hydraulics, off')

    mission.hydraulics.pressure = mission.balance.hydraulicsSlowBelow / 2
    await wrapper.vm.$nextTick()
    expect(lamp().attributes('aria-label')).toBe('Hydraulics, on')
    expect(lamp().get('.indicator-lamp-light').attributes('style')).toContain('--color-lamp')

    mission.hydraulics.pressure = 0
    await wrapper.vm.$nextTick()
    expect(lamp().attributes('aria-label')).toBe('Hydraulics, flashing')
    expect(lamp().get('.indicator-lamp-light').attributes('style')).toContain('--color-alarm')
    expect(wrapper.text()).not.toContain('hydraulic pressure')
  })

  it('should put the Hydraulics lamp out while the helm has no power, however low the pressure', async () => {
    const mission = reactiveMission()
    const wrapper = mountStation(mission)

    mission.hydraulics.pressure = 0
    trip(mission, 'helm')
    await wrapper.vm.$nextTick()

    expect(wrapper.get('section[aria-label="Helm"] [aria-label="Hydraulics, off"]').classes()).toContain('is-off')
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
    expect(dialReading(wrapper, 'Buoyancy')).toBe(0)
    expect(wrapper.find('[aria-label="Depth limit, off"]').exists()).toBe(true)
    expect(wrapper.get('section[aria-label="Indicators"]').classes()).toContain('is-dark')
  })

  it('should darken the helm while its breaker is tripped', async () => {
    const mission = reactiveMission()
    const wrapper = mountStation(mission)
    expect(wrapper.get('section[aria-label="Helm"]').classes()).not.toContain('is-dark')

    trip(mission, 'helm')
    await wrapper.vm.$nextTick()

    expect(wrapper.get('section[aria-label="Helm"]').classes()).toContain('is-dark')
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

    const gauges = wrapper.get('section[aria-label="Indicators"]')
    expect(gauges.find('[aria-label="Indicators breaker, tripped"]').exists()).toBe(true)
    expect(gauges.get('.station-panel-body').attributes('inert')).toBeDefined()
    expect(gauges.find('.station-panel-cover').findComponent(WirePuzzle).exists()).toBe(true)
  })

  describe('crewmates', () => {
    it('should pin a crewmate\'s name plate to a lever they set, for a moment after their hand leaves it', async () => {
      const mission = crewOfTwoIn('pilot')
      mission.apply(1, {
        kind: 'thrust',
        value: 0.5,
      })
      const wrapper = mountForCrew(PilotStation, mission)

      expect(pinsIn(wrapper, 'pilot-lever')).toEqual(['Ana'])
      expect(wrapper.findAll('.pilot-lever')[0]?.find('.crew-pin').exists()).toBe(true)

      mission.time += 1
      await wrapper.vm.$nextTick()
      expect(pinsIn(wrapper, 'pilot-lever')).toEqual(['Ana'])

      mission.time += 1
      await wrapper.vm.$nextTick()
      expect(pinsIn(wrapper, 'pilot-lever')).toEqual([])
    })

    it('should pin no plate for the player\'s own hand on a lever', () => {
      const mission = crewOfTwoIn('pilot')
      mission.setBallast(0.4)

      expect(pinsIn(mountForCrew(PilotStation, mission), 'pilot-lever')).toEqual([])
    })
  })
})
