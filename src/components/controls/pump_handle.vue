<!-- A T-handle bilge pump: drag the handle up and down its track, or use the arrow keys; it reports each stroke -->
<script setup lang="ts">
import {computed, ref, useTemplateRef, watch} from 'vue'

const props = withDefaults(defineProps<{
  label: string // the pump's name, engraved on the plate under it and read out to assistive technology
  disabled?: boolean // a jammed pump: the handle neither moves nor reports
}>(), {
  disabled: false,
})

const emit = defineEmits<{
  stroke: [distance: number] // how far the handle moved, either way, as a positive fraction of the full track
}>()

// The drawing is 100 × 200; the handle's centre travels between these heights
const viewHeight = 200
const trackTop = 22
const trackBottom = 126

// The pump barrel's top, where the rod disappears into it
const barrelTop = 150

// One arrow-key press moves the handle a quarter of the track
const keyboardStep = 0.25

const drawing = useTemplateRef<SVGSVGElement>('drawing')
const position = ref(0) // where the handle is: 0 at the top of the track, 1 at the bottom
const activePointerId = ref<number | null>(null) // the pointer working the handle, if any
let grabClientY = 0 // the pointer's height on screen when it took hold, in pixels
let grabPosition = 0 // the handle's position when the pointer took hold

/**
 * Moves the handle towards a position, stopping at the ends of the track, and reports how far it went
 */
function moveTo(target: number) {
  const reached = Math.min(1, Math.max(0, target))
  const distance = Math.abs(reached - position.value)
  if (distance === 0) {
    return
  }

  position.value = reached
  emit('stroke', distance)
}

/**
 * Takes hold of the handle; it then follows the pointer's movement, wherever on the pump the press landed
 */
function onPointerDown(event: PointerEvent) {
  if (props.disabled || activePointerId.value !== null || event.button !== 0) {
    return
  }

  drawing.value?.setPointerCapture(event.pointerId)
  activePointerId.value = event.pointerId
  grabClientY = event.clientY
  grabPosition = position.value
}

/**
 * Moves the handle with the pointer, within the track
 */
function onPointerMove(event: PointerEvent) {
  if (event.pointerId !== activePointerId.value) {
    return
  }

  const bounds = drawing.value?.getBoundingClientRect()
  if (!bounds || bounds.height === 0) {
    return
  }

  const trackPixels = bounds.height * (trackBottom - trackTop) / viewHeight
  moveTo(grabPosition + (event.clientY - grabClientY) / trackPixels)
}

/**
 * Lets go of the handle when the pointer that held it is lifted, cancelled or loses its capture
 */
function onPointerEnd(event: PointerEvent) {
  if (event.pointerId === activePointerId.value) {
    activePointerId.value = null
  }
}

/**
 * Moves the handle a quarter of the track with the up and down arrow keys
 */
function onKeydown(event: KeyboardEvent) {
  if (props.disabled || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) {
    return
  }

  event.preventDefault()
  moveTo(position.value + (event.key === 'ArrowDown' ? keyboardStep : -keyboardStep))
}

// A pump that jams mid-stroke lets go of the pointer
watch(() => props.disabled, (disabled) => {
  if (disabled) {
    activePointerId.value = null
  }
})

/** The handle's centre in the drawing */
const handleY = computed(() => Math.round((trackTop + position.value * (trackBottom - trackTop)) * 100) / 100)

/** How high the handle is raised, in percent, for assistive technology: 100 at the top of the track */
const raisedPercent = computed(() => Math.round((1 - position.value) * 100))
</script>

<template>
  <div
    class="pump-handle"
    :class="{'is-disabled': disabled}"
    role="slider"
    aria-orientation="vertical"
    aria-roledescription="pump handle"
    :aria-label="label"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="raisedPercent"
    :aria-valuetext="`${raisedPercent}% raised`"
    :aria-disabled="disabled"
    :tabindex="disabled ? -1 : 0"
    @keydown="onKeydown"
  >
    <svg
      ref="drawing"
      class="pump-handle-drawing"
      :class="{'is-pumping': activePointerId !== null}"
      viewBox="0 0 100 200"
      aria-hidden="true"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @lostpointercapture="onPointerEnd"
    >
      <!-- Guide plate with the slot the rod rides in -->
      <rect class="pump-handle-guide" x="36" y="6" width="28" height="146" rx="4" />
      <rect class="pump-handle-slot" x="46" y="14" width="8" height="136" rx="4" />

      <!-- Pump barrel, bolted to the deck under the guide -->
      <rect class="pump-handle-barrel" x="32" y="152" width="36" height="42" rx="3" />
      <rect class="pump-handle-gland" x="27" y="146" width="46" height="8" rx="2" />
      <circle class="pump-handle-bolt" cx="32" cy="150" r="1.6" />
      <circle class="pump-handle-bolt" cx="68" cy="150" r="1.6" />

      <!-- Steel rod from the handle down into the barrel -->
      <rect class="pump-handle-rod" x="47" :y="handleY" width="6" :height="barrelTop - handleY" />

      <!-- Bakelite T-grip on a brass boss -->
      <g :transform="`translate(0 ${handleY})`">
        <rect class="pump-handle-grip-shadow" x="13.5" y="-5.5" width="76" height="14" rx="7" />
        <rect class="pump-handle-grip" x="12" y="-7" width="76" height="14" rx="7" />
        <rect class="pump-handle-grip-glint" x="18" y="-4.75" width="64" height="2.25" rx="1.125" />
        <circle class="pump-handle-boss" cx="50" cy="0" r="5" />
      </g>
    </svg>
    <span class="label-plate" aria-hidden="true">{{ label }}</span>
  </div>
</template>

<style scoped>
.pump-handle {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.375rem;
  width: 100%;
  border-radius: 0.5rem;
  user-select: none;
  -webkit-user-select: none;
}

.pump-handle.is-disabled {
  opacity: 0.55;
}

.pump-handle-drawing {
  display: block;
  width: 100%;
  height: auto;
  touch-action: none;
  cursor: grab;
}

.pump-handle-drawing.is-pumping {
  cursor: grabbing;
}

.is-disabled .pump-handle-drawing {
  cursor: not-allowed;
}

.pump-handle-guide {
  fill: var(--color-panel);
  stroke: var(--color-panel-shadow);
  stroke-width: 1.5;
}

.pump-handle-slot {
  fill: var(--color-plate);
}

.pump-handle-barrel {
  fill: var(--color-brass);
  stroke: var(--color-brass-dark);
  stroke-width: 1.5;
}

.pump-handle-gland {
  fill: var(--color-brass-dark);
}

.pump-handle-bolt {
  fill: var(--color-brass);
}

.pump-handle-rod {
  fill: var(--color-panel-highlight);
  stroke: var(--color-panel-shadow);
  stroke-width: 0.75;
}

.pump-handle-grip-shadow {
  fill: var(--color-panel-shadow);
}

.pump-handle-grip {
  fill: var(--color-bakelite);
  stroke: var(--color-ink);
  stroke-width: 1;
}

.pump-handle-grip-glint {
  fill: var(--color-engraving);
  opacity: 0.2;
}

.pump-handle-boss {
  fill: var(--color-brass);
  stroke: var(--color-brass-dark);
  stroke-width: 1;
}
</style>
