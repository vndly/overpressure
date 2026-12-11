<!-- A big square lamp push button: dark glass in a black bezel that glows amber when lit; it acts for as long as it is
     held down. One a crewmate holds shows pushed in and lit, their name plate pinned to its corner, and can't be pressed -->
<script setup lang="ts">
import {computed, onBeforeUnmount, ref, useId, useTemplateRef, watch} from 'vue'
import CrewPin from '@/components/crew/crew_pin.vue'
import type {Crewmate} from '@/components/crew/crewmates'
import {useDrawingWear, vWorn} from '@/components/rooms/part_paint'
import WearPieces from '@/components/rooms/wear_pieces.vue'

/** What is holding the button down */
type HoldSource = 'pointer' | 'keyboard'

/** Heights of the prism ridges moulded across the lens, in the drawing's units */
const LENS_RIDGES = [
  25,
  33,
  41,
  49,
  57,
  65,
  73,
]

const props = withDefaults(defineProps<{
  label: string // the button's name, read out to assistive technology and engraved on its plate unless plate replaces it there
  disabled?: boolean // a dead button: it cannot be pressed, and lets go if pressed when it dies
  lit?: boolean // the lens glows amber while true
  bare?: boolean // true leaves out the plate, so the label is only read out
  plate?: string // a shorter name to engrave on the plate, where what is round the button says the rest
  heldBy?: Crewmate | null // the crewmate holding the job down: pushed in and lit at full brightness, even where the job is dead for the player, and not to be pressed
}>(), {
  disabled: false,
  lit: false,
  bare: false,
  plate: undefined,
  heldBy: null,
})

const emit = defineEmits<{
  'hold-start': [] // the button went down
  'hold-end': [] // the button came back up; always follows a hold-start
}>()

const button = useTemplateRef<HTMLButtonElement>('button')
const drawing = useTemplateRef<SVGSVGElement>('drawing')
// The lens carries its own wear, so it sinks with the lens; the light it gives off is left alone
const wear = useDrawingWear(drawing, () => `hold-${props.label}`, {
  moving: [
    {
      part: '.hold-button-lens',
    },
  ],
  leftOut: '.hold-button-spill, .hold-button-hot, .hold-button-glint, .hold-button-bezel-glint',
})
const holdSource = ref<HoldSource | null>(null) // what is holding the button down, if anything
let holdPointerId: number | null = null // the pointer holding the button down, if a pointer is
const drawingId = useId() // keeps this button's gradient and blur ids apart from every other button's

/** Whether the button is held down */
const isHeld = computed(() => holdSource.value !== null)

/**
 * Presses the button, unless it is dead or already down
 */
function startHold(source: HoldSource) {
  if (props.disabled || props.heldBy !== null || holdSource.value !== null) {
    return
  }

  holdSource.value = source
  emit('hold-start')
}

/**
 * Lets the button back up, if it was down
 */
function endHold() {
  if (holdSource.value === null) {
    return
  }

  holdSource.value = null
  holdPointerId = null
  emit('hold-end')
}

/**
 * Presses the button with the primary pointer, capturing it so the hold lasts wherever it moves
 */
function onPointerDown(event: PointerEvent) {
  if (props.disabled || props.heldBy !== null || holdSource.value !== null || event.button !== 0) {
    return
  }

  button.value?.setPointerCapture(event.pointerId)
  holdPointerId = event.pointerId
  startHold('pointer')
}

/**
 * Lets the button up when the pointer holding it is lifted, cancelled or loses its capture
 */
function onPointerEnd(event: PointerEvent) {
  if (holdSource.value === 'pointer' && event.pointerId === holdPointerId) {
    endHold()
  }
}

/**
 * Returns whether a key presses the button
 */
function isPressKey(event: KeyboardEvent): boolean {
  return event.key === ' ' || event.key === 'Enter'
}

/**
 * Presses the button with Space or Enter; the key's auto-repeat is ignored
 */
function onKeydown(event: KeyboardEvent) {
  if (!isPressKey(event)) {
    return
  }

  event.preventDefault()
  if (!event.repeat) {
    startHold('keyboard')
  }
}

/**
 * Lets the button up when the key holding it is released
 */
function onKeyup(event: KeyboardEvent) {
  if (!isPressKey(event)) {
    return
  }

  event.preventDefault()
  if (holdSource.value === 'keyboard') {
    endHold()
  }
}

// A button that dies mid-hold lets go
watch(() => props.disabled, (disabled) => {
  if (disabled) {
    endHold()
  }
})

// Every hold-start gets its hold-end, even when the button is taken away mid-hold
onBeforeUnmount(endHold)
</script>

