<!-- A bat-handle toggle switch: a chrome handle through a threaded bushing on a hex nut, its name plate under it. The
     handle thrown up is on, down is off; it flips through the bushing as it is thrown. -->
<script setup lang="ts">
import {inject, useId, useTemplateRef} from 'vue'
import {SOUND_BOARD} from '@/audio/sound_board_key'
import {useDrawingWear, vWorn} from '@/components/rooms/part_paint'
import WearPieces from '@/components/rooms/wear_pieces.vue'

defineProps<{
  on: boolean // whether the handle is thrown up
  label: string // engraved on its name plate and read out to assistive technology
}>()

const emit = defineEmits<{
  toggle: [] // the handle was thrown
}>()

const sound = inject(SOUND_BOARD, null) // plays the handle snapping over; none on screens that hand down no board

/**
 * Throws the handle: it snaps over under the hand, and its owner is asked to change its position.
 */
function toggle(): void {
  sound?.touch('snap')
  emit('toggle')
}

const drawing = useTemplateRef<SVGSVGElement>('drawing')
// The handle carries its own wear, so it flips with it; its shadow is left alone
const wear = useDrawingWear(drawing, () => 'toggle', {
  moving: [
    {
      part: '.toggle-switch-handle',
    },
  ],
  leftOut: '.toggle-switch-shadow',
  reading: {
    // Chrome and a steel nut, not the panels' paint
    remap: {
      paint: 'steel',
    },
  },
})

const drawingId = useId() // keeps this switch's gradient ids apart from any other drawing's
const HANDLE = 'M27.5 47 L24.5 13 Q30 7 35.5 13 L32.5 47 Z' // the bat handle thrown up, from the bushing to its tip
</script>

<template>
  <div class="toggle-switch">
    <button
      type="button"
      role="switch"
      class="toggle-switch-button"
      :class="{'is-on': on}"
      :aria-checked="on"
      :aria-label="label"
      @click="toggle"
    >
      <svg ref="drawing" class="toggle-switch-drawing" viewBox="0 0 60 90" aria-hidden="true">
        <defs>
          <linearGradient :id="`${drawingId}-chrome`" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="var(--color-steel-dark)" />
            <stop offset="0.35" stop-color="var(--color-cast-iron-light)" />
            <stop offset="0.55" stop-color="var(--color-steel)" />
            <stop offset="1" stop-color="var(--color-steel-dark)" />
          </linearGradient>
          <radialGradient :id="`${drawingId}-nut`" cx="0.4" cy="0.35" r="0.75">
            <stop offset="0" stop-color="var(--color-cast-iron)" />
            <stop offset="1" stop-color="var(--color-cast-iron-dark)" />
          </radialGradient>
        </defs>
        <!-- The panel's recess round the bushing, the hex nut and the threaded bushing through it -->
        <circle class="toggle-switch-recess" cx="30" cy="46" r="20" />
        <polygon class="toggle-switch-nut" points="30,30 43.9,38 43.9,54 30,62 16.1,54 16.1,38" :fill="`url(#${drawingId}-nut)`" />
        <circle class="toggle-switch-bushing" cx="30" cy="46" r="9" />
        <circle class="toggle-switch-hole" cx="30" cy="46" r="5.5" />
        <WearPieces :pieces="wear.fixed" />
        <!-- The handle's shadow, cast down and to the right whichever way it is thrown -->
        <g transform="translate(2.5 2)">
          <g class="toggle-switch-flip toggle-switch-shadow">
            <path :d="HANDLE" />
          </g>
        </g>
        <g class="toggle-switch-flip toggle-switch-handle">
          <path class="toggle-switch-bat" :d="HANDLE" :fill="`url(#${drawingId}-chrome)`" />
          <ellipse class="toggle-switch-tip" cx="30" cy="12.5" rx="5.2" ry="2.6" />
          <WearPieces :pieces="wear.moving[0] ?? []" />
        </g>
      </svg>
    </button>
    <span v-worn class="label-plate" aria-hidden="true">{{ label }}</span>
  </div>
</template>

<style scoped>
.toggle-switch {
  display: grid;
  justify-items: center;
  gap: 0.375rem;
}

/* --toggle-size sets the switch's width; its plate sits under it */
.toggle-switch-button {
  width: var(--toggle-size, 3.25rem);
  padding: 0;
  border: 0;
  border-radius: 0.375rem;
  background: none;
  cursor: pointer;
}

.toggle-switch-button:focus-visible {
  outline: 0.1875rem solid var(--color-lamp);
  outline-offset: 0.125rem;
}

.toggle-switch-drawing {
  display: block;
  width: 100%;
  overflow: visible;
}

.toggle-switch-recess {
  fill: var(--color-panel-shadow);
  stroke: var(--color-panel-highlight);
  stroke-width: 0.6;
}

.toggle-switch-nut {
  stroke: var(--color-cast-iron-dark);
  stroke-width: 0.8;
}

.toggle-switch-bushing {
  fill: var(--color-steel-dark);
  stroke: var(--color-cast-iron-light);
  stroke-width: 0.8;
}

.toggle-switch-hole {
  fill: var(--color-cast-iron-dark);
}

.toggle-switch-shadow {
  fill: var(--color-shadow);
}

.toggle-switch-bat {
  stroke: var(--color-cast-iron-dark);
  stroke-width: 0.6;
}

.toggle-switch-tip {
  fill: var(--color-cast-iron-light);
  stroke: var(--color-steel-dark);
  stroke-width: 0.6;
}

/* Thrown down while off: the handle and its shadow flip through the bushing */
.toggle-switch-flip {
  transform: scaleY(-1);
  transform-origin: 30px 46px;
  transition: transform 0.12s ease-in;
}

.is-on .toggle-switch-flip {
  transform: none;
}
</style>
