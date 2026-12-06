/**
 * Turning a handwheel by hand, shared by the console's handwheels: dragging round its centre or pressing the arrow
 * keys turns it, and each turn is reported as an angle, not a position. Also the points of a wheel's drawing.
 */
import {computed, ref, watch, type ComputedRef, type Ref} from 'vue'

/** A point of a wheel's drawing */
export interface WheelPoint {
  x: number // across the drawing
  y: number // down the drawing
}

/** What a handwheel needs to be turned */
export interface HandwheelOptions {
  drawing: Readonly<Ref<SVGSVGElement | null>> // the drawing the pointer takes hold of, centred on the wheel
  disabled: () => boolean // whether the wheel is seized: it neither turns nor reports
  onTurn: (delta: number) => void // called with each turn, in radians, positive clockwise
}

/** A handwheel's state, and the handlers to bind to its drawing and its focusable wrapper */
export interface HandwheelTurning {
  degrees: ComputedRef<number> // the angle turned in all, in degrees clockwise, rounded for the drawing
  grabbed: ComputedRef<boolean> // whether a pointer has hold of the wheel, so the drawing follows it without easing
  onPointerDown: (event: PointerEvent) => void // takes hold of the wheel
  onPointerMove: (event: PointerEvent) => void // turns the wheel with the pointer holding it
  onPointerEnd: (event: PointerEvent) => void // lets go when that pointer is lifted, cancelled or loses its capture
  onKeydown: (event: KeyboardEvent) => void // turns the wheel a step with the arrow keys
}

// One arrow-key press turns the wheel a sixteenth of a revolution
const KEYBOARD_STEP = Math.PI / 8

// Turning direction for each arrow key: right and up turn clockwise
const KEY_DIRECTIONS: Record<string, number> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
}

// Pointer moves this close to the centre, as a fraction of the wheel's radius, give no usable angle and are skipped
const DEAD_ZONE = 0.15

/**
 * Returns the point at a radius from the centre of a wheel drawn in a 100 × 100 box, at an angle measured clockwise
 * from twelve o'clock in degrees
 */
export function wheelPoint(radius: number, angle: number): WheelPoint {
  const radians = angle * Math.PI / 180

  return {
    x: Math.round((50 + radius * Math.sin(radians)) * 100) / 100,
    y: Math.round((50 - radius * Math.cos(radians)) * 100) / 100,
  }
}

/**
 * Brings an angle into -π..π, so a pointer crossing the seam at nine o'clock turns the wheel a little rather than a whole revolution
 */
function normaliseAngle(angle: number): number {
  return angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI))
}

/**
 * Lets a handwheel be turned by dragging round its centre or with the arrow keys, reporting each turn
 */
export function useHandwheelTurning(options: HandwheelOptions): HandwheelTurning {
  const rotation = ref(0) // the angle the wheel has turned in all, in radians, positive clockwise
  const activePointerId = ref<number | null>(null) // the pointer turning the wheel, if any
  let lastPointerAngle: number | null = null // the pointer's angle round the centre at its last move, in radians

  /**
   * Returns the pointer's angle round the wheel's centre in radians, growing clockwise on screen, or null when the pointer is too close to the centre to tell
   */
  function pointerAngle(event: PointerEvent): number | null {
    const bounds = options.drawing.value?.getBoundingClientRect()
    if (!bounds || bounds.width === 0) {
      return null
    }

    const dx = event.clientX - (bounds.left + bounds.width / 2)
    const dy = event.clientY - (bounds.top + bounds.height / 2)
    if (Math.hypot(dx, dy) < bounds.width / 2 * DEAD_ZONE) {
      return null
    }

    return Math.atan2(dy, dx)
  }

  /**
   * Turns the wheel by an angle in radians and reports it
   */
  function turn(delta: number) {
    if (delta === 0) {
      return
    }

    rotation.value += delta
    options.onTurn(delta)
  }

  /**
   * Stops following the pointer that was turning the wheel
   */
  function stopTurning() {
    activePointerId.value = null
    lastPointerAngle = null
  }

  /**
   * Takes hold of the wheel with the pointer
   */
  function onPointerDown(event: PointerEvent) {
    if (options.disabled() || activePointerId.value !== null || event.button !== 0) {
      return
    }

    options.drawing.value?.setPointerCapture(event.pointerId)
    activePointerId.value = event.pointerId
    lastPointerAngle = pointerAngle(event)
  }

  /**
   * Turns the wheel by the angle the pointer has swept round its centre since the last move
   */
  function onPointerMove(event: PointerEvent) {
    if (event.pointerId !== activePointerId.value) {
      return
    }

    const angle = pointerAngle(event)
    if (angle === null) {
      return
    }

    const previousAngle = lastPointerAngle
    lastPointerAngle = angle
    if (previousAngle !== null) {
      turn(normaliseAngle(angle - previousAngle))
    }
  }

  /**
   * Lets go of the wheel when the pointer that held it is lifted, cancelled or loses its capture
   */
  function onPointerEnd(event: PointerEvent) {
    if (event.pointerId === activePointerId.value) {
      stopTurning()
    }
  }

  /**
   * Turns the wheel a step with the arrow keys
   */
  function onKeydown(event: KeyboardEvent) {
    const direction = KEY_DIRECTIONS[event.key]
    if (options.disabled() || direction === undefined) {
      return
    }

    event.preventDefault()
    turn(direction * KEYBOARD_STEP)
  }

  // A wheel that seizes mid-turn lets go of the pointer
  watch(options.disabled, (disabled) => {
    if (disabled) {
      stopTurning()
    }
  })

  return {
    degrees: computed(() => Math.round(rotation.value * 180 / Math.PI * 100) / 100),
    grabbed: computed(() => activePointerId.value !== null),
    onPointerDown: onPointerDown,
    onPointerMove: onPointerMove,
    onPointerEnd: onPointerEnd,
    onKeydown: onKeydown,
  }
}
