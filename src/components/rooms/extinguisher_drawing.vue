<!-- The extinguisher as it stands in the tool cabinet: a 1950s copper soda-acid cylinder with brass bands, a riveted seam,
     a knurled cap, an oval name plate and its hose. An SVG group drawn in a 120 × 180 box, for an <svg> to place -->
<script setup lang="ts">
import {useId} from 'vue'

/** Heights of the rivets down the cylinder's seam, in the drawing's units */
const SEAM_RIVETS = Array.from({
  length: 11,
}, (_, i) => 68 + i * 8)

/** Where the knurls cross the cap's rim, in the drawing's units */
const CAP_KNURLS = Array.from({
  length: 13,
}, (_, i) => 44 + i * 2.4)

/** The hose from the cap's side down to the nozzle */
const HOSE_PATH = 'M 80 54 C 98 58, 100 82, 93 104'

/** The carrying handle on the cylinder's back */
const GRIP_PATH = 'M 35 68 C 22 68, 22 96, 35 96'

const drawingId = useId() // keeps this drawing's gradient ids apart from every other drawing's
</script>

<template>
  <g class="extinguisher-drawing">
    <defs>
      <linearGradient :id="`${drawingId}-copper`" x1="34" y1="0" x2="82" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color: var(--color-copper-dark)" />
        <stop offset="0.14" style="stop-color: var(--color-copper)" />
        <stop offset="0.27" style="stop-color: var(--color-copper-light)" />
        <stop offset="0.42" style="stop-color: var(--color-copper)" />
        <stop offset="0.82" style="stop-color: var(--color-copper-dark)" />
        <stop offset="1" style="stop-color: var(--color-ink)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-brass`" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" style="stop-color: var(--color-brass-dark)" />
        <stop offset="0.3" style="stop-color: var(--color-dial)" />
        <stop offset="0.55" style="stop-color: var(--color-brass)" />
        <stop offset="1" style="stop-color: var(--color-brass-dark)" />
      </linearGradient>
      <radialGradient :id="`${drawingId}-plate`" cx="0.38" cy="0.32" r="0.75">
        <stop offset="0" style="stop-color: var(--color-dial)" />
        <stop offset="0.45" style="stop-color: var(--color-brass)" />
        <stop offset="1" style="stop-color: var(--color-brass-dark)" />
      </radialGradient>
    </defs>

    <!-- The hose and the carrying handle, behind the cylinder -->
    <path :d="HOSE_PATH" class="extinguisher-hose-edge" />
    <path :d="HOSE_PATH" class="extinguisher-hose" />
    <path :d="HOSE_PATH" class="extinguisher-hose-shine" transform="translate(-0.8 -0.8)" />
    <path :d="GRIP_PATH" class="extinguisher-grip-edge" />
    <path :d="GRIP_PATH" class="extinguisher-grip" />

    <!-- The copper cylinder, its brass foot and bands, and the riveted seam -->
    <path
      d="M 34 54 Q 34 46, 42 45 L 74 45 Q 82 46, 82 54 V 162 Q 82 168, 76 168 H 40 Q 34 168, 34 162 Z"
      :fill="`url(#${drawingId}-copper)`"
      class="extinguisher-outline"
    />
    <rect
      x="33"
      y="160"
      width="50"
      height="9"
      rx="2"
      :fill="`url(#${drawingId}-brass)`"
      class="extinguisher-outline-brass"
    />
    <rect
      x="33"
      y="56"
      width="50"
      height="5"
      rx="1.5"
      :fill="`url(#${drawingId}-brass)`"
      class="extinguisher-outline-brass"
    />
    <rect
      x="33"
      y="146"
      width="50"
      height="5"
      rx="1.5"
      :fill="`url(#${drawingId}-brass)`"
      class="extinguisher-outline-brass"
    />
    <path d="M 72 62 V 145" class="extinguisher-seam" />
    <circle
      v-for="height in SEAM_RIVETS"
      :key="height"
      cx="72"
      :cy="height"
      r="0.95"
      class="extinguisher-rivet"
    />
    <rect
      x="39.5"
      y="63"
      width="3.2"
      height="82"
      rx="1.6"
      class="extinguisher-shine"
    />
    <path d="M 46 64 V 144" class="extinguisher-shine-faint" />

    <!-- The oval brass name plate -->
    <ellipse
      cx="56"
      cy="104"
      rx="13.5"
      ry="19"
      :fill="`url(#${drawingId}-plate)`"
      class="extinguisher-outline-brass"
    />
    <ellipse
      cx="56"
      cy="104"
      rx="11"
      ry="16.5"
      class="extinguisher-plate-rim"
    />
    <text x="56" y="98.5" text-anchor="middle" class="extinguisher-plate-word">Soda</text>
    <text x="56" y="106" text-anchor="middle" class="extinguisher-plate-word">acid</text>
    <path d="M 49 111 H 63 M 50.5 114.5 H 61.5" class="extinguisher-plate-print" />

    <!-- The knurled cap, its dome and the plunger knob -->
    <rect
      x="41"
      y="35"
      width="34"
      height="11"
      rx="1.5"
      :fill="`url(#${drawingId}-brass)`"
      class="extinguisher-outline-brass"
    />
    <path
      v-for="knurl in CAP_KNURLS"
      :key="knurl"
      :d="`M ${knurl} 36 V 45`"
      class="extinguisher-knurl"
    />
    <path d="M 44 35.5 Q 44 25.5, 58 25.5 Q 72 25.5, 72 35.5 Z" :fill="`url(#${drawingId}-brass)`" class="extinguisher-outline-brass" />
    <rect
      x="55.5"
      y="18"
      width="5"
      height="8.5"
      rx="1"
      :fill="`url(#${drawingId}-brass)`"
      class="extinguisher-outline-brass"
    />
    <circle
      cx="58"
      cy="16.5"
      r="3.6"
      :fill="`url(#${drawingId}-plate)`"
      class="extinguisher-outline-brass"
    />
    <path d="M 49 30 Q 52 27.5, 57 27" class="extinguisher-cap-glint" />

    <!-- The hose's brass fitting and its nozzle -->
    <rect
      x="77"
      y="50"
      width="8"
      height="8"
      rx="1"
      :fill="`url(#${drawingId}-brass)`"
      class="extinguisher-outline-brass"
    />
    <path d="M 88.5 102 H 97.5 L 96 124 Q 95.5 127, 93 127 Q 90.5 127, 90 124 Z" :fill="`url(#${drawingId}-brass)`" class="extinguisher-outline-brass" />
    <path d="M 88.8 106 H 97.2 M 89 109 H 97" class="extinguisher-knurl" />
  </g>
