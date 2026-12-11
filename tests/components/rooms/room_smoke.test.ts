import {describe, it, expect} from 'vitest'
import {nextTick, reactive} from 'vue'
import {mount} from '@vue/test-utils'
import RoomSmoke from '@/components/rooms/room_smoke.vue'
import {ROOMS_BOW_TO_STERN, type RoomId} from '@/game/catalog'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

/**
 * A reactive solo mission on the Kestrel trench, as the game screen makes it, with the player in the engine room.
 */
function reactiveMission(): Mission {
  const mission = reactive(new Mission({
    layout: KESTREL_TRENCH,
    crewSize: 1,
    seed: 1,
  })) as Mission
  placePlayer(mission, 'engine')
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
 * The smoke's canvas.
 * @param mission The mission it shows.
 */
function mountSmoke(mission: Mission) {
  return mount(RoomSmoke, {
    props: {
      mission: mission,
    },
  })
}

describe('RoomSmoke', () => {
  it('should show nothing in a room with no smoke', () => {
    const wrapper = mountSmoke(reactiveMission())

    expect((wrapper.element as HTMLElement).style.display).toBe('none')
  })

  it('should hide as much of the room as its smoke is thick, up to the smoke\'s thickness', async () => {
    const mission = reactiveMission()
    const wrapper = mountSmoke(mission)

    mission.fireWatch.smoke.engine = 0.5
    await nextTick()
    const element = wrapper.element as HTMLElement
    expect(element.style.display).toBe('')
    expect(Number(element.style.opacity)).toBeCloseTo(mission.balance.smokeThickness * 0.5)
    expect(wrapper.attributes('aria-hidden')).toBe('true')

    mission.fireWatch.smoke.engine = 1
    await nextTick()
    expect(Number(element.style.opacity)).toBeCloseTo(mission.balance.smokeThickness)
  })

  it('should show the smoke of the room the player stands in, and none on the way between rooms', async () => {
    const mission = reactiveMission()
    const wrapper = mountSmoke(mission)
    mission.fireWatch.smoke.pilot = 1
    await nextTick()
    expect((wrapper.element as HTMLElement).style.display).toBe('none')

    mission.walkTo('pilot')
    mission.crew.position = (ROOMS_BOW_TO_STERN.indexOf('engine') + ROOMS_BOW_TO_STERN.indexOf('pilot')) / 2
    await nextTick()
    expect(mission.here).toBeNull()
    expect((wrapper.element as HTMLElement).style.display).toBe('none')

    placePlayer(mission, 'pilot')
    await nextTick()
    expect(Number((wrapper.element as HTMLElement).style.opacity)).toBeCloseTo(mission.balance.smokeThickness)
  })
})
