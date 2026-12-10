import {describe, it, expect} from 'vitest'
import {reactive} from 'vue'
import {mount} from '@vue/test-utils'
import WirePuzzle from '@/components/controls/wire_puzzle.vue'
import SystemPanel from '@/components/rooms/system_panel.vue'
import {ROOMS_BOW_TO_STERN, type RoomId, type SystemId} from '@/game/catalog'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

/**
 * A reactive solo mission on the Kestrel trench, as the game screen makes it, so the panel follows its changes.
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
 * Trips a breaker with a known puzzle.
 * @param mission The mission.
 * @param system The system cut off.
 * @param puzzleSeed Shuffles the reset puzzle's wires.
 */
function trip(mission: Mission, system: SystemId, puzzleSeed = 7): void {
  mission.breakers.tripped.push({
    system: system,
    puzzleSeed: puzzleSeed,
  })
}

/**
 * Mounts the panel of one system around a stand-in control.
 * @param mission The mission aboard.
 * @param system The system behind the panel's breaker.
 * @param options How the room sets the panel up.
 * @param options.dark Whether the room dims the panel.
 * @param options.handControls Whether the panel's controls work by hand without power.
 */
function mountPanel(mission: Mission, system: SystemId, options: {dark?: boolean,
  handControls?: boolean} = {}) {
  return mount(SystemPanel, {
    props: {
      mission: mission,
      system: system,
      title: 'Scope',
      dark: options.dark,
      handControls: options.handControls,
    },
    slots: {
      default: '<button type="button" class="stand-in">Work</button>',
    },
  })
}

describe('SystemPanel', () => {
  it('should show its controls under its name plate, with a green breaker lamp set into the plate left of the name', () => {
    const wrapper = mountPanel(reactiveMission(), 'sonar')
    const plate = wrapper.get('.station-panel-head .label-plate')

    expect(plate.text()).toBe('Scope')
    expect(plate.element.firstElementChild?.getAttribute('aria-label')).toBe('Sonar breaker, on')
    expect(plate.get('[aria-label="Sonar breaker, on"]').classes()).toContain('is-on')
    expect(plate.get('h2').text()).toBe('Scope')
    expect(wrapper.find('.station-panel-body button.stand-in').exists()).toBe(true)
    expect(wrapper.findComponent(WirePuzzle).exists()).toBe(false)
  })

  it('should flash its lamp red and lay the wires to match over its dead controls once tripped', async () => {
    const mission = reactiveMission()
    const wrapper = mountPanel(mission, 'sonar', {
      dark: true,
    })

    trip(mission, 'sonar', 42)
    await wrapper.vm.$nextTick()

    expect(wrapper.get('[aria-label="Sonar breaker, tripped"]').classes()).toContain('is-blink')
    expect(wrapper.get('.station-panel-cover .label-plate').text()).toBe('Sonar breaker')
    expect(wrapper.get('.station-panel-body').attributes('inert')).toBeDefined()
    const puzzle = wrapper.get('.station-panel-cover').getComponent(WirePuzzle)
    expect(puzzle.props('wireCount')).toBe(mission.wiresPerBreaker)
    expect(puzzle.props('seed')).toBe(42)
    expect(wrapper.classes()).toContain('is-dark')
    expect(wrapper.text()).not.toContain('tripped')
    expect(wrapper.text()).not.toContain('No power')
  })

  it('should put the wires under controls that still work by hand, leaving them usable', async () => {
    const mission = reactiveMission()
    const wrapper = mountPanel(mission, 'steamGauges', {
      handControls: true,
    })

    trip(mission, 'steamGauges')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.station-panel-cover').exists()).toBe(false)
    expect(wrapper.get('.station-panel-foot').findComponent(WirePuzzle).exists()).toBe(true)
    expect(wrapper.get('.station-panel-body').attributes('inert')).toBeUndefined()
  })

  it('should ignore the breakers of other systems', async () => {
    const mission = reactiveMission()
    const wrapper = mountPanel(mission, 'sonar')

    trip(mission, 'controlPanel')
    trip(mission, 'helm')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[aria-label="Sonar breaker, on"]').exists()).toBe(true)
    expect(wrapper.findComponent(WirePuzzle).exists()).toBe(false)
  })

  it('should reset the breaker once its wires are matched in its room', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'control')
    trip(mission, 'sonar')
    const wrapper = mountPanel(mission, 'sonar')

    wrapper.getComponent(WirePuzzle).vm.$emit('solved')
    await wrapper.vm.$nextTick()

    expect(mission.breakers.isOn('sonar')).toBe(true)
    expect(wrapper.find('[aria-label="Sonar breaker, on"]').exists()).toBe(true)
    expect(wrapper.findComponent(WirePuzzle).exists()).toBe(false)
    expect(wrapper.get('.station-panel-body').attributes('inert')).toBeUndefined()
  })

  it('should not reset the breaker while the player is in another room', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'engine')
    trip(mission, 'sonar')
    const wrapper = mountPanel(mission, 'sonar')

    wrapper.getComponent(WirePuzzle).vm.$emit('solved')
    await wrapper.vm.$nextTick()

    expect(mission.breakers.isOn('sonar')).toBe(false)
    expect(wrapper.findComponent(WirePuzzle).exists()).toBe(true)
  })

  it('should put its breaker lamp out in a blackout, tripped or not, and light it again once power returns', async () => {
    const mission = reactiveMission()
    trip(mission, 'helm')
    const sonar = mountPanel(mission, 'sonar')
    const helm = mountPanel(mission, 'helm')

    mission.grid.blackout = true
    await sonar.vm.$nextTick()

    expect(sonar.find('[aria-label="Sonar breaker, off"]').exists()).toBe(true)
    expect(helm.find('[aria-label="Helm breaker, off"]').exists()).toBe(true)
    expect(helm.findComponent(WirePuzzle).exists()).toBe(true)

    mission.grid.blackout = false
    await sonar.vm.$nextTick()

    expect(sonar.find('[aria-label="Sonar breaker, on"]').exists()).toBe(true)
    expect(helm.find('[aria-label="Helm breaker, tripped"]').exists()).toBe(true)
  })

  it('should offer fresh wires when the breaker trips again', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'control')
    trip(mission, 'sonar', 11)
    const wrapper = mountPanel(mission, 'sonar')

    wrapper.getComponent(WirePuzzle).vm.$emit('solved')
    trip(mission, 'sonar', 22)
    await wrapper.vm.$nextTick()

    expect(wrapper.getComponent(WirePuzzle).props('seed')).toBe(22)
  })
})
