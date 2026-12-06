<!-- A brass handwheel, turned by dragging round its centre or with the arrow keys; it reports each turn, not a position -->
<script setup lang="ts">
import {computed, ref, useTemplateRef, watch} from 'vue'

/** A point of the drawing */
interface WheelPoint {
  x: number // across the drawing
  y: number // down the drawing
}

const props = withDefaults(defineProps<{
  label: string // the valve's name, engraved on the plate under the wheel and read out to assistive technology
  disabled?: boolean // a seized wheel: it neither turns nor reports
}>(), {
  disabled: false,
})

const emit = defineEmits<{
  turn: [delta: number] // the angle turned since the last report, in radians, positive clockwise
}>()

// One arrow-key press turns the wheel a sixteenth of a revolution
const keyboardStep = Math.PI / 8

// Turning direction for each arrow key: right and up turn clockwise
const keyDirections: Record<string, number> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
}

// Pointer moves this close to the centre, as a fraction of the wheel's radius, give no usable angle and are skipped
const deadZone = 0.15

// The wheel's five spokes, as angles clockwise from twelve o'clock in degrees
const spokeAngles = [
  0,
  72,
  144,
  216,
  288,
]

// Knurled grips round the rim, one every 20°
const gripCount = 18

const wheel = useTemplateRef<SVGSVGElement>('wheel')
const rotation = ref(0) // the angle the wheel has turned in all, in radians, positive clockwise
const activePointerId = ref<number | null>(null) // the pointer turning the wheel, if any
let lastPointerAngle: number | null = null // the pointer's angle round the centre at its last move, in radians

/**
 * Returns the point at a radius from the centre of the wheel, at an angle measured clockwise from twelve o'clock in degrees
 */