<template>
  <div
    class="hold-button"
    :class="{
      'is-held': isHeld || heldBy !== null,
      'is-lit': lit || heldBy !== null,
      'is-disabled': disabled && heldBy === null,
      'is-taken': heldBy !== null,
    }"
  >
    <button
      ref="button"
      class="hold-button-press"
      type="button"
      :aria-label="label"
      :aria-pressed="isHeld"
      :aria-disabled="heldBy !== null ? 'true' : undefined"
      :disabled="disabled && heldBy === null"
      @pointerdown="onPointerDown"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @lostpointercapture="onPointerEnd"
      @keydown="onKeydown"
      @keyup="onKeyup"
      @blur="endHold"
      @contextmenu.prevent
    >
      <svg ref="drawing" class="hold-button-drawing" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <radialGradient :id="`${drawingId}-hot`" cx="0.5" cy="0.45" r="0.62">
            <stop offset="0" stop-color="var(--color-engraving)" stop-opacity="0.75" />
            <stop offset="0.55" stop-color="var(--color-lamp)" stop-opacity="0" />
          </radialGradient>
          <filter :id="`${drawingId}-blur`" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        <rect class="hold-button-recess" x="0" y="0" width="100" height="100" rx="7" />
        <rect class="hold-button-spill" x="9" y="9" width="82" height="82" rx="4" :filter="`url(#${drawingId}-blur)`" />
        <rect class="hold-button-bezel" x="5" y="5" width="90" height="90" rx="5" />
        <path class="hold-button-bezel-glint" d="M 8 90 V 11 Q 8 8 11 8 H 90" />
        <rect class="hold-button-well" x="15" y="15" width="70" height="70" rx="2.5" />
        <WearPieces :pieces="wear.fixed" />
        <g class="hold-button-lens">
          <rect class="hold-button-glass" x="17" y="17" width="66" height="66" rx="2" />
          <rect class="hold-button-hot" x="17" y="17" width="66" height="66" rx="2" :fill="`url(#${drawingId}-hot)`" />
          <line
            v-for="ridge in LENS_RIDGES"
            :key="ridge"
            class="hold-button-ridge"
            x1="19"
            :y1="ridge"
            x2="81"
            :y2="ridge"
          />
          <path class="hold-button-glint" d="M 19 19 H 58 L 19 47 Z" />
          <WearPieces :pieces="wear.moving[0] ?? []" />
        </g>
      </svg>
      <CrewPin class="hold-button-holder" :crewmate="heldBy" />
    </button>
    <span v-if="!bare" v-worn class="label-plate" aria-hidden="true">{{ plate ?? label }}</span>
  </div>
</template>

<style scoped>
.hold-button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.375rem;
  width: 100%;
}

.hold-button.is-disabled {
  opacity: 0.55;
}

/* The lens is --hold-button-size across (the button's full width unless an ancestor sets it), its plate under it */
.hold-button-press {
  position: relative; /* the host of a crewmate's name plate */
  display: block;
  width: var(--hold-button-size, 100%);
  padding: 0;
  border: 0;
  border-radius: 0.375rem;
  background: none;
  cursor: pointer;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: rgba(0, 0, 0, 0);
}

.hold-button-press:disabled,
.is-taken .hold-button-press {
  cursor: not-allowed;
}

.hold-button-drawing {
  display: block;
  width: 100%;
  height: auto;
}

.hold-button-recess {
  fill: var(--color-panel-shadow);
}

/* Lamp light spilling out round the bezel while lit */
.hold-button-spill {
  fill: var(--color-lamp);
  opacity: 0;
  transition: opacity 0.15s ease-out;
}

.is-lit .hold-button-spill {
  opacity: 0.55;
}

.hold-button-bezel {
  fill: var(--color-plate);
}

.hold-button-bezel-glint {
  fill: none;
  stroke: var(--color-engraving);
  stroke-width: 1;
  stroke-linecap: round;
  opacity: 0.22;
}

.hold-button-well {
  fill: var(--color-ink);
}

/* The lens sinks into its well while held */
.hold-button-lens {
  transform-box: view-box;
  transform-origin: 50% 50%;
  transition: transform 0.06s ease-out;
}

.is-held .hold-button-lens {
  transform: scale(0.94);
}

/* Dark glass at rest, amber when lit */
.hold-button-glass {
  fill: var(--color-lamp-off);
  transition: fill 0.15s ease-out;
}

.is-lit .hold-button-glass {
  fill: var(--color-lamp);
}

/* The lamp's hot spot behind the glass */
.hold-button-hot {
  opacity: 0;
  transition: opacity 0.15s ease-out;
}

.is-lit .hold-button-hot {
  opacity: 1;
}

/* Prism ridges moulded across the glass */
.hold-button-ridge {
  stroke: var(--color-ink);
  stroke-width: 0.8;
  opacity: 0.35;
}

.is-lit .hold-button-ridge {
  opacity: 0.14;
}

.hold-button-glint {
  fill: var(--color-engraving);
  opacity: 0.12;
  transition: opacity 0.06s ease-out;
}

.is-held .hold-button-glint {
  opacity: 0.05;
}
</style>
