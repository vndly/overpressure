<!-- A big round bakelite push button in a lamp ring: it acts for as long as it is held down -->
<script setup lang="ts">
import {computed, onBeforeUnmount, ref, useTemplateRef, watch} from 'vue'

/** What is holding the button down */
type HoldSource = 'pointer' | 'keyboard'

const props = withDefaults(defineProps<{
  label: string // the button's name, engraved on the plate under it and read out to assistive technology
  disabled?: boolean // a dead button: it cannot be pressed, and lets go if pressed when it dies
  lit?: boolean // the lamp ring glows amber while true
}>(), {
  disabled: false,
  lit: false,
})

const emit = defineEmits<{
  'hold-start': [] // the button went down
  'hold-end': [] // the button came back up; always follows a hold-start
}>()

const button = useTemplateRef<HTMLButtonElement>('button')
const holdSource = ref<HoldSource | null>(null) // what is holding the button down, if anything
let holdPointerId: number | null = null // the pointer holding the button down, if a pointer is

/** Whether the button is held down */
const isHeld = computed(() => holdSource.value !== null)

/**
 * Presses the button, unless it is dead or already down
 */
function startHold(source: HoldSource) {
  if (props.disabled || holdSource.value !== null) {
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
  if (props.disabled || holdSource.value !== null || event.button !== 0) {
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
      'is-held': isHeld,
      'is-lit': lit,
      'is-disabled': disabled,
    }"
  >
    <button
      ref="button"
      class="hold-button-press"
      type="button"
      :aria-label="label"
      :aria-pressed="isHeld"
      :disabled="disabled"
      @pointerdown="onPointerDown"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @lostpointercapture="onPointerEnd"
      @keydown="onKeydown"
      @keyup="onKeyup"
      @blur="endHold"
      @contextmenu.prevent
    >
      <svg class="hold-button-drawing" viewBox="0 0 100 100" aria-hidden="true">
        <circle class="hold-button-recess" cx="50" cy="50" r="49" />
        <circle class="hold-button-glow" cx="50" cy="50" r="43" />
        <circle class="hold-button-ring" cx="50" cy="50" r="42.5" />
        <path class="hold-button-ring-glint" d="M 10.06 35.46 A 42.5 42.5 0 0 1 35.46 10.06" />
        <circle class="hold-button-collar" cx="50" cy="50" r="38.5" />
        <g class="hold-button-cap">
          <circle class="hold-button-cap-body" cx="50" cy="50" r="33" />
          <circle class="hold-button-cap-dish" cx="50" cy="50" r="25" />
          <ellipse class="hold-button-cap-glint" cx="40" cy="36" rx="13" ry="7.5" transform="rotate(-35 40 36)" />
        </g>
      </svg>
    </button>
    <span class="label-plate" aria-hidden="true">{{ label }}</span>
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

.hold-button-press {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  cursor: pointer;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: rgba(0, 0, 0, 0);
}

.hold-button-press:disabled {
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

/* The lamp ring: dark glass until lit, then amber with light spilling round it */
.hold-button-glow {
  fill: none;
  stroke: var(--color-lamp);
  stroke-width: 12;
  opacity: 0;
  transition: opacity 0.15s ease-out;
}

.is-lit .hold-button-glow {
  opacity: 0.3;
}

.hold-button-ring {
  fill: none;
  stroke: var(--color-lamp-off);
  stroke-width: 6;
  transition: stroke 0.15s ease-out;
}

.is-lit .hold-button-ring {
  stroke: var(--color-lamp);
}

.hold-button-ring-glint {
  fill: none;
  stroke: var(--color-engraving);
  stroke-width: 1.2;
  stroke-linecap: round;
  opacity: 0.35;
}

.hold-button-collar {
  fill: var(--color-plate);
}

/* The cap sinks into its collar while held */
.hold-button-cap {
  transform-box: view-box;
  transform-origin: 50% 50%;
  transition: transform 0.06s ease-out;
}

.is-held .hold-button-cap {
  transform: scale(0.93);
}

.hold-button-cap-body {
  fill: var(--color-bakelite);
  stroke: var(--color-ink);
  stroke-width: 1;
}

.hold-button-cap-dish {
  fill: none;
  stroke: var(--color-ink);
  stroke-width: 1.2;
}

.hold-button-cap-glint {
  fill: var(--color-engraving);
  opacity: 0.14;
  transition: opacity 0.06s ease-out;
}

.is-held .hold-button-cap-glint {
  opacity: 0.05;
}
</style>
