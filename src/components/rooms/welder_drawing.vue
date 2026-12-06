<!-- The welder as it hangs in the tool cabinet: a fibre hand shield with its green glass, and the electrode holder on its lead.
     An SVG group drawn in a 120 × 180 box, for an <svg> to place -->
<script setup lang="ts">
import {useId} from 'vue'

/** Where the shield's frame is riveted round the glass, in the drawing's units */
const FRAME_RIVETS = [
  {
    x: 41.5,
    y: 37.5,
  },
  {
    x: 78.5,
    y: 37.5,
  },
  {
    x: 41.5,
    y: 60.5,
  },
  {
    x: 78.5,
    y: 60.5,
  },
]

/** Where the grip ribs cross the electrode holder's handle, along its length */
const HANDLE_RIBS = [
  12,
  16,
  20,
  24,
  28,
  32,
  36,
]

/** The lead running from the shield's handle down to the holder */
const LEAD_PATH = 'M 98 150 C 106 156, 102 170, 116 182'

const drawingId = useId() // keeps this drawing's gradient ids apart from every other drawing's
</script>

<template>
  <g class="welder-drawing">
    <defs>
      <linearGradient :id="`${drawingId}-fibre`" x1="24" y1="0" x2="96" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color: var(--color-bakelite)" />
        <stop offset="0.2" style="stop-color: var(--color-shield-fibre-light)" />
        <stop offset="0.45" style="stop-color: var(--color-shield-fibre)" />
        <stop offset="1" style="stop-color: var(--color-bakelite)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-lens`" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style="stop-color: var(--color-ok)" stop-opacity="0.55" />
        <stop offset="0.35" style="stop-color: var(--color-shield-glass)" />
        <stop offset="1" style="stop-color: var(--color-ink)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-steel`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style="stop-color: var(--color-engraving)" />
        <stop offset="0.5" style="stop-color: var(--color-steel)" />
        <stop offset="1" style="stop-color: var(--color-steel-dark)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-grip`" x1="53" y1="0" x2="67" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color: var(--color-ink)" />
        <stop offset="0.35" style="stop-color: var(--color-brass-dark)" />
        <stop offset="0.6" style="stop-color: var(--color-bakelite)" />
        <stop offset="1" style="stop-color: var(--color-ink)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-holder-handle`" x1="0" y1="-7" x2="0" y2="7" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color: var(--color-brass-dark)" />
        <stop offset="0.35" style="stop-color: var(--color-bakelite)" />
        <stop offset="1" style="stop-color: var(--color-ink)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-holder-head`" x1="0" y1="-7.5" x2="0" y2="7.5" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color: var(--color-brass-dark)" />
        <stop offset="0.4" style="stop-color: var(--color-bakelite)" />
        <stop offset="1" style="stop-color: var(--color-ink)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-holder-jaw`" x1="0" y1="-5" x2="0" y2="5" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color: var(--color-copper-light)" />
        <stop offset="0.45" style="stop-color: var(--color-copper)" />
        <stop offset="1" style="stop-color: var(--color-copper-dark)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-holder-collar`" x1="0" y1="-7.6" x2="0" y2="7.6" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color: var(--color-dial)" />
        <stop offset="0.4" style="stop-color: var(--color-brass)" />
        <stop offset="1" style="stop-color: var(--color-brass-dark)" />
      </linearGradient>
      <linearGradient :id="`${drawingId}-holder-boot`" x1="0" y1="-5.5" x2="0" y2="5.5" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color: var(--color-rubber-light)" />
        <stop offset="0.4" style="stop-color: var(--color-ink)" />
        <stop offset="1" style="stop-color: var(--color-ink)" />
      </linearGradient>
    </defs>

    <!-- The shield's handle, bound with a brass ferrule -->
    <rect
      x="53.5"
      y="112"
      width="13"
      height="58"
      rx="5"
      :fill="`url(#${drawingId}-grip)`"
      class="welder-outline"
    />
    <path d="M 54 132 H 66 M 54 137 H 66 M 54 142 H 66 M 54 147 H 66 M 54 152 H 66" class="welder-handle-groove" />
    <rect
      x="52.5"
      y="113"
      width="15"
      height="7"
      rx="1.2"
      class="welder-ferrule"
    />

    <!-- The pressed-fibre shield, with its hanging eyelet -->
    <path
      d="M 26 17 Q 26 10, 33 10 L 87 10 Q 94 10, 94 17 L 96.5 111 Q 96.5 120, 88 120.5 L 32 120.5 Q 23.5 120, 23.5 111 Z"
      :fill="`url(#${drawingId}-fibre)`"
      class="welder-outline"
    />
    <path d="M 29.5 19 Q 29.5 13.5, 35 13.5 L 85 13.5 Q 90.5 13.5, 90.5 19 L 92.8 109.5 Q 92.8 116.5, 86 116.8 L 34 116.8 Q 27.2 116.5, 27.2 109.5 Z" class="welder-rim" />
    <path d="M 36 70 Q 37 92, 36 112 M 46 68 Q 47 92, 46 114 M 74 68 Q 73 92, 74 114 M 84 70 Q 83 92, 84 112" class="welder-grain" />
    <path d="M 31 22 Q 30.5 60, 29.5 104" class="welder-fibre-shine" />
    <circle cx="60" cy="19" r="3.2" class="welder-eyelet" />
    <circle cx="60" cy="19" r="1.7" class="welder-eye" />

    <!-- The dark glass in its riveted steel frame -->
    <rect
      x="38.5"
      y="34.5"
      width="43"
      height="29"
      rx="1.6"
      :fill="`url(#${drawingId}-steel)`"
      class="welder-outline-steel"
    />
    <rect
      x="43"
      y="39"
      width="34"
      height="20"
      rx="0.6"
      :fill="`url(#${drawingId}-lens)`"
      class="welder-lens"
    />
    <path d="M 46 57 L 56 41 M 51 57 L 61 41" class="welder-lens-glint" />
    <circle
      v-for="(rivet, index) in FRAME_RIVETS"
      :key="index"
      :cx="rivet.x"
      :cy="rivet.y"
      r="1.1"
      class="welder-rivet"
    />

    <!-- The lead, and the electrode holder hanging from it with a rod in its jaws -->
    <path :d="LEAD_PATH" class="welder-lead-edge" />
    <path :d="LEAD_PATH" class="welder-lead" />
    <path :d="LEAD_PATH" class="welder-lead-shine" transform="translate(-0.8 -0.8)" />
    <g transform="translate(98 150) rotate(-136)">
      <g transform="scale(1 -1)">
        <rect
          x="62.9"
          y="-4"
          width="2.2"
          height="8"
          class="welder-rod-bare"
        />
        <rect
          x="62.7"
          y="3.5"
          width="2.6"
          height="29"
          rx="0.6"
          class="welder-rod"
        />
        <line
          x1="63.3"
          y1="4"
          x2="63.3"
          y2="31.5"
          class="welder-rod-shine"
        />
        <rect
          x="62.7"
          y="31"
          width="2.6"
          height="3"
          rx="0.8"
          class="welder-rod-tip"
        />
        <path d="M -9 -4.2 L 4.5 -5.6 L 4.5 5.6 L -9 4.2 Z" :fill="`url(#${drawingId}-holder-boot)`" class="welder-holder-outline" />
        <path d="M -5 -4.6 V 4.6 M -1 -5 V 5" class="welder-holder-rib" />
        <rect
          x="4"
          y="-6.2"
          width="3.2"
          height="12.4"
          rx="0.6"
          :fill="`url(#${drawingId}-holder-collar)`"
          class="welder-holder-outline"
        />
        <rect
          x="7"
          y="-6.8"
          width="33.5"
          height="13.6"
          rx="3.4"
          :fill="`url(#${drawingId}-holder-handle)`"
          class="welder-holder-outline"
        />
        <line
          v-for="rib in HANDLE_RIBS"
          :key="`rib-${rib}`"
          :x1="rib"
          y1="-6.5"
          :x2="rib"
          y2="6.5"
          class="welder-holder-rib"
        />
        <line
          v-for="rib in HANDLE_RIBS"
          :key="`shine-${rib}`"
          :x1="rib + 0.9"
          y1="-6.2"
          :x2="rib + 0.9"
          y2="-1.5"
          class="welder-holder-rib-shine"
        />
        <path d="M 9.5 -5.2 H 38" class="welder-holder-shine" />
        <rect
          x="40"
          y="-7.6"
          width="4.4"
          height="15.2"
          rx="0.8"
          :fill="`url(#${drawingId}-holder-collar)`"
          class="welder-holder-outline"
        />
        <path
          d="M 44.2 -7.4 L 55.5 -6.2 Q 59.5 -5.4 59.5 -2.2 L 59.5 2.2 Q 59.5 5.4 55.5 6.2 L 44.2 7.4 Z"
          :fill="`url(#${drawingId}-holder-head)`"
          class="welder-holder-outline"
        />
        <path d="M 45.5 -6 L 55 -5" class="welder-holder-shine" />
        <path d="M 24 -10.6 Q 24 -12.4 26 -12.4 L 32 -12 L 57 -9.8 L 57 -7.8 L 32 -9.4 L 26 -9 Q 24 -9 24 -10.6 Z" class="welder-lever" />
        <path d="M 33 -9 L 34.5 -7 L 36 -9 L 37.5 -7 L 39 -9" class="welder-spring" />
        <circle cx="51" cy="-8.6" r="1.5" class="welder-pivot" />
        <path d="M 26 -11.6 L 31 -11.3" class="welder-lever-shine" />
        <path d="M 58.5 -5.6 L 68 -5 Q 70.5 -4.6 70.5 -2.4 L 70.5 -0.9 L 58.5 -0.9 Z" :fill="`url(#${drawingId}-holder-jaw)`" class="welder-holder-outline" />
        <path d="M 58.5 0.9 L 69.5 0.9 L 69.5 2.6 Q 69.5 4.8 67 5 L 58.5 5.4 Z" :fill="`url(#${drawingId}-holder-jaw)`" class="welder-holder-outline" />
        <path d="M 66 -0.9 V -2.6 M 68 -0.9 V -2.4 M 66 0.9 V 2.6 M 68 0.9 V 2.4" class="welder-jaw-groove" />
        <path d="M 59.5 -4.6 L 68 -4.1" class="welder-jaw-shine" />
      </g>
    </g>
  </g>
