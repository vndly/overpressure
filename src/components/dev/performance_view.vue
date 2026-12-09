<!-- Dev server only: the frame loop's numbers on a small phosphor screen pinned to the bottom left corner, refreshed with
     each sample the game screen hands to `show`, about once a second -->
<script setup lang="ts">
import {onMounted, useTemplateRef} from 'vue'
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

const LABEL_WIDTH = 6 // characters each number's label takes, so the values line up
const CELL_WIDTH = 16 // characters each label and value take with the space after them, so the columns line up
const MEGABYTE = 1024 * 1024 // bytes in a megabyte, as the heap is shown
const GIGABYTE = 1024 * MEGABYTE // bytes in a gigabyte, as the heap is shown
const MISSING = '--' // shown for a number not measured yet

const readout = useTemplateRef<HTMLElement>('readout')

let lastStep: number | null = null // the latest step time of a sample with a step in it, in milliseconds, held while the mission waits

/**
 * One number of the readout: its label, then its value, padded so the next column lines up.
 * @param label What the number measures.
 * @param value Its value.
 */
function formatCell(label: string, value: string): string {
  return (label.padEnd(LABEL_WIDTH) + value).padEnd(CELL_WIDTH)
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
  return bytes >= GIGABYTE ? `${(bytes / GIGABYTE).toFixed(1)} GB` : `${Math.round(bytes / MEGABYTE)} MB`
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
 * The readout's text for a sample: frames per second and the heap used on the first line, the time between frames,
 * the mission's step and the heap's limit on the second.
 * @param sample The sample, or null before the first one.
 */
function describe(sample: FrameSample | null): string {
  // A sample with no step, while the mission waits, keeps the last step time shown
  if (sample !== null && sample.step !== null) {
    lastStep = sample.step
  }
  const heap = readHeap()
  const first = [formatCell('FPS', sample === null ? MISSING : String(Math.round(sample.framesPerSecond)))]
  const second = [
    formatCell('Frame', formatMilliseconds(sample?.interval ?? null, 1)),
    formatCell('Step', formatMilliseconds(lastStep, 2)),
  ]
  if (heap !== null) {
    first.push(formatCell('', ''), formatCell('Heap', formatBytes(heap.used)))
    second.push(formatCell('of', formatBytes(heap.limit)))
  }
  return [
    first.join('').trimEnd(),
    second.join('').trimEnd(),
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
  <pre ref="readout" class="performance-view" aria-hidden="true"></pre>
</template>

<style scoped>
/* A small phosphor screen in a bakelite bezel, pinned to the corner and laid last on the page, over the game and its
   dialogs; it lets the pointer through to the controls under it */
.performance-view {
  position: fixed;
  bottom: 0.5rem;
  left: 0.5rem;
  margin: 0;
  padding: 0.25rem 0.5rem;
  border: 0.1875rem solid var(--color-bakelite);
  border-radius: 0.3125rem;
  background: var(--color-screen-inset);
  box-shadow: inset 0 0 0.5rem var(--color-shadow);
  color: var(--color-phosphor);
  font-family: var(--font-screen);
  font-size: 1rem;
  line-height: 1.1;
  text-shadow: 0 0 0.25rem var(--color-phosphor-glow);
  white-space: pre;
  pointer-events: none;
}
</style>
