<!-- Damage control's tool cabinet: a red-framed compartment behind a glass door for each tool, its name engraved under it.
     Pressing a compartment takes its tool, or puts it back; a taken tool leaves its door open on an empty compartment -->
<script setup lang="ts">
import {useId} from 'vue'
import ExtinguisherDrawing from '@/components/rooms/extinguisher_drawing.vue'
import WelderDrawing from '@/components/rooms/welder_drawing.vue'
import {TOOL_NAMES, TOOLS, type ToolId} from '@/game/catalog'

/** How a compartment's door hangs, in the drawing's units */
interface Door {
  hinge: number // where its hinges are, across
  open: string // the outline of the door swung open on its hinges, as polygon points
  latch: number // where its latch is, across
}

const props = defineProps<{
  inHand: readonly ToolId[] // the tools the player carries
  handsFull: boolean // true when the player can carry no more tools
}>()

const emit = defineEmits<{
  'take': [tool: ToolId] // the player wants a tool from its compartment
  'put-back': [tool: ToolId] // the player wants to put a tool they carry back
}>()

/** The doors: the welder's hinged on the left, the extinguisher's on the right, so they open away from each other */
const DOORS: Record<ToolId, Door> = {
  welder: {
    hinge: 9,
    open: '9 9, 25 3, 25 182, 9 176',
    latch: 104,
  },
  extinguisher: {
    hinge: 111,
    open: '111 9, 95 3, 95 182, 111 176',
    latch: 16,
  },
}

const cabinetId = useId() // keeps this cabinet's gradient and clip ids apart from every other drawing's

/**
 * Whether the player carries a tool, so its compartment stands open and empty.
 * @param tool The tool.
 */
function isTaken(tool: ToolId): boolean {
  return props.inHand.includes(tool)
}

/**
 * Whether a tool can't be taken because the player's hands are full.
 * @param tool The tool.
 */
function isOutOfReach(tool: ToolId): boolean {
  return !isTaken(tool) && props.handsFull
}

/**
 * What pressing a compartment does, read out to assistive technology.
 * @param tool The compartment's tool.
 */
function pressLabel(tool: ToolId): string {
  return isTaken(tool) ? `Put back the ${tool}` : `Take the ${tool}`
}

/**
 * Takes a tool from its compartment, or puts it back if it is in hand.
 * @param tool The compartment's tool.
 */
function press(tool: ToolId): void {
  if (isTaken(tool)) {
    emit('put-back', tool)
  } else {
    emit('take', tool)
  }
}
</script>

<template>
  <div class="tool-cabinet">
    <button
      v-for="tool in TOOLS"
      :key="tool"
      type="button"
      class="tool-cabinet-slot"
      :class="{'is-taken': isTaken(tool)}"
      :aria-label="pressLabel(tool)"
      :disabled="isOutOfReach(tool)"
      @click="press(tool)"
    >
      <svg class="tool-cabinet-drawing" viewBox="0 0 120 200" aria-hidden="true">
        <defs>
          <linearGradient :id="`${cabinetId}-${tool}-frame`" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style="stop-color: var(--color-cabinet-red-light)" />
            <stop offset="0.08" style="stop-color: var(--color-cabinet-red)" />
            <stop offset="1" style="stop-color: var(--color-cabinet-red-dark)" />
          </linearGradient>
          <linearGradient :id="`${cabinetId}-${tool}-inside`" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style="stop-color: var(--color-plate)" />
            <stop offset="0.12" style="stop-color: var(--color-panel-shadow)" />
            <stop offset="1" style="stop-color: var(--color-plate)" />
          </linearGradient>
          <clipPath :id="`${cabinetId}-${tool}-glass`">
            <rect
              x="9"
              y="9"
              width="102"
              height="167"
            />
          </clipPath>
        </defs>

        <!-- The painted frame and the dark compartment inside it -->
        <rect
          x="0"
          y="0"
          width="120"
          height="200"
          rx="1"
          :fill="`url(#${cabinetId}-${tool}-frame)`"
          class="tool-cabinet-frame"
        />
        <rect
          x="7"
          y="7"
          width="106"
          height="171"
          rx="1"
          :fill="`url(#${cabinetId}-${tool}-inside)`"
          class="tool-cabinet-inside"
        />
        <path d="M 7 8 H 113" class="tool-cabinet-inside-lip" />

        <!-- What the tool hangs on: a hook for the welder's shield, a bracket for the extinguisher -->
        <g v-if="tool === 'welder'">
          <rect
            x="57"
            y="20"
            width="6"
            height="7"
            rx="1.2"
            class="tool-cabinet-brass"
          />
          <circle cx="60" cy="23.5" r="1.4" class="tool-cabinet-brass-dark" />
        </g>
        <g v-else>
          <path d="M 46 44 H 74 V 52 H 66 V 58 H 54 V 52 H 46 Z" class="tool-cabinet-brass" />
          <circle cx="49.5" cy="48" r="1.3" class="tool-cabinet-brass-dark" />
          <circle cx="70.5" cy="48" r="1.3" class="tool-cabinet-brass-dark" />
        </g>

        <g v-if="!isTaken(tool)" class="tool-cabinet-tool" transform="translate(9 12) scale(0.85)">
          <WelderDrawing v-if="tool === 'welder'" />
          <ExtinguisherDrawing v-else />
        </g>

        <!-- The glass door: swung open while the tool is out, shut with its latch and hinges otherwise -->
        <g v-if="isTaken(tool)" class="tool-cabinet-door is-open">
          <polygon :points="DOORS[tool].open" class="tool-cabinet-glass is-open" />
          <polygon :points="DOORS[tool].open" class="tool-cabinet-door-frame" />
          <path :d="`M ${DOORS[tool].hinge + (tool === 'welder' ? 6 : -6)} 30 V 140`" class="tool-cabinet-reflection-line" />
        </g>
        <g v-else class="tool-cabinet-door">
          <rect
            x="9"
            y="9"
            width="102"
            height="167"
            class="tool-cabinet-glass"
          />
          <g :clip-path="`url(#${cabinetId}-${tool}-glass)`">
            <polygon points="34 9, 52 9, 9 82, 9 51" class="tool-cabinet-reflection" />
            <polygon points="60 9, 66 9, 9 106, 9 96" class="tool-cabinet-reflection" />
          </g>
          <rect
            x="10.2"
            y="10.2"
            width="99.6"
            height="164.6"
            class="tool-cabinet-door-frame"
          />
          <rect
            :x="DOORS[tool].hinge - 1.5"
            y="26"
            width="3"
            height="10"
            rx="0.6"
            class="tool-cabinet-hinge"
          />
          <rect
            :x="DOORS[tool].hinge - 1.5"
            y="150"
            width="3"
            height="10"
            rx="0.6"
            class="tool-cabinet-hinge"
          />
          <rect
            :x="DOORS[tool].latch - 3"
            y="84"
            width="6"
            height="16"
            rx="1.2"
            class="tool-cabinet-brass"
          />
          <circle
            :cx="DOORS[tool].latch"
            cy="92"
            r="2.4"
            class="tool-cabinet-knob"
          />
        </g>

        <!-- The tool's name, engraved on a plate under its door -->
        <rect
          x="24"
          y="182.5"
          width="72"
          height="13"
          rx="0.8"
          class="tool-cabinet-plate"
        />
        <text x="60" y="192.2" text-anchor="middle" class="tool-cabinet-plate-name">{{ TOOL_NAMES[tool] }}</text>
      </svg>
    </button>
  </div>
