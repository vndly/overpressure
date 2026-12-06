import {describe, it, expect} from 'vitest'
import {defineComponent, h} from 'vue'
import {mount} from '@vue/test-utils'
import Bulkhead from '@/components/rooms/bulkhead.vue'

/**
 * The x of every upright seam in one course of plates, left to right.
 * @param wrapper The mounted bulkhead.
 * @param top Where the course starts down the tile.
 */
function uprightSeams(wrapper: ReturnType<typeof mount>, top: number): number[] {
  return wrapper.findAll('.bulkhead-seam')
    .map((line) => ({
      x1: Number(line.attributes('x1')),
      x2: Number(line.attributes('x2')),
      y1: Number(line.attributes('y1')),
    }))
    .filter((line) => line.x1 === line.x2 && line.y1 === top)
    .map((line) => line.x1)
}

describe('Bulkhead', () => {
  it('should be hidden from assistive technology', () => {
    const wrapper = mount(Bulkhead)

    expect(wrapper.get('svg').attributes('aria-hidden')).toBe('true')
  })

  it('should lay its plates like brickwork, each course offset by half a plate', () => {
    const wrapper = mount(Bulkhead)
    const pattern = wrapper.get('pattern')
    const courseHeight = Number(pattern.attributes('height')) / 2
    const plateWidth = Number(pattern.attributes('width')) / 2

    const upper = uprightSeams(wrapper, 0)
    const lower = uprightSeams(wrapper, courseHeight)

    expect(upper).toHaveLength(2)
    expect(lower).toEqual(upper.map((x) => x + plateWidth / 2))
  })

  it('should press a row of rivets along its seams', () => {
    const wrapper = mount(Bulkhead)

    expect(wrapper.findAll('.bulkhead-rivet').length).toBeGreaterThan(20)
  })

  it('should give each bulkhead its own pattern, filling the area with it', () => {
    const wrapper = mount(defineComponent({
      render: () => h('div', [
        h(Bulkhead),
        h(Bulkhead),
      ]),
    }))

    const ids = wrapper.findAll('pattern').map((pattern) => pattern.attributes('id'))
    const fills = wrapper.findAll('rect').map((rect) => rect.attributes('fill'))

    expect(new Set(ids).size).toBe(2)
    expect(fills).toEqual(ids.map((id) => `url(#${id})`))
  })
})
