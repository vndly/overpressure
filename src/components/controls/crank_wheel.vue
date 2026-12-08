<!-- A cast-iron crank wheel with a bakelite spinner knob near its rim, turned by dragging round its centre or with the arrow keys; it reports each turn, not a position -->
<script setup lang="ts">
import {computed, inject, useId, useTemplateRef} from 'vue'
import {SOUND_BOARD} from '@/audio/sound_board_key'
import {useHandwheelTurning, wheelPoint, type WheelPoint} from '@/components/controls/handwheel_turning'
import {useDrawingWear, vWorn} from '@/components/rooms/part_paint'
import WearPieces from '@/components/rooms/wear_pieces.vue'

const props = withDefaults(defineProps<{
  label: string // the valve's name, engraved on the plate under the wheel and read out to assistive technology
  disabled?: boolean // a seized wheel: it neither turns nor reports
}>(), {
  disabled: false,
})

const emit = defineEmits<{
  turn: [delta: number] // the angle turned since the last report, in radians, positive clockwise
}>()

// How far from the centre the knob's pin stands, in the drawing's units
const KNOB_RADIUS = 30

// The knob's radius, foot and end alike
const KNOB_SIZE = 6.6

// Where the knob's end stands from its foot: up and a little left, as if seen from slightly to the side
const KNOB_LEAN: WheelPoint = {
  x: -2.4,
  y: -4,
}

// The ratchet clicks each time the wheel turns this much further, either way, in radians (15°)
const RATCHET_STEP = Math.PI / 12

// A turn this close to a whole number of ratchet steps counts as whole, so rounding error never holds back a click
const RATCHET_TOLERANCE = 1e-9

// The four lightening holes cast in the disc, as angles clockwise from twelve o'clock in degrees
const HOLE_ANGLES = [
  45,
  135,
  225,
  315,
]

const wheel = useTemplateRef<SVGSVGElement>('wheel')
// The disc is drawn a tenth larger than the box; its wear, worked out in the box's units, is laid shrunk back
const UNMAGNIFIED = 'translate(50 50) scale(0.9090909) translate(-50 -50)'
const wear = useDrawingWear(wheel, () => `crank-${props.label}`, {
  moving: [
    {
      part: '.crank-wheel-spinner',
    },
  ],
  leftOut: '.crank-wheel-glint, .crank-wheel-handle',
  reading: {
    // Cast iron, though its dark grey sits nearer the panels' paint
    remap: {
      paint: 'iron',
    },
  },
})
const drawingId = useId() // keeps this wheel's gradient ids apart from every other wheel's
const sound = inject(SOUND_BOARD, null) // plays the ratchet's clicks; none on screens that hand down no board
let ratchetTravel = 0 // how far the wheel has turned since the ratchet last clicked, either way, in radians

/**
 * Reports a turn, and clicks the ratchet once for each 15° the wheel has turned since its last click, carrying what is
 * left over to the next turn
 */
function onTurn(delta: number) {
  emit('turn', delta)
  ratchetTravel += Math.abs(delta)
  const clicks = Math.floor(ratchetTravel / RATCHET_STEP + RATCHET_TOLERANCE)
  ratchetTravel = Math.max(0, ratchetTravel - clicks * RATCHET_STEP)
  for (let i = 0; i < clicks; i++) {
    sound?.touch('ratchet')
  }
}

const {
  degrees,
  grabbed,
  onPointerDown,
  onPointerMove,
  onPointerEnd,
  onKeydown,
} = useHandwheelTurning({
  drawing: wheel,
  disabled: () => props.disabled,
  onTurn: onTurn,
})

/** The lightening holes: kidney shapes between the hub and the rim, with rounded ends */
const holes = HOLE_ANGLES.map((angle) => {
  const outerStart = wheelPoint(31.5, angle - 13)
  const outerEnd = wheelPoint(31.5, angle + 13)
  const innerEnd = wheelPoint(16.5, angle + 13)
  const innerStart = wheelPoint(16.5, angle - 13)
  return {
    angle: angle,
    path: [
      `M ${outerStart.x} ${outerStart.y}`,
      `A 31.5 31.5 0 0 1 ${outerEnd.x} ${outerEnd.y}`,
      `A 7.5 7.5 0 0 1 ${innerEnd.x} ${innerEnd.y}`,
      `A 16.5 16.5 0 0 0 ${innerStart.x} ${innerStart.y}`,
      `A 7.5 7.5 0 0 1 ${outerStart.x} ${outerStart.y}`,
      'Z',
    ].join(' '),
  }
})

/** The hexagon of the nut that holds the wheel on its spindle */
const nutPoints = Array.from({
  length: 6,
}, (_, i) => {
  const corner = wheelPoint(4.8, i * 60 + 30)
  return `${corner.x},${corner.y}`
}).join(' ')

