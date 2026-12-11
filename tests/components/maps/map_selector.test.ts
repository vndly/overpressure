import {describe, it, expect, vi, afterEach} from 'vitest'
import {enableAutoUnmount, mount} from '@vue/test-utils'
import PaperChart from '@/components/displays/paper_chart.vue'
import MapSelector from '@/components/maps/map_selector.vue'
import type {MapId} from '@/game/map_catalog'

/**
 * Mounts the selector on the page, a map chosen.
 * @param chosen The map chosen now.
 */
function mountSelector(chosen: MapId = 'petrel') {
  return mount(MapSelector, {
    props: {
      chosen: chosen,
      depthLimit: 450,
    },
    attachTo: document.body,
  })
}

describe('MapSelector', () => {
  enableAutoUnmount(afterEach)

  it('should be a dialog named "Choose a map", showing each map\'s chart as a still picture behind its button', () => {
    const wrapper = mountSelector()

    const dialog = wrapper.get('[role="dialog"]')
    expect(dialog.attributes('aria-modal')).toBe('true')
    expect(wrapper.get(`#${dialog.attributes('aria-labelledby')}`).text()).toBe('Choose a map')
    const charts = wrapper.findAllComponents(PaperChart)
    expect(charts.map((chart) => chart.props('map').name)).toEqual([
      'Kestrel trench',
      'Petrel grotto',
      'Harrier warren',
    ])
    expect(charts.every((chart) => chart.props('mark') === null && chart.props('depthLimit') === 450)).toBe(true)
    expect(charts.every((chart) => chart.attributes('aria-hidden') === 'true')).toBe(true)
  })

  it('should ring the chosen map and mark it pressed, the keyboard on the dialog rather than a chart', () => {
    const wrapper = mountSelector('harrier')

    const sheets = wrapper.findAll('.map-selector-sheet')
    expect(sheets.map((sheet) => sheet.classes('is-chosen'))).toEqual([
      false,
      false,
      true,
    ])
    expect(sheets.map((sheet) => sheet.attributes('aria-pressed'))).toEqual([
      'false',
      'false',
      'true',
    ])
    expect(document.activeElement).toBe(wrapper.get('.map-selector-table').element)
  })

  it('should choose the map whose chart is clicked', async () => {
    const wrapper = mountSelector()

    await wrapper.get('[aria-label="Kestrel trench"]').trigger('click')

    expect(wrapper.emitted('choose')).toEqual([['kestrel']])
  })

  it('should close without choosing on Cancel or Escape, and stop listening once gone', async () => {
    const onClose = vi.fn()
    const onChoose = vi.fn()
    const wrapper = mount(MapSelector, {
      props: {
        chosen: 'petrel',
        depthLimit: 450,
        onClose: onClose,
        onChoose: onChoose,
      },
    })

    await wrapper.get('.map-selector-head button').trigger('click')
    window.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Escape',
    }))
    expect(onClose).toHaveBeenCalledTimes(2)

    wrapper.unmount()
    window.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Escape',
    }))
    expect(onClose).toHaveBeenCalledTimes(2)
    expect(onChoose).not.toHaveBeenCalled()
  })
})
