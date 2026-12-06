import {describe, it, expect, vi, afterEach} from 'vitest'
import {reactive} from 'vue'
import {mount} from '@vue/test-utils'
import RoomStrip from '@/components/hud/room_strip.vue'
import ExtinguisherDrawing from '@/components/rooms/extinguisher_drawing.vue'
import PumpDrawing from '@/components/rooms/pump_drawing.vue'
import WelderDrawing from '@/components/rooms/welder_drawing.vue'
import type {ToolId} from '@/game/catalog'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

/**
 * A reactive mission on the Kestrel trench, as the game screen makes it, so the strip follows its changes.
 * The player starts in the control room.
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
 * Mounts the strip.
 * @param mission The mission aboard.
 * @param muted Whether sound is off.
 * @param pausable Whether the mission can be paused.
 */
function mountStrip(mission: Mission, muted = false, pausable = true) {
  return mount(RoomStrip, {
    props: {
      mission: mission,
      muted: muted,
      pausable: pausable,
    },
  })
}

/**
 * Finds a room's button by the room's name.
 * @param wrapper The mounted strip.
 * @param name The room's name.
 */
function roomButton(wrapper: ReturnType<typeof mountStrip>, name: string) {
  const found = wrapper.findAll('button.room-strip-room').find((candidate) => candidate.get('.room-strip-name').text() === name)
  if (found === undefined) {
    throw new Error(`No room button for ${name}`)
  }
  return found
}

/**
 * Finds a tool button by its text or, failing that, its accessible label.
 * @param wrapper The mounted strip.
 * @param name What the button says or is labelled.
 */
function toolButton(wrapper: ReturnType<typeof mountStrip>, name: string) {
  const found = wrapper.findAll('button.room-strip-button').find((candidate) => candidate.text() === name || candidate.attributes('aria-label') === name)
  if (found === undefined) {
    throw new Error(`No button named ${name}`)
  }
  return found
}