</template>

<style scoped>
/* Two compartments side by side, the cabinet standing a little off the panel */
.tool-cabinet {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border-radius: 0.25rem;
  box-shadow: 0 0.25rem 0.625rem var(--color-shadow);
}

.tool-cabinet-slot {
  display: block;
  min-width: 0;
  padding: 0;
  border: 0;
  border-radius: 0.25rem;
  background: none;
  cursor: pointer;
  -webkit-tap-highlight-color: rgba(0, 0, 0, 0);
}

.tool-cabinet-slot:disabled {
  cursor: not-allowed;
}

/* Keyboard focus, drawn inside the frame so the two compartments' rings don't overlap */
.tool-cabinet-slot:focus-visible {
  outline: 0.1875rem solid var(--color-text);
  outline-offset: -0.375rem;
}

.tool-cabinet-drawing {
  display: block;
  width: 100%;
  height: auto;
}

.tool-cabinet-frame {
  stroke: var(--color-cabinet-red-dark);
  stroke-width: 0.8;
}

.tool-cabinet-inside {
  stroke: var(--color-ink);
  stroke-width: 1.2;
}

.tool-cabinet-inside-lip {
  stroke: var(--color-ink);
  stroke-width: 2.5;
  opacity: 0.6;
}

.tool-cabinet-brass {
  fill: var(--color-brass);
  stroke: var(--color-brass-dark);
  stroke-width: 0.6;
}

.tool-cabinet-brass-dark {
  fill: var(--color-brass-dark);
}

/* A tool the player has no hand free for goes dark behind its glass */
.tool-cabinet-slot:disabled .tool-cabinet-tool {
  filter: saturate(0.3) brightness(0.62);
}

.tool-cabinet-glass {
  fill: var(--color-cabinet-glass);
  fill-opacity: 0.07;
}

.tool-cabinet-glass.is-open {
  fill-opacity: 0.16;
}

.tool-cabinet-reflection {
  fill: var(--color-cabinet-glass);
  opacity: 0.16;
}

.tool-cabinet-slot:not(:disabled):hover .tool-cabinet-reflection {
  opacity: 0.24;
}

.tool-cabinet-reflection-line {
  stroke: var(--color-cabinet-glass);
  stroke-width: 1.4;
  opacity: 0.35;
}

.tool-cabinet-door-frame {
  fill: none;
  stroke: var(--color-cabinet-red-dark);
  stroke-width: 2.4;
  stroke-linejoin: round;
}

.tool-cabinet-hinge {
  fill: var(--color-steel-dark);
  stroke: var(--color-ink);
  stroke-width: 0.4;
}

.tool-cabinet-knob {
  fill: var(--color-dial);
  stroke: var(--color-brass-dark);
  stroke-width: 0.8;
}

.tool-cabinet-plate {
  fill: var(--color-plate);
  stroke: var(--color-panel-shadow);
  stroke-width: 0.5;
}

.tool-cabinet-plate-name {
  fill: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 8.4px;
  letter-spacing: 0.04em;
}
</style>