/** The knob's side, a band as wide as the knob from its foot to its end */
const knobBodyPoints = (() => {
  const length = Math.hypot(KNOB_LEAN.x, KNOB_LEAN.y)
  const acrossX = -KNOB_LEAN.y / length * KNOB_SIZE
  const acrossY = KNOB_LEAN.x / length * KNOB_SIZE
  return [
    `${50 + acrossX},${50 + acrossY}`,
    `${50 + KNOB_LEAN.x + acrossX},${50 + KNOB_LEAN.y + acrossY}`,
    `${50 + KNOB_LEAN.x - acrossX},${50 + KNOB_LEAN.y - acrossY}`,
    `${50 - acrossX},${50 - acrossY}`,
  ].join(' ')
})()

/** The knob's end, where the hand holds it */
const knobEnd: WheelPoint = {
  x: 50 + KNOB_LEAN.x,
  y: 50 + KNOB_LEAN.y,
}

/** Turns the disc to the angle the wheel has turned in all */
const spinnerStyle = computed(() => ({
  transform: `rotate(${degrees.value}deg)`,
}))

/** Carries the knob round with the disc while it stays upright on its pin */
const handleStyle = computed(() => ({
  transform: `rotate(${degrees.value}deg) translate(0, -${KNOB_RADIUS}px) rotate(${-degrees.value}deg)`,
}))
</script>

<template>
  <div
    class="crank-wheel"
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
      class="crank-wheel-drawing"
      :class="{'is-turning': grabbed}"
      viewBox="0 0 100 100"
      aria-hidden="true"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @lostpointercapture="onPointerEnd"
    >
      <defs>
        <radialGradient :id="`${drawingId}-face`" cx="0.4" cy="0.36" r="0.7">
          <stop offset="0" class="crank-wheel-face-light" />
          <stop offset="1" class="crank-wheel-face-dark" />
        </radialGradient>
        <radialGradient :id="`${drawingId}-knob`" cx="0.36" cy="0.32" r="0.72">
          <stop offset="0" class="crank-wheel-knob-light" />
          <stop offset="0.55" class="crank-wheel-knob-mid" />
          <stop offset="1" class="crank-wheel-knob-dark" />
        </radialGradient>
        <radialGradient :id="`${drawingId}-boss`" cx="0.38" cy="0.34" r="0.75">
          <stop offset="0" class="crank-wheel-boss-light" />
          <stop offset="0.6" class="crank-wheel-boss-mid" />
          <stop offset="1" class="crank-wheel-boss-dark" />
        </radialGradient>
      </defs>

      <!-- Drawn a tenth larger than the box, as the cast disc stands proud of the panel -->
      <g transform="translate(50 50) scale(1.1) translate(-50 -50)">
        <!-- Shadow the wheel throws on the panel -->
        <circle class="crank-wheel-shadow" cx="51.8" cy="53" r="42" />

        <WearPieces :pieces="wear.fixed" :transform="UNMAGNIFIED" />
        <g class="crank-wheel-spinner" :style="spinnerStyle">
          <circle class="crank-wheel-rim-edge" cx="50" cy="50" r="41.5" />
          <circle class="crank-wheel-face" cx="50" cy="50" r="40" :fill="`url(#${drawingId}-face)`" />
          <path
            v-for="hole in holes"
            :key="hole.angle"
            class="crank-wheel-hole"
            :d="hole.path"
          />
          <path
            v-for="hole in holes"
            :key="`lip-${hole.angle}`"
            class="crank-wheel-hole-lip"
            :d="hole.path"
          />
          <circle class="crank-wheel-rim-groove" cx="50" cy="50" r="36" />
          <circle class="crank-wheel-machined" cx="50" cy="50" r="40.3" />
          <circle class="crank-wheel-boss-edge" cx="50" cy="50" r="10.5" />
          <circle class="crank-wheel-boss" cx="50" cy="50" r="9.5" :fill="`url(#${drawingId}-boss)`" />
          <polygon class="crank-wheel-nut" :points="nutPoints" />
          <circle class="crank-wheel-spindle" cx="50" cy="50" r="1.8" />
          <WearPieces :pieces="wear.moving[0] ?? []" :transform="UNMAGNIFIED" />
        </g>

        <!-- Light catching the top left of the rim; it stays put while the wheel turns under it -->
        <path class="crank-wheel-glint" d="M 12.1 34.4 A 41 41 0 0 1 34.4 12.1" />

        <!-- The spinner knob on its brass collar: it rides round with the disc, always upright -->
        <g class="crank-wheel-handle" :style="handleStyle">
          <ellipse class="crank-wheel-handle-shadow" cx="52.8" cy="53.6" rx="7.8" ry="7.2" />
          <circle class="crank-wheel-collar" cx="50" cy="50" r="8" />
          <circle class="crank-wheel-collar-ring" cx="50" cy="50" r="8" />
          <circle class="crank-wheel-knob-foot" cx="50" cy="50" :r="KNOB_SIZE" />
          <polygon class="crank-wheel-knob-body" :points="knobBodyPoints" />
          <circle
            class="crank-wheel-knob-end"
            :cx="knobEnd.x"
            :cy="knobEnd.y"
            :r="KNOB_SIZE"
            :fill="`url(#${drawingId}-knob)`"
          />
          <circle
            class="crank-wheel-knob-rim"
            :cx="knobEnd.x"
            :cy="knobEnd.y"
            :r="KNOB_SIZE - 0.4"
          />
          <ellipse
            class="crank-wheel-knob-glint"
            :cx="knobEnd.x - 1.9"
            :cy="knobEnd.y - 2"
            rx="1.8"
            ry="1.1"
            :transform="`rotate(-35 ${knobEnd.x - 1.9} ${knobEnd.y - 2})`"
          />
        </g>
      </g>
    </svg>
    <span v-worn class="label-plate" aria-hidden="true">{{ label }}</span>
  </div>
