<!-- A brass handwheel, turned by dragging round its centre or with the arrow keys; it reports each turn, not a position -->
<script setup lang="ts">
import {computed, useTemplateRef} from 'vue'
import {useHandwheelTurning, wheelPoint} from '@/components/controls/handwheel_turning'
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
const wear = useDrawingWear(wheel, () => `valve-${props.label}`, {
  moving: [
    {
      part: '.valve-wheel-spinner',
    },
  ],
  leftOut: '.valve-wheel-glint',
})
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
  onTurn: (delta) => emit('turn', delta),
})

/** The spokes, from the hub to the rim */
const spokes = spokeAngles.map((angle) => ({
  angle: angle,
  inner: wheelPoint(9, angle),
  outer: wheelPoint(38, angle),
}))

/** The knurled grips round the outside of the rim */
const grips = Array.from({
  length: gripCount,
}, (_, i) => wheelPoint(44.5, i * 360 / gripCount))

/** The hexagon of the nut that holds the wheel on its spindle */
const nutPoints = Array.from({
  length: 6,
}, (_, i) => {
  const corner = wheelPoint(5.5, i * 60 + 30)
  return `${corner.x},${corner.y}`
}).join(' ')

/** Turns the drawing to the angle the wheel has turned in all */
const spinnerStyle = computed(() => ({
  transform: `rotate(${degrees.value}deg)`,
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
      :class="{'is-turning': grabbed}"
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

      <WearPieces :pieces="wear.fixed" />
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
        <WearPieces :pieces="wear.moving[0] ?? []" />
      </g>

      <!-- Light catching the top left of the rim; it stays put while the wheel turns under it -->
      <path class="valve-wheel-glint" d="M 11.47 35.98 A 41 41 0 0 1 35.98 11.47" />
    </svg>
    <span v-worn class="label-plate" aria-hidden="true">{{ label }}</span>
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
