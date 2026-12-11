<!-- Dev server only: pinned to the bottom left corner, one bakelite housing holding the bug button that opens the dev
     drawer and, right of it, the frame loop's numbers on a small phosphor screen, refreshed with each sample the game
     screen hands to `show`, about once a second -->
<script setup lang="ts">
import {onMounted, useTemplateRef} from 'vue'
import {vWorn} from '@/components/rooms/part_paint'
import type {FrameSample} from '@/game/frame_stats'

/** The JavaScript heap's size, in bytes */
interface HeapSize {
  used: number // taken by the page now
  limit: number // the most the page may take
}

/** What the game screen calls on the readout */
export interface PerformanceViewHandle {
  show: (sample: FrameSample | null) => void // writes a sample's numbers into the readout, or placeholders before the first sample
}

const COLUMN_WIDTH = 15 // characters the first column takes with the space after it, so the second column lines up
const MEGABYTE = 1024 * 1024 // bytes in a megabyte, as the heap is shown
const GIGABYTE = 1024 * MEGABYTE // bytes in a gigabyte, as the heap is shown
const MISSING = '--' // shown for a number not measured yet

const emit = defineEmits<{
  'toggle-dev': [] // the developer wants the dev drawer open or shut
}>()

const readout = useTemplateRef<HTMLElement>('readout')

let lastStep: number | null = null // the latest step time of a sample with a step in it, in milliseconds, held while the mission waits

/**
 * One line of the readout: its first number, padded so the second column lines up, then its second number, if any. A
 * first number too long for its column still keeps a space before the second.
 * @param first The first number, its label and value.
 * @param second The second number, its label and value, or null to show the first alone.
 */
function formatLine(first: string, second: string | null): string {
  return second === null ? first : `${first.padEnd(COLUMN_WIDTH - 1)} ${second}`
}

/**
 * A time as shown, in milliseconds.
 * @param milliseconds The time, or null when it wasn't measured.
 * @param digits Decimals shown.
 */
function formatMilliseconds(milliseconds: number | null, digits: number): string {
  return milliseconds === null ? MISSING : `${milliseconds.toFixed(digits)} ms`
}

/**
 * A size in bytes as shown, in megabytes below a gigabyte and in gigabytes above.
 * @param bytes The size.
 */
function formatBytes(bytes: number): string {
  return bytes >= GIGABYTE ? `${(bytes / GIGABYTE).toFixed(1)}GB` : `${Math.round(bytes / MEGABYTE)}MB`
}

/**
 * The JavaScript heap's size, which only Chromium tells, or null when the browser doesn't.
 */
function readHeap(): HeapSize | null {
  if (!('memory' in performance)) {
    return null
  }
  const memory = performance.memory
  if (typeof memory !== 'object' || memory === null || !('usedJSHeapSize' in memory) || !('jsHeapSizeLimit' in memory)) {
    return null
  }
  const used = memory.usedJSHeapSize
  const limit = memory.jsHeapSizeLimit
  if (typeof used !== 'number' || typeof limit !== 'number') {
    return null
  }
  return {
    used: used,
    limit: limit,
  }
}

/**
 * The readout's text for a sample: frames per second and the heap, used of its limit, on the first line, the time
 * between frames and the mission's step on the second.
 * @param sample The sample, or null before the first one.
 */
function describe(sample: FrameSample | null): string {
  // A sample with no step, while the mission waits, keeps the last step time shown
  if (sample !== null && sample.step !== null) {
    lastStep = sample.step
  }
  const heap = readHeap()
  const framesPerSecond = `FPS ${sample === null ? MISSING : String(Math.round(sample.framesPerSecond))}`
  const heapSize = heap === null ? null : `Heap ${formatBytes(heap.used)}/${formatBytes(heap.limit)}`
  return [
    formatLine(framesPerSecond, heapSize),
    formatLine(`Frame ${formatMilliseconds(sample?.interval ?? null, 1)}`, `Step ${formatMilliseconds(lastStep, 2)}`),
  ].join('\n')
}

/**
 * Writes a sample's numbers into the readout, straight into the element, outside Vue's reactivity.
 * @param sample The sample, or null before the first one.
 */
function show(sample: FrameSample | null): void {
  if (readout.value !== null) {
    readout.value.textContent = describe(sample)
  }
}

onMounted(() => {
  show(null)
})

defineExpose({
  show: show,
})
</script>

<template>
  <div class="performance-view">
    <!-- A bug: the developer's tools -->
    <button
      v-worn="'dev'"
      type="button"
      class="performance-view-button"
      aria-label="Dev tools"
      title="Dev tools"
      aria-keyshortcuts="`"
      @click="emit('toggle-dev')"
    >
      <svg class="performance-view-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path
          class="performance-view-icon-line"
          d="M 10 6 L 8 3.5 M 14 6 L 16 3.5 M 7.5 11 L 4 9.5 M 16.5 11 L 20 9.5 M 7 14.5 L 3.5 14.5 M 17 14.5 L 20.5 14.5 M 7.5 18 L 4.5 20.5 M 16.5 18 L 19.5 20.5"
        />
        <circle class="performance-view-icon-fill" cx="12" cy="7.5" r="2.75" />
        <ellipse class="performance-view-icon-fill" cx="12" cy="14.5" rx="5" ry="6" />
        <path class="performance-view-icon-seam" d="M 12 10 L 12 19.5" />
      </svg>
    </button>
    <pre ref="readout" class="performance-view-screen" aria-hidden="true"></pre>
  </div>
</template>

<style scoped>
/* One bakelite housing, pinned to the corner and laid last on the page, over the game and its dialogs; only the button
   takes the pointer, the rest lets it through to the controls under it */
.performance-view {
  position: fixed;
  bottom: 0.5rem;
  left: 0.5rem;
  display: flex;
  gap: 0.25rem;
  padding: 0.25rem;
  border-radius: 0.375rem;
  background: var(--color-bakelite);
  box-shadow: 0 0.125rem 0.375rem var(--color-shadow);
  pointer-events: none;
}

/* A square bakelite key, set in the housing at the left, as tall as the screen beside it and as wide:
   the screen's two lines and its padding */
.performance-view-button {
  display: grid;
  place-items: center;
  width: calc(2 * 1.1rem + 2 * 0.25rem);
  padding: 0;
  border: 0;
  border-radius: 0.25rem;
  background: var(--color-bakelite);
  cursor: pointer;
  pointer-events: auto;
}

.performance-view-icon {
  display: block;
  width: 1.5rem;
  height: 1.5rem;
}

.performance-view-icon-fill {
  fill: var(--color-engraving);
}

.performance-view-icon-line {
  fill: none;
  stroke: var(--color-engraving);
  stroke-width: 2;
  stroke-linecap: round;
}

/* The line down the bug's back, cut through to the bakelite */
.performance-view-icon-seam {
  fill: none;
  stroke: var(--color-bakelite);
  stroke-width: 1.25;
  stroke-linecap: round;
}

/* A small phosphor screen sunk into the housing */
.performance-view-screen {
  margin: 0;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  background: var(--color-screen-inset);
  box-shadow: inset 0 0 0.5rem var(--color-shadow);
  color: var(--color-phosphor);
  font-family: var(--font-screen);
  font-size: 1rem;
  line-height: 1.1;
  text-shadow: 0 0 0.25rem var(--color-phosphor-glow);
  white-space: pre;
}
</style>
