<!-- The pump as it hangs in the tool cabinet: a deck piston pump, its brass barrel standing on a cast-iron foot, worked
     by a black T-handle on a steel rod, its discharge hose coiled beside it. An SVG group drawn in a 120 × 180 box,
     for an <svg> to place -->
<script setup lang="ts">
import {useId} from 'vue'

/** The hose: from the barrel's outlet down, coiled twice beside the foot, and out to its brass nozzle */
const HOSE_PATHS: readonly string[] = [
  'M 81 73 C 81 84, 88 90, 93 96',
  'M 92 96 C 108 98, 108 142, 92 144 C 78 145, 78 98, 92 97',
  'M 96 100 C 110 104, 108 146, 94 148 C 84 149, 84 128, 90 120',
  'M 93 148 C 98 156, 104 160, 105 166',
]

const drawingId = useId() // keeps this drawing's gradient ids apart from every other drawing's
</script>

<template>
  <g class="pump-drawing">
    <defs>
      <linearGradient :id="`${drawingId}-barrel`" x1="44" y1="0" x2="70" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color: var(--color-brass-dark)" />
        <stop offset="0.18" style="stop-color: var(--color-brass)" />
        <stop offset="0.32" style="stop-color: var(--color-dial)" />
        <stop offset="0.5" style="stop-color: var(--color-brass)" />
        <stop offset="0.88" style="stop-color: var(--color-brass-dark)" />
        <stop offset="1" style="stop-color: var(--color-ink)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-brass-across`" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" style="stop-color: var(--color-brass-dark)" />
        <stop offset="0.3" style="stop-color: var(--color-dial)" />
        <stop offset="0.55" style="stop-color: var(--color-brass)" />
        <stop offset="1" style="stop-color: var(--color-brass-dark)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-brass-down`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style="stop-color: var(--color-dial)" />
        <stop offset="0.35" style="stop-color: var(--color-brass)" />
        <stop offset="1" style="stop-color: var(--color-brass-dark)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-iron`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style="stop-color: var(--color-cast-iron-light)" />
        <stop offset="0.25" style="stop-color: var(--color-cast-iron)" />
        <stop offset="1" style="stop-color: var(--color-cast-iron-dark)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-chrome`" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" style="stop-color: var(--color-steel-dark)" />
        <stop offset="0.3" style="stop-color: var(--color-engraving)" />
        <stop offset="0.55" style="stop-color: var(--color-steel)" />
        <stop offset="1" style="stop-color: var(--color-steel-dark)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-rod`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style="stop-color: var(--color-engraving)" />
        <stop offset="0.5" style="stop-color: var(--color-steel)" />
        <stop offset="1" style="stop-color: var(--color-steel-dark)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-grip`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style="stop-color: var(--color-bakelite-light)" />
        <stop offset="0.35" style="stop-color: var(--color-bakelite)" />
        <stop offset="1" style="stop-color: var(--color-ink)" />
      </linearGradient>
    </defs>

    <!-- The hose, coiled beside the pump, and its brass nozzle -->
    <g v-for="path in HOSE_PATHS" :key="path">
      <path :d="path" class="pump-hose-edge" />
      <path :d="path" class="pump-hose" />
      <path :d="path" class="pump-hose-shine" transform="translate(-0.8 -0.8)" />
    </g>
    <path d="M 102 162 L 108 161 L 110 172 L 103 173 Z" :fill="`url(#${drawingId}-brass-across)`" class="pump-outline" />

    <!-- The cast-iron foot and its two bolted lugs -->
    <path d="M 36 148 H 78 L 83 158 H 31 Z" :fill="`url(#${drawingId}-iron)`" class="pump-outline" />
    <rect
      x="17"
      y="156"
      width="17"
      height="5"
      rx="1"
      :fill="`url(#${drawingId}-iron)`"
      class="pump-outline"
    />
    <rect
      x="80"
      y="156"
      width="17"
      height="5"
      rx="1"
      :fill="`url(#${drawingId}-iron)`"
      class="pump-outline"
    />
    <path d="M 20 158.5 H 31 M 83 158.5 H 94" class="pump-line-thin" />

    <!-- The brass barrel with its two bands, and the outlet the hose leaves from -->
    <rect
      x="44"
      y="56"
      width="26"
      height="93"
      rx="2"
      :fill="`url(#${drawingId}-barrel)`"
      class="pump-outline"
    />
    <rect
      x="43"
      y="70"
      width="28"
      height="4"
      rx="1"
      class="pump-band"
    />
    <rect
      x="43"
      y="130"
      width="28"
      height="4"
      rx="1"
      class="pump-band"
    />
    <rect
      x="48.5"
      y="76"
      width="2.6"
      height="52"
      rx="1.3"
      class="pump-shine"
    />
    <path d="M 70 60 H 80 Q 84 60, 84 64 V 72 H 78 V 66 H 70 Z" :fill="`url(#${drawingId}-brass-across)`" class="pump-outline" />
    <rect
      x="77.5"
      y="70"
      width="7"
      height="4"
      rx="0.8"
      :fill="`url(#${drawingId}-chrome)`"
      class="pump-outline-steel"
    />

    <!-- The barrel's cap and gland nut, the steel rod and the T-handle on top -->
    <rect
      x="41"
      y="48"
      width="32"
      height="10"
      rx="2"
      :fill="`url(#${drawingId}-brass-down)`"
      class="pump-outline"
    />
    <rect
      x="51"
      y="40"
      width="12"
      height="9"
      rx="1"
      :fill="`url(#${drawingId}-chrome)`"
      class="pump-outline-steel"
    />
    <path d="M 51 43 H 63 M 51 46 H 63" class="pump-thread" />
    <rect
      x="55.6"
      y="22"
      width="2.8"
      height="19"
      :fill="`url(#${drawingId}-rod)`"
      class="pump-outline-steel"
    />
    <rect
      x="30"
      y="15"
      width="54"
      height="8"
      rx="4"
      :fill="`url(#${drawingId}-grip)`"
      class="pump-outline"
    />
    <path d="M 34 17 H 80" class="pump-grip-shine" />
    <rect
      x="52"
      y="13.5"
      width="10"
      height="11"
      rx="1.5"
      :fill="`url(#${drawingId}-chrome)`"
      class="pump-outline-steel"
    />
  </g>
</template>

<style scoped>
.pump-outline {
  stroke: var(--color-ink);
  stroke-width: 0.7;
  stroke-linejoin: round;
}

.pump-outline-steel {
  stroke: var(--color-steel-dark);
  stroke-width: 0.6;
  stroke-linejoin: round;
}

.pump-line-thin {
  stroke: var(--color-ink);
  stroke-width: 0.5;
}

.pump-band {
  fill: var(--color-brass-dark);
  stroke: var(--color-ink);
  stroke-width: 0.5;
}

/* Light running down the curve of the barrel and along the handle */
.pump-shine {
  fill: var(--color-engraving);
  opacity: 0.3;
}

.pump-grip-shine {
  fill: none;
  stroke: var(--color-bakelite-light);
  stroke-width: 1.2;
  stroke-linecap: round;
  opacity: 0.7;
}

.pump-thread {
  stroke: var(--color-steel-dark);
  stroke-width: 0.5;
}

.pump-hose-edge {
  fill: none;
  stroke: var(--color-ink);
  stroke-width: 5.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.pump-hose {
  fill: none;
  stroke: var(--color-bakelite);
  stroke-width: 4;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.pump-hose-shine {
  fill: none;
  stroke: var(--color-rubber-light);
  stroke-width: 1;
  stroke-linecap: round;
  opacity: 0.8;
}
</style>
