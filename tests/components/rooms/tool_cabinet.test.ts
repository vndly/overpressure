import {describe, it, expect} from 'vitest'
import {defineComponent, h} from 'vue'
import {mount} from '@vue/test-utils'
import ExtinguisherDrawing from '@/components/rooms/extinguisher_drawing.vue'
import ToolCabinet from '@/components/rooms/tool_cabinet.vue'
import WelderDrawing from '@/components/rooms/welder_drawing.vue'
import type {ToolId} from '@/game/catalog'

/**
 * Mounts a tool cabinet.
 * @param inHand The tools the player carries.
 * @param handsFull Whether the player can carry no more.
 */
function mountCabinet(inHand: ToolId[] = [], handsFull = false) {
  return mount(ToolCabinet, {
    props: {
      inHand: inHand,
      handsFull: handsFull,
    },
  })
}

/**
 * Finds a compartment by what pressing it does.
 * @param wrapper The mounted cabinet.
 * @param label The compartment's name, such as 'Take the welder'.
 */
function compartment(wrapper: ReturnType<typeof mountCabinet>, label: string) {
  const found = wrapper.findAll('button').find((candidate) => candidate.attributes('aria-label') === label)
  if (found === undefined) {
    throw new Error(`No compartment named ${label}`)
  }
  return found
}

describe('ToolCabinet', () => {
  it('should keep each tool behind its own shut door, named on a plate under it', () => {
    const wrapper = mountCabinet()

    const welder = compartment(wrapper, 'Take the welder')
    const extinguisher = compartment(wrapper, 'Take the extinguisher')
    expect(welder.findComponent(WelderDrawing).exists()).toBe(true)
    expect(extinguisher.findComponent(ExtinguisherDrawing).exists()).toBe(true)
    expect(welder.get('.tool-cabinet-plate-name').text()).toBe('Welder')
    expect(extinguisher.get('.tool-cabinet-plate-name').text()).toBe('Extinguisher')
    expect(wrapper.find('.tool-cabinet-door.is-open').exists()).toBe(false)
  })

  it('should ask for a tool when its compartment is pressed', async () => {
    const wrapper = mountCabinet()

    await compartment(wrapper, 'Take the extinguisher').trigger('click')

    expect(wrapper.emitted('take')).toEqual([['extinguisher']])
    expect(wrapper.emitted('put-back')).toBeUndefined()
  })

  it('should leave a taken tool\'s door open on an empty compartment, and offer to put it back', async () => {
    const wrapper = mountCabinet(['welder'])

    const welder = compartment(wrapper, 'Put back the welder')
    expect(welder.findComponent(WelderDrawing).exists()).toBe(false)
    expect(welder.find('.tool-cabinet-door.is-open').exists()).toBe(true)
    const extinguisher = compartment(wrapper, 'Take the extinguisher')
    expect(extinguisher.findComponent(ExtinguisherDrawing).exists()).toBe(true)
    expect(extinguisher.find('.tool-cabinet-door.is-open').exists()).toBe(false)

    await welder.trigger('click')

    expect(wrapper.emitted('put-back')).toEqual([['welder']])
    expect(wrapper.emitted('take')).toBeUndefined()
  })

  it('should shut out a tool the hands are too full for, yet still take back the one carried', async () => {
    const wrapper = mountCabinet(['extinguisher'], true)

    const welder = compartment(wrapper, 'Take the welder')
    expect(welder.attributes('disabled')).toBeDefined()
    expect(compartment(wrapper, 'Put back the extinguisher').attributes('disabled')).toBeUndefined()

    await welder.trigger('click')

    expect(wrapper.emitted('take')).toBeUndefined()
  })

  it('should give each cabinet its own gradients and clips, so two on a screen never share one', () => {
    const screen = mount(defineComponent({
      setup: function () {
        return () => h('div', [
          h(ToolCabinet, {
            inHand: [],
            handsFull: false,
          }),
          h(ToolCabinet, {
            inHand: [],
            handsFull: false,
          }),
        ])
      },
    }))
    const cabinets = screen.findAllComponents(ToolCabinet)
    /**
     * The ids a cabinet's drawings define, and the ids they point at.
     * @param index Which cabinet.
     */
    const ids = (index: number) => {
      const cabinet = cabinets[index]
      if (cabinet === undefined) {
        throw new Error(`No cabinet ${index}`)
      }
      return {
        defined: cabinet.findAll('[id]').map((node) => node.attributes('id') ?? ''),
        used: cabinet.findAll('[fill^="url(#"], [clip-path^="url(#"]').map((node) => (node.attributes('fill') ?? node.attributes('clip-path') ?? '').slice(5, -1)),
      }
    }

    const first = ids(0)
    const second = ids(1)

    expect(new Set(first.defined).size).toBe(first.defined.length)
    expect([...new Set(first.used)].sort()).toEqual([...first.defined].sort())
    expect(second.defined.some((id) => first.defined.includes(id))).toBe(false)
  })
})