</template>

<style scoped>
/* ==== The hand shield ==== */

.welder-outline {
  stroke: var(--color-ink);
  stroke-width: 0.7;
  stroke-linejoin: round;
}

.welder-outline-steel {
  stroke: var(--color-steel-dark);
  stroke-width: 0.6;
}

.welder-rim {
  fill: none;
  stroke: var(--color-shield-fibre-light);
  stroke-width: 1;
  opacity: 0.7;
}

.welder-grain {
  fill: none;
  stroke: var(--color-brass-dark);
  stroke-width: 0.5;
  opacity: 0.35;
}

.welder-fibre-shine {
  fill: none;
  stroke: var(--color-dial);
  stroke-width: 1;
  stroke-linecap: round;
  opacity: 0.18;
}

.welder-eyelet {
  fill: var(--color-brass);
  stroke: var(--color-brass-dark);
  stroke-width: 0.5;
}

.welder-eye {
  fill: var(--color-ink);
}

.welder-lens {
  stroke: var(--color-ink);
  stroke-width: 0.6;
}

.welder-lens-glint {
  stroke: var(--color-engraving);
  stroke-width: 1.1;
  stroke-linecap: round;
  opacity: 0.25;
}

.welder-rivet {
  fill: var(--color-steel-dark);
  stroke: var(--color-engraving);
  stroke-width: 0.3;
}

