import {describe, it, expect, vi, afterEach, beforeEach} from 'vitest'
import {defineComponent, h} from 'vue'
import {enableAutoUnmount, flushPromises, mount} from '@vue/test-utils'
import Bulkhead from '@/components/rooms/bulkhead.vue'
import {holdWall} from '@/components/rooms/bulkhead_paint'
import type {WearHold} from '@/components/rooms/picture_shelf'
import type {RoomId} from '@/game/catalog'

vi.mock('@/components/rooms/bulkhead_paint', () => ({
  holdWall: vi.fn(),
}))

// Every bulkhead goes after its test, so none left behind paints during a later one
enableAutoUnmount(afterEach)

/**
 * Mounts a bulkhead on the page, laid out at a size, as the game screen lays it out behind a room.
 * @param room The room whose wall it is.
 * @param width Its width, in CSS pixels.
 * @param height Its height.
 */
function mountLaidOut(room: RoomId, width = 800, height = 500) {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(height)
  return mount(Bulkhead, {
    props: {
      room: room,
    },
    attachTo: document.body,
  })
}

/**
 * A hold on a painted wall standing in for one, counting its releases.
 * @param address The address of its one picture.
 */
function paintedWall(address: string | null): WearHold & {released: number} {
  const wall = {
    layers: address === null ? null : `url("${address}") 0px 0px / 800px 500px no-repeat`,
    pieces: address === null ? null : [
      {
        url: address,
        x: 0,
        y: 0,
        width: 800,
        height: 500,
      },
    ],
    released: 0,
    release: () => {
      wall.released++
    },
  }
  return wall
}

/**
 * Waits for the bulkhead's next painting to be laid on.
 */
