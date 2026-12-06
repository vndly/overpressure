import {describe, it, expect} from 'vitest'
import {reactive} from 'vue'
import {mount} from '@vue/test-utils'
import WirePuzzle from '@/components/controls/wire_puzzle.vue'
import BreakerPanel from '@/components/rooms/breaker_panel.vue'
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
 * Mounts the breaker box of a room.
 * @param mission The mission aboard.
 * @param room Whose box it is.
 */
function mountPanel(mission: Mission, room: RoomId) {
  return mount(BreakerPanel, {
    props: {
      mission: mission,
      room: room,
    },
  })
}

describe('BreakerPanel', () => {
  it('should show a green lamp for each system wired to its room', () => {
    const wrapper = mountPanel(reactiveMission(), 'control')

    const lamps = wrapper.findAll('.breaker-panel-list [role="img"]').map((lamp) => lamp.attributes('aria-label'))
    expect(lamps).toEqual([
      'Chart table, on',
      'Sonar, on',
      'Status panel, on',
    ])
    expect(wrapper.findComponent(WirePuzzle).exists()).toBe(false)
  })

  it('should flash a tripped breaker and offer its wires to match', async () => {
    const mission = reactiveMission()
    const wrapper = mountPanel(mission, 'control')

    trip(mission, 'sonar', 42)
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[aria-label="Sonar, flashing"]').exists()).toBe(true)
    expect(wrapper.get('.breaker-panel-hint').text()).toBe('Sonar breaker tripped')
    const puzzle = wrapper.getComponent(WirePuzzle)
    expect(puzzle.props('wireCount')).toBe(mission.wiresPerBreaker)
    expect(puzzle.props('seed')).toBe(42)
  })

  it('should ignore breakers tripped in other rooms', async () => {
    const mission = reactiveMission()
    const wrapper = mountPanel(mission, 'control')

    trip(mission, 'helm')
    await wrapper.vm.$nextTick()

    expect(wrapper.findComponent(WirePuzzle).exists()).toBe(false)
    expect(wrapper.text()).not.toContain('tripped')
  })

  it('should reset the breaker once its wires are matched in its room', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'control')
    trip(mission, 'sonar')
    const wrapper = mountPanel(mission, 'control')

    wrapper.getComponent(WirePuzzle).vm.$emit('solved')
    await wrapper.vm.$nextTick()

    expect(mission.breakers.isOn('sonar')).toBe(true)
    expect(wrapper.find('[aria-label="Sonar, on"]').exists()).toBe(true)
    expect(wrapper.findComponent(WirePuzzle).exists()).toBe(false)
  })

  it('should not reset the breaker while the player is in another room', async () => {
    const mission = reactiveMission()
    trip(mission, 'sonar')
    const wrapper = mountPanel(mission, 'control')

    wrapper.getComponent(WirePuzzle).vm.$emit('solved')
    await wrapper.vm.$nextTick()

    expect(mission.breakers.isOn('sonar')).toBe(false)
    expect(wrapper.findComponent(WirePuzzle).exists()).toBe(true)
  })

  it('should work on the oldest trip first, then offer the next one', async () => {
    const mission = reactiveMission()
    placePlayer(mission, 'control')
    trip(mission, 'chart', 11)
    trip(mission, 'sonar', 22)
    const wrapper = mountPanel(mission, 'control')

    expect(wrapper.get('.breaker-panel-hint').text()).toBe('Chart table breaker tripped')

    wrapper.getComponent(WirePuzzle).vm.$emit('solved')
    await wrapper.vm.$nextTick()

    expect(mission.breakers.isOn('chart')).toBe(true)
    expect(mission.breakers.isOn('sonar')).toBe(false)
    expect(wrapper.get('.breaker-panel-hint').text()).toBe('Sonar breaker tripped')
    expect(wrapper.getComponent(WirePuzzle).props('seed')).toBe(22)
  })
})
