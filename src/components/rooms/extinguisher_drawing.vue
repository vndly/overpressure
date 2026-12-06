<!-- The extinguisher as it stands in the tool cabinet: a red CO2 cylinder with a cream label showing a fire, a chrome valve
     with its squeeze lever and safety pin, and a black discharge horn on its hose. An SVG group drawn in a 120 × 180 box,
     for an <svg> to place -->
<script setup lang="ts">
import {useId} from 'vue'

/** The hose from the valve's outlet round to the horn */
const HOSE_PATH = 'M 71 29 C 97 29, 102 58, 94 86'

const drawingId = useId() // keeps this drawing's gradient ids apart from every other drawing's
</script>

<template>
  <g class="extinguisher-drawing">
    <defs>
      <linearGradient :id="`${drawingId}-paint`" x1="30" y1="0" x2="78" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color: var(--color-cabinet-red-dark)" />
        <stop offset="0.16" style="stop-color: var(--color-cabinet-red)" />
        <stop offset="0.3" style="stop-color: var(--color-cabinet-red-light)" />
        <stop offset="0.46" style="stop-color: var(--color-cabinet-red)" />
        <stop offset="0.86" style="stop-color: var(--color-cabinet-red-dark)" />
        <stop offset="1" style="stop-color: var(--color-ink)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-chrome`" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" style="stop-color: var(--color-steel-dark)" />
        <stop offset="0.3" style="stop-color: var(--color-engraving)" />
        <stop offset="0.55" style="stop-color: var(--color-steel)" />
        <stop offset="1" style="stop-color: var(--color-steel-dark)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-horn`" x1="81" y1="0" x2="105" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color: var(--color-ink)" />
        <stop offset="0.3" style="stop-color: var(--color-rubber-light)" />
        <stop offset="0.55" style="stop-color: var(--color-bakelite)" />
        <stop offset="1" style="stop-color: var(--color-ink)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-label`" x1="35" y1="0" x2="73" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color: var(--color-ink)" stop-opacity="0.35" />
        <stop offset="0.25" style="stop-color: var(--color-ink)" stop-opacity="0" />
        <stop offset="0.75" style="stop-color: var(--color-ink)" stop-opacity="0" />
        <stop offset="1" style="stop-color: var(--color-ink)" stop-opacity="0.45" />
      </linearGradient>
    </defs>

    <!-- The hose, behind the cylinder -->
    <path :d="HOSE_PATH" class="extinguisher-hose-edge" />
    <path :d="HOSE_PATH" class="extinguisher-hose" />
    <path :d="HOSE_PATH" class="extinguisher-hose-shine" transform="translate(-0.8 -0.8)" />

    <!-- The red cylinder, its seams and its foot -->
    <path
      d="M 30 64 C 30 50, 42 44, 54 44 C 66 44, 78 50, 78 64 V 164 Q 78 170, 72 170 H 36 Q 30 170, 30 164 Z"
      :fill="`url(#${drawingId}-paint)`"
      class="extinguisher-outline"
    />
    <path d="M 31 61 Q 54 66, 77 61" class="extinguisher-seam" />
    <rect
      x="30"
      y="161"
      width="48"
      height="9"
      rx="1.5"
      class="extinguisher-foot"
    />
    <path d="M 31 162 H 77" class="extinguisher-seam" />
    <rect
      x="35.5"
      y="56"
      width="3"
      height="104"
      rx="1.5"
      class="extinguisher-shine"
    />
    <path d="M 40 50 Q 48 46, 56 46" class="extinguisher-shine-line" />

    <!-- The cream label with its black band and a fire, shaded where it wraps round the cylinder -->
    <rect
      x="35"
      y="74"
      width="38"
      height="52"
      rx="1.2"
      class="extinguisher-label"
    />
    <rect
      x="35"
      y="74"
      width="38"
      height="8"
      rx="1.2"
      class="extinguisher-label-band"
    />
    <path
      d="M 54 121 C 47.5 121, 43.2 116.5, 43.2 110.5 C 43.2 104.5, 47 100.5, 47 95 C 50 97.5, 51.5 99.5, 51.6 102.5 C 53.5 97.5, 57.5 92.5, 56 86 C 61.5 90, 65.5 97, 65.5 105 C 65.5 114.5, 61 121, 54 121 Z"
      class="extinguisher-flame"
    />
    <path
      d="M 54 118.5 C 50.8 118.5, 48.6 116.2, 48.8 113 C 49 109.8, 51.6 108.2, 52.2 104.8 C 54.2 106.4, 55 108, 55 110 C 56.4 108.4, 57.4 106.2, 57.2 103.6 C 59.6 106.4, 60.4 109.6, 60.2 112.6 C 60 116, 57.6 118.5, 54 118.5 Z"
      class="extinguisher-flame-core"
    />
    <rect
      x="35"
      y="74"
      width="38"
      height="52"
      rx="1.2"
      :fill="`url(#${drawingId}-label)`"
    />

    <!-- The chrome valve: its threaded neck, the outlet, the carrying handle and the squeeze lever on its pivot -->
    <rect
      x="47"
      y="36"
      width="14"
      height="9"
      rx="1"
      :fill="`url(#${drawingId}-chrome)`"
      class="extinguisher-outline-steel"
    />
    <path d="M 47 39 H 61 M 47 42 H 61" class="extinguisher-thread" />
    <path
      d="M 45 23 Q 45 21, 47 21 L 63 21 Q 65 21, 65 23 L 65 36 Q 65 37, 64 37 L 46 37 Q 45 37, 45 36 Z"
      :fill="`url(#${drawingId}-chrome)`"
      class="extinguisher-outline-steel"
    />
    <path d="M 64 25.5 H 70 L 72 26.5 V 31.5 L 70 32.5 H 64 Z" :fill="`url(#${drawingId}-chrome)`" class="extinguisher-outline-steel" />
    <path d="M 67 25.5 V 32.5" class="extinguisher-thread" />
    <path d="M 46 31.5 L 23 31.5 Q 19 31.5, 19 28.5 Q 19 26, 22.5 26 L 46 27 Z" :fill="`url(#${drawingId}-chrome)`" class="extinguisher-outline-steel" />
    <path d="M 63 20 L 25 14.5 Q 21 14, 21 17.2 Q 21 20, 25 20.4 L 57 25 Z" :fill="`url(#${drawingId}-chrome)`" class="extinguisher-outline-steel" />
    <path d="M 26 15.8 L 58 20.4" class="extinguisher-shine-line" />
    <circle cx="58.5" cy="22.5" r="1.6" class="extinguisher-pivot" />

    <!-- The safety pin through the valve, and its pull ring -->
    <path d="M 39.5 23.5 L 49 24" class="extinguisher-pin" />
    <circle cx="37" cy="23.5" r="3.3" class="extinguisher-pin-ring" />

    <!-- The horn: its clip on the cylinder, the ribbed grip and the flared mouth -->
    <rect
      x="76"
      y="106"
      width="16"
      height="4"
      rx="1"
      :fill="`url(#${drawingId}-chrome)`"
      class="extinguisher-outline-steel"
    />
    <rect
      x="89"
      y="84"
      width="9"
      height="17"
      rx="2"
      class="extinguisher-horn-grip"
    />
    <path d="M 90 89 H 97 M 90 92.5 H 97 M 90 96 H 97" class="extinguisher-horn-grip-rib" />
    <path
      d="M 90.5 101 L 96.5 101 L 105 146 Q 105.5 150, 101 150 L 86 150 Q 81.5 150, 82 146 Z"
      :fill="`url(#${drawingId}-horn)`"
      class="extinguisher-outline"
    />
    <ellipse
      cx="93.5"
      cy="150"
      rx="11.6"
      ry="2.2"
      class="extinguisher-horn-mouth"
    />
    <path d="M 92 104 L 87.5 144" class="extinguisher-shine-line extinguisher-horn-shine" />
  </g>