.welder-handle-groove {
  stroke: var(--color-ink);
  stroke-width: 0.8;
  opacity: 0.8;
}

.welder-ferrule {
  fill: var(--color-brass);
  stroke: var(--color-brass-dark);
  stroke-width: 0.6;
}

/* ==== The lead ==== */

.welder-lead-edge {
  fill: none;
  stroke: var(--color-ink);
  stroke-width: 7;
  stroke-linecap: round;
}

.welder-lead {
  fill: none;
  stroke: var(--color-bakelite);
  stroke-width: 5;
  stroke-linecap: round;
}

.welder-lead-shine {
  fill: none;
  stroke: var(--color-rubber-light);
  stroke-width: 1.1;
  stroke-linecap: round;
  opacity: 0.75;
}

/* ==== The electrode holder ==== */

.welder-holder-outline {
  stroke: var(--color-ink);
  stroke-width: 0.6;
  stroke-linejoin: round;
}

.welder-holder-rib {
  stroke: var(--color-ink);
  stroke-width: 1.1;
}

.welder-holder-rib-shine {
  stroke: var(--color-engraving);
  stroke-width: 0.5;
  opacity: 0.25;
}

.welder-holder-shine {
  fill: none;
  stroke: var(--color-engraving);
  stroke-width: 0.8;
  stroke-linecap: round;
  opacity: 0.35;
}

.welder-lever {
  fill: var(--color-steel);
  stroke: var(--color-steel-dark);
  stroke-width: 0.6;
  stroke-linejoin: round;
}

.welder-lever-shine {
  stroke: var(--color-engraving);
  stroke-width: 0.7;
  stroke-linecap: round;
  opacity: 0.8;
}

.welder-spring {
  fill: none;
  stroke: var(--color-steel-dark);
  stroke-width: 0.8;
  stroke-linejoin: round;
}

.welder-pivot {
  fill: var(--color-steel-dark);
  stroke: var(--color-steel);
  stroke-width: 0.5;
}

.welder-jaw-groove {
  stroke: var(--color-copper-dark);
  stroke-width: 0.6;
}

.welder-jaw-shine {
  stroke: var(--color-copper-light);
  stroke-width: 0.6;
  stroke-linecap: round;
}

/* The welding rod: bare steel where the jaws grip it, then its flux coating */
.welder-rod-bare {
  fill: var(--color-steel);
}

.welder-rod {
  fill: var(--color-electrode);
  stroke: var(--color-brass-dark);
  stroke-width: 0.4;
}

.welder-rod-shine {
  stroke: var(--color-engraving);
  stroke-width: 0.5;
  opacity: 0.6;
}

.welder-rod-tip {
  fill: var(--color-rubber-light);
}
</style>