async function nextPainting(): Promise<void> {
  await new Promise((resolve) => {
    requestAnimationFrame(resolve)
  })
  await flushPromises()
}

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
  beforeEach(() => {
    vi.mocked(holdWall).mockImplementation(() => Promise.resolve(paintedWall(null)))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('should be hidden from assistive technology', () => {
    const wrapper = mount(Bulkhead, {
      props: {
        room: 'control',
      },
    })

    expect(wrapper.attributes('aria-hidden')).toBe('true')
    expect(wrapper.find('svg').exists()).toBe(true)
  })

  it('should lay its plates like brickwork, each course offset by half a plate', () => {
    const wrapper = mount(Bulkhead, {
      props: {
        room: 'control',
      },
    })
    const pattern = wrapper.get('pattern')
    const courseHeight = Number(pattern.attributes('height')) / 2
    const plateWidth = Number(pattern.attributes('width')) / 2

    const upper = uprightSeams(wrapper, 0)
    const lower = uprightSeams(wrapper, courseHeight)

    expect(upper).toHaveLength(2)
    expect(lower).toEqual(upper.map((x) => x + plateWidth / 2))
  })

  it('should press a row of rivets along its seams', () => {
    const wrapper = mount(Bulkhead, {
      props: {
        room: 'control',
      },
    })

    expect(wrapper.findAll('.bulkhead-rivet').length).toBeGreaterThan(20)
  })

  it('should give each bulkhead its own pattern, filling the area with it', () => {
    const wrapper = mount(defineComponent({
      render: () => h('div', [
        h(Bulkhead, {
          room: 'control',
        }),
        h(Bulkhead, {
          room: 'engine',
        }),
      ]),
    }))

    const ids = wrapper.findAll('pattern').map((pattern) => pattern.attributes('id'))
    const fills = wrapper.findAll('rect').map((rect) => rect.attributes('fill'))

    expect(new Set(ids).size).toBe(2)
    expect(fills).toEqual(ids.map((id) => `url(#${id})`))
  })

  it('should show its plain plates until the room\'s worn wall is painted, then lay the wall over them', async () => {
    let paint: (wall: WearHold) => void = () => undefined
    vi.mocked(holdWall).mockReturnValue(new Promise((resolve) => {
      paint = resolve
    }))
    const wrapper = mountLaidOut('engine', 800, 500)
    await nextPainting()

    expect(vi.mocked(holdWall)).toHaveBeenCalledWith(800, 500, 'engine', expect.any(Function))
    expect(wrapper.find('.bulkhead-worn').exists()).toBe(false)
    expect(wrapper.find('svg').exists()).toBe(true)

    paint(paintedWall('blob:wall/engine'))
    await flushPromises()

    expect(wrapper.get('.bulkhead-worn').attributes('style')).toContain('blob:wall/engine')
    expect(wrapper.find('svg').exists()).toBe(true)
  })

  it('should paint the new room\'s wall when the room changes, keeping the old one until the new one is ready', async () => {
    const control = paintedWall('blob:wall/control')
    vi.mocked(holdWall).mockResolvedValue(control)
    const wrapper = mountLaidOut('control')
    await nextPainting()

    let paint: (wall: WearHold) => void = () => undefined
    vi.mocked(holdWall).mockReturnValue(new Promise((resolve) => {
      paint = resolve
    }))
    await wrapper.setProps({
      room: 'mining',
    })
    await nextPainting()

    expect(vi.mocked(holdWall)).toHaveBeenLastCalledWith(800, 500, 'mining', expect.any(Function))
    expect(wrapper.get('.bulkhead-worn').attributes('style')).toContain('blob:wall/control')
    expect(control.released).toBe(0)

    paint(paintedWall('blob:wall/mining'))
    await flushPromises()

    expect(wrapper.get('.bulkhead-worn').attributes('style')).toContain('blob:wall/mining')
    expect(control.released).toBe(1)
  })

  it('should stop wanting a wall once a newer one is asked for, or once it goes, so its painting is given up', async () => {
    vi.mocked(holdWall).mockReturnValue(new Promise(() => undefined))
    const wrapper = mountLaidOut('control')
    await nextPainting()
    await wrapper.setProps({
      room: 'pilot',
    })
    await nextPainting()

    const [
      overtaken,
      latest,
    ] = vi.mocked(holdWall).mock.calls.map((call) => call[3])
    expect(overtaken?.()).toBe(false)
    expect(latest?.()).toBe(true)

    wrapper.unmount()
    expect(latest?.()).toBe(false)
  })

  it('should let go of its wall when it goes, and of a wall painted after a newer one was asked for', async () => {
    const late = paintedWall('blob:wall/late')
    let paintLate: (wall: WearHold) => void = () => undefined
    vi.mocked(holdWall).mockReturnValueOnce(new Promise((resolve) => {
      paintLate = resolve
    }))
    const current = paintedWall('blob:wall/current')
    vi.mocked(holdWall).mockResolvedValue(current)
    const wrapper = mountLaidOut('control')
    await nextPainting()
    await wrapper.setProps({
      room: 'pilot',
    })
    await nextPainting()

    paintLate(late)
    await flushPromises()

    expect(late.released).toBe(1)
    expect(wrapper.get('.bulkhead-worn').attributes('style')).toContain('blob:wall/current')

    wrapper.unmount()
    expect(current.released).toBe(1)
  })

  it('should repaint a resized bulkhead once its size settles, not for every size a window drag passes through', async () => {
    // The wait for the size to settle on a clock the test moves, so a stalled machine can't stretch the drag past it
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
      ],
    })
    const resized: ResizeObserverCallback[] = []
    vi.stubGlobal('ResizeObserver', class {
      /**
       * Keeps the callback, to call it as the bulkhead is resized.
       * @param callback Called on every resize.
       */
      constructor(callback: ResizeObserverCallback) {
        resized.push(callback)
      }

      /** Watches nothing: the test calls the callback itself */
      observe(): void {}

      /** Stops nothing */
      disconnect(): void {}
    })
    let width = 800
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500)
    mount(Bulkhead, {
      props: {
        room: 'engine',
      },
      attachTo: document.body,
    })
    await nextPainting()
    vi.mocked(holdWall).mockClear()

    for (let frame = 1; frame <= 10; frame++) {
      width = 800 + frame * 10
      for (const callback of resized) {
        callback([], {} as ResizeObserver)
      }
      await vi.advanceTimersByTimeAsync(20)
    }
    await vi.advanceTimersByTimeAsync(200)
    await vi.waitFor(() => {
      expect(vi.mocked(holdWall)).toHaveBeenCalled()
    })

    expect(vi.mocked(holdWall).mock.calls).toEqual([
      [
        900,
        500,
        'engine',
        expect.any(Function),
      ],
    ])
    vi.unstubAllGlobals()
  })

  it('should keep its plain plates where the wall can\'t be painted', async () => {
    const wrapper = mountLaidOut('pilot')
    await nextPainting()

    expect(vi.mocked(holdWall)).toHaveBeenCalled()
    expect(wrapper.find('.bulkhead-worn').exists()).toBe(false)
    expect(wrapper.find('svg').exists()).toBe(true)
  })

  it('should not paint before it is laid out', async () => {
    const wrapper = mount(Bulkhead, {
      props: {
        room: 'control',
      },
    })
    await nextPainting()

    expect(vi.mocked(holdWall)).not.toHaveBeenCalled()
    expect(wrapper.find('.bulkhead-worn').exists()).toBe(false)
  })
})