function pointAt(radius: number, angle: number): WheelPoint {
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
 * Returns the pointer's angle round the wheel's centre in radians, growing clockwise on screen, or null when the pointer is too close to the centre to tell
 */
function pointerAngle(event: PointerEvent): number | null {
  const bounds = wheel.value?.getBoundingClientRect()
  if (!bounds || bounds.width === 0) {
    return null
  }

  const dx = event.clientX - (bounds.left + bounds.width / 2)
  const dy = event.clientY - (bounds.top + bounds.height / 2)
  if (Math.hypot(dx, dy) < bounds.width / 2 * deadZone) {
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
  emit('turn', delta)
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
  if (props.disabled || activePointerId.value !== null || event.button !== 0) {
    return
  }

  wheel.value?.setPointerCapture(event.pointerId)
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
  const direction = keyDirections[event.key]
  if (props.disabled || direction === undefined) {
    return
  }

  event.preventDefault()
  turn(direction * keyboardStep)
}

// A wheel that seizes mid-turn lets go of the pointer
watch(() => props.disabled, (disabled) => {
  if (disabled) {
    stopTurning()
  }
})

/** The spokes, from the hub to the rim */
const spokes = spokeAngles.map((angle) => ({
  angle: angle,
  inner: pointAt(9, angle),
  outer: pointAt(38, angle),
}))

/** The knurled grips round the outside of the rim */
const grips = Array.from({
  length: gripCount,
}, (_, i) => pointAt(44.5, i * 360 / gripCount))

/** The hexagon of the nut that holds the wheel on its spindle */
const nutPoints = Array.from({
  length: 6,
}, (_, i) => {
  const corner = pointAt(5.5, i * 60 + 30)
  return `${corner.x},${corner.y}`
}).join(' ')

/** Turns the drawing to the angle the wheel has turned in all */
const spinnerStyle = computed(() => ({
  transform: `rotate(${Math.round(rotation.value * 180 / Math.PI * 100) / 100}deg)`,
}))
</script>

<template>
  <div
    class="valve-wheel"
    :class="{'is-disabled': disabled}"
    role="button"
    aria-roledescription="handwheel"
    :aria-label="label"
    :aria-disabled="disabled"
    :tabindex="disabled ? -1 : 0"
    @keydown="onKeydown"
  >
    <svg
      ref="wheel"
      class="valve-wheel-drawing"
      :class="{'is-turning': activePointerId !== null}"
      viewBox="0 0 100 100"
      aria-hidden="true"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @lostpointercapture="onPointerEnd"
    >
      <!-- Shadow the wheel throws on the panel -->
      <circle class="valve-wheel-shadow-rim" cx="51.5" cy="52.5" r="41" />
      <circle class="valve-wheel-shadow-hub" cx="51.5" cy="52.5" r="10" />

      <g class="valve-wheel-spinner" :style="spinnerStyle">
        <line
          v-for="spoke in spokes"
          :key="`edge-${spoke.angle}`"
          class="valve-wheel-spoke-edge"
          :x1="spoke.inner.x"
          :y1="spoke.inner.y"
          :x2="spoke.outer.x"
          :y2="spoke.outer.y"
        />
        <line
          v-for="spoke in spokes"
          :key="`spoke-${spoke.angle}`"
          class="valve-wheel-spoke"
          :x1="spoke.inner.x"
          :y1="spoke.inner.y"
          :x2="spoke.outer.x"
          :y2="spoke.outer.y"
        />
        <circle
          v-for="(grip, index) in grips"
          :key="index"
          class="valve-wheel-grip"
          :cx="grip.x"
          :cy="grip.y"
          r="2.3"
        />
        <circle class="valve-wheel-rim-edge" cx="50" cy="50" r="41" />
        <circle class="valve-wheel-rim" cx="50" cy="50" r="41" />
        <circle class="valve-wheel-hub" cx="50" cy="50" r="10" />
        <polygon class="valve-wheel-nut" :points="nutPoints" />
        <circle class="valve-wheel-spindle" cx="50" cy="50" r="2" />
      </g>

      <!-- Light catching the top left of the rim; it stays put while the wheel turns under it -->
      <path class="valve-wheel-glint" d="M 11.47 35.98 A 41 41 0 0 1 35.98 11.47" />
    </svg>
    <span class="label-plate" aria-hidden="true">{{ label }}</span>
  </div>
</template>

<style scoped>
.valve-wheel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.375rem;
  width: 100%;
  border-radius: 0.5rem;
  user-select: none;
  -webkit-user-select: none;
}

.valve-wheel.is-disabled {
  opacity: 0.55;
}

.valve-wheel-drawing {
  display: block;
  width: 100%;
  height: auto;
  touch-action: none;
  cursor: grab;
}

.valve-wheel-drawing.is-turning {
  cursor: grabbing;
}

.is-disabled .valve-wheel-drawing {
  cursor: not-allowed;
}

.valve-wheel-shadow-rim {
  fill: none;
  stroke: var(--color-panel-shadow);
  stroke-width: 10;
}

.valve-wheel-shadow-hub {
  fill: var(--color-panel-shadow);
}

/* Keyboard steps ease round; dragging follows the pointer directly */
.valve-wheel-spinner {
  transform-box: view-box;
  transform-origin: 50% 50%;
  transition: transform 0.12s ease-out;
}

.is-turning .valve-wheel-spinner {
  transition: none;
}

/* Cast brass: each part is drawn twice, a dark edge under a lighter body */
.valve-wheel-spoke-edge {
  stroke: var(--color-brass-dark);
  stroke-width: 6.5;
  stroke-linecap: round;
}

.valve-wheel-spoke {
  stroke: var(--color-brass);
  stroke-width: 4.5;
  stroke-linecap: round;
}

.valve-wheel-grip {
  fill: var(--color-brass);
  stroke: var(--color-brass-dark);
  stroke-width: 1;
}

.valve-wheel-rim-edge {
  fill: none;
  stroke: var(--color-brass-dark);
  stroke-width: 9;
}

.valve-wheel-rim {
  fill: none;
  stroke: var(--color-brass);
  stroke-width: 6.5;
}

.valve-wheel-hub {
  fill: var(--color-brass);
  stroke: var(--color-brass-dark);
  stroke-width: 1.5;
}

.valve-wheel-nut {
  fill: var(--color-brass-dark);
}

.valve-wheel-spindle {
  fill: var(--color-bakelite);
}

.valve-wheel-glint {
  fill: none;
  stroke: var(--color-engraving);
  stroke-width: 1.5;
  stroke-linecap: round;
  opacity: 0.4;
}
</style>