</template>

<style scoped>
.extinguisher-outline {
  stroke: var(--color-ink);
  stroke-width: 0.7;
  stroke-linejoin: round;
}

.extinguisher-outline-steel {
  stroke: var(--color-steel-dark);
  stroke-width: 0.6;
  stroke-linejoin: round;
}

.extinguisher-seam {
  fill: none;
  stroke: var(--color-cabinet-red-dark);
  stroke-width: 0.8;
  opacity: 0.8;
}

.extinguisher-foot {
  fill: var(--color-cabinet-red-dark);
  stroke: var(--color-ink);
  stroke-width: 0.6;
}

/* Light running down the curve of the cylinder and along the chrome */
.extinguisher-shine {
  fill: var(--color-engraving);
  opacity: 0.3;
}

.extinguisher-shine-line {
  fill: none;
  stroke: var(--color-engraving);
  stroke-width: 0.8;
  stroke-linecap: round;
  opacity: 0.55;
}

.extinguisher-horn-shine {
  opacity: 0.25;
}

.extinguisher-label {
  fill: var(--color-dial);
  stroke: var(--color-ink);
  stroke-width: 0.5;
}

.extinguisher-label-band {
  fill: var(--color-ink);
}

/* The fire printed on the label: a red flame with an amber heart */
.extinguisher-flame {
  fill: var(--color-cabinet-red);
  stroke: var(--color-ink);
  stroke-width: 0.6;
  stroke-linejoin: round;
}

.extinguisher-flame-core {
  fill: var(--color-lamp);
}

.extinguisher-thread {
  stroke: var(--color-steel-dark);
  stroke-width: 0.5;
}

.extinguisher-pivot {
  fill: var(--color-steel-dark);
}

.extinguisher-pin {
  stroke: var(--color-steel);
  stroke-width: 1.2;
  stroke-linecap: round;
}

.extinguisher-pin-ring {
  fill: none;
  stroke: var(--color-engraving);
  stroke-width: 1.1;
}

.extinguisher-hose-edge {
  fill: none;
  stroke: var(--color-ink);
  stroke-width: 5.6;
  stroke-linecap: round;
}

.extinguisher-hose {
  fill: none;
  stroke: var(--color-bakelite);
  stroke-width: 4;
  stroke-linecap: round;
}

.extinguisher-hose-shine {
  fill: none;
  stroke: var(--color-rubber-light);
  stroke-width: 1;
  stroke-linecap: round;
  opacity: 0.8;
}

.extinguisher-horn-grip {
  fill: var(--color-bakelite);
  stroke: var(--color-ink);
  stroke-width: 0.6;
}

.extinguisher-horn-grip-rib {
  stroke: var(--color-ink);
  stroke-width: 0.8;
}

.extinguisher-horn-mouth {
  fill: var(--color-ink);
  stroke: var(--color-rubber-light);
  stroke-width: 0.6;
}
</style>