describe('RoomStrip', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should number the six rooms from the bow, matching their keys', () => {
    const wrapper = mountStrip(reactiveMission())

    const rooms = wrapper.findAll('button.room-strip-room').map((button) => [
      button.get('.room-strip-key').text(),
      button.get('.room-strip-name').text(),
      button.attributes('aria-keyshortcuts'),
    ])
    expect(rooms).toEqual([
      [
        '1',
        'Control room',
        '1',
      ],
      [
        '2',
        'Pilot station',
        '2',
      ],
      [
        '3',
        'Engine room',
        '3',
      ],
      [
        '4',
        'Maintenance',
        '4',
      ],
      [
        '5',
        'Mining room',
        '5',
      ],
      [
        '6',
        'Damage control',
        '6',
      ],
    ])
  })

  it('should mark the room the player stands in', () => {
    const wrapper = mountStrip(reactiveMission())

    const current = wrapper.findAll('[aria-current="location"]')
    expect(current).toHaveLength(1)
    expect(current[0]?.text()).toContain('Control room')
  })

  it('should walk the player to a room when it is clicked, marking where they are headed', async () => {
    const mission = reactiveMission()
    const wrapper = mountStrip(mission)

    await roomButton(wrapper, 'Engine room').trigger('click')
    mission.step(Mission.STEP_SECONDS)
    await wrapper.vm.$nextTick()

    expect(mission.crew.destination).toBe('engine')
    expect(roomButton(wrapper, 'Engine room').classes()).toContain('is-destination')
    expect(wrapper.find('[aria-current="location"]').exists()).toBe(false)
  })

  it('should flash a lamp on each room with an emergency for a solo player', async () => {
    const mission = reactiveMission()
    const wrapper = mountStrip(mission)
    expect(wrapper.findAll('.room-strip-lamp')).toHaveLength(6)
    expect(wrapper.findAll('.room-strip-lamp.is-blink')).toHaveLength(0)

    mission.fireWatch.ignite('engine')
    await wrapper.vm.$nextTick()

    expect(roomButton(wrapper, 'Engine room').find('.room-strip-lamp').classes()).toContain('is-blink')
    expect(wrapper.findAll('.room-strip-lamp.is-blink')).toHaveLength(1)
  })

  it('should have no emergency lamps for a full crew', () => {
    const mission = reactiveMission(4)
    mission.fireWatch.ignite('engine')

    const wrapper = mountStrip(mission)

    expect(wrapper.find('.room-strip-lamp').exists()).toBe(false)
  })

  it('should show no mission time', () => {
    const mission = reactiveMission()
    mission.time = 75.8

    const wrapper = mountStrip(mission)

    expect(wrapper.find('[aria-label="Mission time"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('1:15')
  })

  it('should ask to mute, and say Sound on while muted', async () => {
    const wrapper = mountStrip(reactiveMission())

    await toolButton(wrapper, 'Mute').trigger('click')
    expect(wrapper.emitted('toggle-mute')).toHaveLength(1)

    await wrapper.setProps({
      muted: true,
    })
    await toolButton(wrapper, 'Sound on').trigger('click')
    expect(wrapper.emitted('toggle-mute')).toHaveLength(2)
  })

  it('should show the speaker crossed out while muted, with no words on the button', async () => {
    const wrapper = mountStrip(reactiveMission())
    const playing = toolButton(wrapper, 'Mute')
    expect(playing.text()).toBe('')
    expect(playing.attributes('title')).toBe('Mute')
    const wavesPath = playing.findAll('path').map((path) => path.attributes('d')).join(' ')

    await wrapper.setProps({
      muted: true,
    })
    const silent = toolButton(wrapper, 'Sound on')
    expect(silent.text()).toBe('')
    expect(silent.attributes('title')).toBe('Sound on')
    expect(silent.findAll('path').map((path) => path.attributes('d')).join(' ')).not.toBe(wavesPath)
  })

  it('should ask to pause, from a button drawn with the pause sign and no words', async () => {
    const wrapper = mountStrip(reactiveMission())
    const pause = toolButton(wrapper, 'Pause')
    expect(pause.text()).toBe('')
    expect(pause.findAll('svg rect')).toHaveLength(2)

    await pause.trigger('click')

    expect(wrapper.emitted('pause')).toHaveLength(1)
  })

  it('should offer no pause button when the mission can\'t be paused', () => {
    const wrapper = mountStrip(reactiveMission(2), false, false)

    expect(wrapper.find('button[aria-label="Pause"]').exists()).toBe(false)
    expect(wrapper.find('button[aria-label="Mute"]').exists()).toBe(true)
  })

  it('should ask for the dev drawer on the dev server, from a button drawn with a bug and no words', async () => {
    const wrapper = mountStrip(reactiveMission())
    const devTools = toolButton(wrapper, 'Dev tools')
    expect(devTools.text()).toBe('')
    expect(devTools.attributes('title')).toBe('Dev tools')
    expect(devTools.find('svg').exists()).toBe(true)

    await devTools.trigger('click')

    expect(wrapper.emitted('toggle-dev')).toHaveLength(1)
  })

  describe('tool in hand', () => {
    /**
     * The slot showing the tool in hand.
     * @param wrapper The mounted strip.
     */
    function slot(wrapper: ReturnType<typeof mountStrip>) {
      return wrapper.get('.room-strip-hand')
    }

    it('should show an empty hook while the player carries nothing', () => {
      const wrapper = mountStrip(reactiveMission())

      expect(slot(wrapper).attributes('role')).toBe('img')
      expect(slot(wrapper).attributes('aria-label')).toBe('Nothing in hand')
      expect(slot(wrapper).find('.room-strip-hand-hook').exists()).toBe(true)
      expect(slot(wrapper).findComponent(WelderDrawing).exists()).toBe(false)
      expect(slot(wrapper).findComponent(ExtinguisherDrawing).exists()).toBe(false)
      expect(slot(wrapper).findComponent(PumpDrawing).exists()).toBe(false)
    })

    it.each([
      [
        'welder',
        WelderDrawing,
        'In hand: Welder',
      ],
      [
        'extinguisher',
        ExtinguisherDrawing,
        'In hand: Extinguisher',
      ],
      [
        'pump',
        PumpDrawing,
        'In hand: Pump',
      ],
    ] as const)('should show the %s\'s cabinet drawing, named for assistive technology, while it is in hand', (tool: ToolId, drawing, label) => {
      const mission = reactiveMission()
      mission.crew.takeTool(tool, mission.toolSlots)

      const wrapper = mountStrip(mission)

      expect(slot(wrapper).attributes('aria-label')).toBe(label)
      expect(slot(wrapper).findComponent(drawing).exists()).toBe(true)
      expect(slot(wrapper).find('.room-strip-hand-hook').exists()).toBe(false)
    })

    it('should follow the tool as it is taken and put back', async () => {
      const mission = reactiveMission()
      const wrapper = mountStrip(mission)

      mission.crew.takeTool('pump', mission.toolSlots)
      await wrapper.vm.$nextTick()
      expect(slot(wrapper).findComponent(PumpDrawing).exists()).toBe(true)

      mission.crew.returnTool('pump')
      await wrapper.vm.$nextTick()
      expect(slot(wrapper).findComponent(PumpDrawing).exists()).toBe(false)
      expect(slot(wrapper).attributes('aria-label')).toBe('Nothing in hand')
    })

    it('should stand before the strip\'s buttons, out of the keyboard\'s way', () => {
      const wrapper = mountStrip(reactiveMission())

      const tools = wrapper.get('.room-strip-tools').element.children
      expect(tools[0]?.classList.contains('room-strip-hand')).toBe(true)
      expect(slot(wrapper).element.tagName).toBe('SPAN')
      expect(slot(wrapper).attributes('tabindex')).toBeUndefined()
    })
  })

  describe('crew figure', () => {
    /**
     * Pretends the player asked for less motion, or not.
     * @param reduced Whether the reduced motion media query matches.
     */
    function motionIsReduced(reduced: boolean): void {
      vi.spyOn(window, 'matchMedia').mockReturnValue({
        matches: reduced,
      } as MediaQueryList)
    }

    /**
     * The figure's classes.
     * @param wrapper The mounted strip.
     */
    function figure(wrapper: ReturnType<typeof mountStrip>): string[] {
      return wrapper.get('.room-strip-crew').classes()
    }

    it('should stand still in the room the player is in', () => {
      const wrapper = mountStrip(reactiveMission())

      expect(figure(wrapper)).toContain('is-stand')
      expect(wrapper.get('.room-strip-crew').attributes('aria-hidden')).toBe('true')
    })

    it('should stride while the player walks, changing step with the mission time', async () => {
      const mission = reactiveMission()
      const wrapper = mountStrip(mission)
      mission.walkTo('engine')
      mission.step(Mission.STEP_SECONDS)

      mission.time = 0.01
      await wrapper.vm.$nextTick()
      expect(figure(wrapper)).toContain('is-stride')

      mission.time = 0.2
      await wrapper.vm.$nextTick()
      expect(figure(wrapper)).toContain('is-pass')
      expect(figure(wrapper)).not.toContain('is-stand')
    })

    it('should face the stern walking towards it, and the bow walking towards it', async () => {
      const mission = reactiveMission()
      const wrapper = mountStrip(mission)

      mission.walkTo('engine')
      for (let i = 0; i < 10; i++) {
        mission.step(Mission.STEP_SECONDS)
      }
      await wrapper.vm.$nextTick()
      expect(mission.crew.walking).toBe(true)
      expect(figure(wrapper)).not.toContain('is-facing-bow')

      mission.walkTo('control')
      mission.step(Mission.STEP_SECONDS)
      await wrapper.vm.$nextTick()
      expect(mission.crew.walking).toBe(true)
      expect(figure(wrapper)).toContain('is-facing-bow')
    })

    it('should stand still while walking when the player asked for less motion', async () => {
      motionIsReduced(true)
      const mission = reactiveMission()
      const wrapper = mountStrip(mission)

      mission.walkTo('engine')
      mission.step(Mission.STEP_SECONDS)
      await wrapper.vm.$nextTick()

      expect(mission.crew.walking).toBe(true)
      expect(figure(wrapper)).toContain('is-stand')
    })
  })
})