</template>

<style scoped>
.crank-wheel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.375rem;
  width: 100%;
  border-radius: 0.5rem;
  user-select: none;
  -webkit-user-select: none;
}

.crank-wheel.is-disabled {
  opacity: 0.55;
}

/* The disc stands a little beyond its box, so nothing clips its edge */
.crank-wheel-drawing {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
  touch-action: none;
  cursor: grab;
}

.crank-wheel-drawing.is-turning {
  cursor: grabbing;
}

.is-disabled .crank-wheel-drawing {
  cursor: not-allowed;
}

.crank-wheel-shadow {
  fill: var(--color-panel-shadow);
}

/* Keyboard steps ease round; dragging follows the pointer directly */
.crank-wheel-spinner,
.crank-wheel-handle {
  transform-box: view-box;
  transform-origin: 50% 50%;
  transition: transform 0.12s ease-out;
}

.is-turning .crank-wheel-spinner,
.is-turning .crank-wheel-handle {
  transition: none;
}

/* Cast iron: a dark edge round a face lit from the top left, machined bright at the rim */
.crank-wheel-rim-edge {
  fill: var(--color-cast-iron-dark);
}

.crank-wheel-face-light {
  stop-color: var(--color-cast-iron);
}

.crank-wheel-face-dark {
  stop-color: var(--color-cast-iron-dark);
}

.crank-wheel-hole {
  fill: var(--color-panel-shadow);
}

.crank-wheel-hole-lip {
  fill: none;
  stroke: var(--color-cast-iron-dark);
  stroke-width: 1.4;
}

.crank-wheel-rim-groove {
  fill: none;
  stroke: var(--color-cast-iron-dark);
  stroke-width: 0.8;
  opacity: 0.8;
}

.crank-wheel-machined {
  fill: none;
  stroke: var(--color-cast-iron-light);
  stroke-width: 1.3;
  opacity: 0.75;
}

/* The brass boss and nut at the hub */
.crank-wheel-boss-edge {
  fill: var(--color-cast-iron-dark);
}

.crank-wheel-boss-light {
  stop-color: var(--color-dial);
}

.crank-wheel-boss-mid {
  stop-color: var(--color-brass);
}

.crank-wheel-boss-dark {
  stop-color: var(--color-brass-dark);
}

.crank-wheel-nut {
  fill: var(--color-brass-dark);
}

.crank-wheel-spindle {
  fill: var(--color-bakelite);
}

.crank-wheel-glint {
  fill: none;
  stroke: var(--color-engraving);
  stroke-width: 1.4;
  stroke-linecap: round;
  opacity: 0.5;
}

/* The bakelite knob on its brass collar */
.crank-wheel-handle-shadow {
  fill: var(--color-shadow);
}

.crank-wheel-collar {
  fill: var(--color-brass);
}

.crank-wheel-collar-ring {
  fill: none;
  stroke: var(--color-brass-dark);
  stroke-width: 1;
}

.crank-wheel-knob-foot,
.crank-wheel-knob-body {
  fill: var(--color-bakelite);
}

.crank-wheel-knob-light {
  stop-color: var(--color-bakelite-light);
}

.crank-wheel-knob-mid {
  stop-color: var(--color-bakelite);
}

.crank-wheel-knob-dark {
  stop-color: var(--color-plate);
}

.crank-wheel-knob-rim {
  fill: none;
  stroke: var(--color-bakelite-light);
  stroke-width: 0.5;
  opacity: 0.5;
}

.crank-wheel-knob-glint {
  fill: var(--color-engraving);
  opacity: 0.35;
}
</style>