</template>

<style scoped>
.extinguisher-outline {
  stroke: var(--color-ink);
  stroke-width: 0.7;
  stroke-linejoin: round;
}

.extinguisher-outline-brass {
  stroke: var(--color-brass-dark);
  stroke-width: 0.6;
  stroke-linejoin: round;
}

.extinguisher-seam {
  stroke: var(--color-copper-dark);
  stroke-width: 0.9;
}

.extinguisher-rivet {
  fill: var(--color-copper-light);
  stroke: var(--color-copper-dark);
  stroke-width: 0.4;
}

/* Light running down the curve of the cylinder */
.extinguisher-shine {
  fill: var(--color-engraving);
  opacity: 0.35;
}

.extinguisher-shine-faint {
  stroke: var(--color-engraving);
  stroke-width: 0.6;
  opacity: 0.25;
}

.extinguisher-plate-rim {
  fill: none;
  stroke: var(--color-brass-dark);
  stroke-width: 0.6;
}

.extinguisher-plate-word {
  fill: var(--color-brass-dark);
  font-family: var(--font-label);
  font-size: 6.4px;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.extinguisher-plate-print {
  stroke: var(--color-brass-dark);
  stroke-width: 0.8;
  opacity: 0.7;
}

.extinguisher-knurl {
  stroke: var(--color-brass-dark);
  stroke-width: 0.6;
}

.extinguisher-cap-glint {
  fill: none;
  stroke: var(--color-engraving);
  stroke-width: 0.8;
  stroke-linecap: round;
  opacity: 0.8;
}

.extinguisher-grip-edge {
  fill: none;
  stroke: var(--color-brass-dark);
  stroke-width: 4.4;
  stroke-linecap: round;
}

.extinguisher-grip {
  fill: none;
  stroke: var(--color-brass);
  stroke-width: 2.6;
  stroke-linecap: round;
}

.extinguisher-hose-edge {
  fill: none;
  stroke: var(--color-ink);
  stroke-width: 5.2;
  stroke-linecap: round;
}

.extinguisher-hose {
  fill: none;
  stroke: var(--color-bakelite);
  stroke-width: 3.6;
  stroke-linecap: round;
}

.extinguisher-hose-shine {
  fill: none;
  stroke: var(--color-rubber-light);
  stroke-width: 1;
  stroke-linecap: round;
  opacity: 0.8;
}
</style>
