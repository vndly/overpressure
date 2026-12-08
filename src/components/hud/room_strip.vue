<!-- The rooms along the top of the screen, bow to stern: one box per room, the player's place among them, and the way there -->
<script setup lang="ts">
import {computed, useTemplateRef} from 'vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import {prefersReducedMotion} from '@/components/displays/canvas_support'
import ExtinguisherDrawing from '@/components/rooms/extinguisher_drawing.vue'
import {useDrawingWear, vWorn} from '@/components/rooms/part_paint'
import PumpDrawing from '@/components/rooms/pump_drawing.vue'
import WearPieces from '@/components/rooms/wear_pieces.vue'
import WelderDrawing from '@/components/rooms/welder_drawing.vue'
import {ROOM_NAMES, ROOM_SHORT_NAMES, ROOMS_BOW_TO_STERN, TOOL_NAMES, type RoomId, type ToolId} from '@/game/catalog'
import {CrewMember} from '@/game/crew_member'
import type {Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission aboard
  muted: boolean // whether sound is off
  pausable: boolean // whether the mission can be paused: only a solo player's can, as a crew can't stop for one of them
}>()

const emit = defineEmits<{
  pause: [] // the player wants to pause
  'toggle-mute': [] // the player wants sound off or on again
  'toggle-dev': [] // the developer wants the dev drawer open or shut; dev server only
}>()

/** A drawing of the crew figure: standing, or one of the two steps of its stride */
type FigurePose = 'stand' | 'stride' | 'pass'

const devTools = import.meta.env.DEV // whether the strip offers the dev drawer: only on the dev server
const stillFigure = prefersReducedMotion() // with less motion asked for, the figure glides without striding

/** The figure's limbs in each pose, facing the stern (right), in a 12 × 18 box */
const FIGURE_LIMBS: Record<FigurePose, string[]> = {
  stand: [
    'M 5.1 11 L 4.9 17',
    'M 6.9 11 L 7.1 17',
    'M 4.5 6.4 L 3.9 10.6',
    'M 7.5 6.4 L 8.1 10.6',
  ],
  stride: [
    'M 6.4 11 L 7.6 13.8 L 9.4 16.8',
    'M 5.6 11 L 4.6 14 L 2.6 16.4',
    'M 6.8 6.4 L 8.2 8.4 L 9.4 9.4',
    'M 5.2 6.4 L 4 8.6 L 2.8 9.8',
  ],
  pass: [
    'M 6.2 11 L 6.9 14 L 7.6 17',
    'M 5.8 11 L 5.6 13.8 L 4.4 16.8',
    'M 6.4 6.4 L 7.2 9 L 7.8 10.4',
    'M 5.6 6.4 L 5 9 L 4.4 10.4',
  ],
}

/** Rooms as the strip shows them: bow on the left, stern on the right, numbered for the keyboard */
const rooms = computed(() => ROOMS_BOW_TO_STERN.map((room, index) => ({
  room: room,
  key: index + 1,
})))

/** Rooms whose lamp is lit; only a solo crew gets these lamps */
const alerted = computed<Set<RoomId>>(() => props.mission.stripShowsEmergencies ? props.mission.roomsWithEmergencies : new Set())

/** Where the crew member stands along the strip, as a share of its width from the left */
const crewLeft = computed(() => {
  return `${((props.mission.crew.position + 0.5) / ROOMS_BOW_TO_STERN.length) * 100}%`
})

/** The figure's pose: standing in a room, or stepping in time with the mission clock while walking */
const figurePose = computed<FigurePose>(() => {
  if (!props.mission.crew.walking || stillFigure) {
    return 'stand'
  }
  return Math.floor(props.mission.time * CrewMember.STEPS_PER_SECOND) % 2 === 0 ? 'stride' : 'pass'
})

/** Whether the figure faces the bow (left): only while walking towards it */
const facingBow = computed(() => ROOMS_BOW_TO_STERN.indexOf(props.mission.crew.destination) < props.mission.crew.position)

/** The tool the player carries, or null with empty hands; a player carries one tool at a time */
const toolInHand = computed<ToolId | null>(() => props.mission.crew.tools[0] ?? null)

/** How assistive technology names the tool slot */
const hand = useTemplateRef<SVGSVGElement>('hand')
const handWear = useDrawingWear(hand, () => `hand-${toolInHand.value ?? 'hook'}`)
const handLabel = computed(() => toolInHand.value === null ? 'Nothing in hand' : `In hand: ${TOOL_NAMES[toolInHand.value]}`)
</script>

<template>
  <header v-worn="'strip'" class="room-strip">
    <nav class="room-strip-nav" aria-label="Rooms">
      <ol class="room-strip-rooms">
        <li v-for="entry in rooms" :key="entry.room">
          <button
            v-worn="`room-${entry.room}-${mission.here === entry.room ? 'here' : 'away'}`"
            type="button"
            class="room-strip-room"
            :class="{
              'is-here': mission.here === entry.room,
              'is-destination': mission.crew.walking && mission.crew.destination === entry.room,
            }"
            :aria-current="mission.here === entry.room ? 'location' : undefined"
            :aria-keyshortcuts="String(entry.key)"
            @click="mission.walkTo(entry.room)"
          >
            <span class="room-strip-key">{{ entry.key }}</span>
            <span class="room-strip-name">{{ ROOM_NAMES[entry.room] }}</span>
            <span class="room-strip-short" aria-hidden="true">{{ ROOM_SHORT_NAMES[entry.room] }}</span>
            <IndicatorLamp
              v-if="mission.stripShowsEmergencies"
              class="room-strip-lamp"
              :state="alerted.has(entry.room) ? 'blink' : 'off'"
              color="amber"
            />
          </button>
        </li>
      </ol>
      <span
        class="room-strip-crew"
        :class="[`is-${figurePose}`, {'is-facing-bow': facingBow}]"
        :style="{left: crewLeft}"
        aria-hidden="true"
      >
        <svg class="room-strip-crew-drawing" viewBox="0 0 12 18">
          <circle class="room-strip-crew-head" cx="6" cy="2.7" r="2.2" />
          <path class="room-strip-crew-body" d="M 6 5.6 L 6 10.8" />
          <path v-for="limb in FIGURE_LIMBS[figurePose]" :key="limb" class="room-strip-crew-limb" :d="limb" />
        </svg>
      </span>
    </nav>
    <div class="room-strip-tools">
      <!-- The tool in hand: its cabinet drawing in a small dark window, or the empty hook it hangs from -->
      <span class="room-strip-hand" role="img" :aria-label="handLabel">
        <svg ref="hand" class="room-strip-hand-drawing" viewBox="0 0 120 180" aria-hidden="true">
          <g v-if="toolInHand === null" class="room-strip-hand-hook">
            <rect
              x="51"
              y="22"
              width="18"
              height="24"
              rx="3"
              class="room-strip-hand-hook-plate"
            />
            <circle cx="60" cy="32" r="4" class="room-strip-hand-hook-hole" />
          </g>
          <WelderDrawing v-else-if="toolInHand === 'welder'" />
          <ExtinguisherDrawing v-else-if="toolInHand === 'extinguisher'" />
          <PumpDrawing v-else />
          <WearPieces :pieces="handWear.fixed" />
        </svg>
      </span>
      <!-- A bug: the developer's tools -->
      <button
        v-if="devTools"
        v-worn="'dev'"
        type="button"
        class="room-strip-button is-icon"
        aria-label="Dev tools"
        title="Dev tools"
        aria-keyshortcuts="`"
        @click="emit('toggle-dev')"
      >
        <svg class="room-strip-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path
            class="room-strip-icon-line"
            d="M 10 6 L 8 3.5 M 14 6 L 16 3.5 M 7.5 11 L 4 9.5 M 16.5 11 L 20 9.5 M 7 14.5 L 3.5 14.5 M 17 14.5 L 20.5 14.5 M 7.5 18 L 4.5 20.5 M 16.5 18 L 19.5 20.5"
          />
          <circle class="room-strip-icon-fill" cx="12" cy="7.5" r="2.75" />
          <ellipse class="room-strip-icon-fill" cx="12" cy="14.5" rx="5" ry="6" />
          <path class="room-strip-icon-seam" d="M 12 10 L 12 19.5" />
        </svg>
      </button>
      <!-- The speaker shows whether sound plays; the name says what a press does -->
      <button
        v-worn="'mute'"
        type="button"
        class="room-strip-button is-icon"
        :aria-label="muted ? 'Sound on' : 'Mute'"
        :title="muted ? 'Sound on' : 'Mute'"
        aria-keyshortcuts="m"
        @click="emit('toggle-mute')"
      >
        <svg class="room-strip-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path class="room-strip-icon-fill" d="M 3.5 9 L 7.5 9 L 12.5 4.5 L 12.5 19.5 L 7.5 15 L 3.5 15 Z" />
          <path v-if="muted" class="room-strip-icon-line" d="M 16 9 L 21.5 14.5 M 21.5 9 L 16 14.5" />
          <path v-else class="room-strip-icon-line" d="M 15.5 9.5 A 3.6 3.6 0 0 1 15.5 14.5 M 18 6.5 A 7.6 7.6 0 0 1 18 17.5" />
        </svg>
      </button>
      <button
        v-if="pausable"
        v-worn="'pause'"
        type="button"
        class="room-strip-button is-icon"
        aria-label="Pause"
        title="Pause"
        aria-keyshortcuts="p"
        @click="emit('pause')"
      >
        <svg class="room-strip-icon" viewBox="0 0 24 24" aria-hidden="true">
          <rect class="room-strip-icon-fill" x="6" y="5" width="4" height="14" rx="1" />
          <rect class="room-strip-icon-fill" x="14" y="5" width="4" height="14" rx="1" />
        </svg>
      </button>
    </div>
  </header>
</template>

<style scoped>
.room-strip {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  padding: 0.75rem 1.25rem;
  background: var(--color-panel-shadow);
  box-shadow: 0 0.125rem 0 var(--color-plate);
}

/* The rooms, with room under them for the crew figure's feet */
.room-strip-nav {
  position: relative;
  flex: 1;
  padding-bottom: 0.375rem;
}

.room-strip-rooms {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0.25rem;
}

/* A compartment, its bulkhead hatch the button: a black rim round a bevelled plate, so it stands off the strip */
.room-strip-room {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.5rem 0.625rem;
  border: 0.125rem solid var(--color-plate);
  border-radius: 0.375rem;
  background: var(--color-panel-shadow);
  box-shadow: inset 0 1px 0 var(--color-panel-highlight), inset 0 -2px 0 var(--color-plate);
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 0.9375rem;
  text-align: left;
  cursor: pointer;
  --lamp-size: 1rem;
}

.room-strip-room:hover {
  border-color: var(--color-panel-highlight);
}

.room-strip-room.is-here {
  border-color: var(--color-brass);
  background: var(--color-plate);
}

.room-strip-room.is-destination {
  border-color: var(--color-brass);
  border-style: dashed;
}

.room-strip-key {
  color: var(--color-brass);
  font-variant-numeric: tabular-nums;
}

.room-strip-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* The crew member: a cream signage figure walking under the rooms, mirrored to face the bow */
.room-strip-crew {
  position: absolute;
  bottom: -0.25rem;
  width: 0.625rem;
  height: 0.9375rem;
  margin-left: -0.3125rem;
  filter: drop-shadow(0 1px 0 var(--color-plate));
  pointer-events: none; /* its head overlaps the room buttons; a click there must still reach the button */
}

.room-strip-crew.is-facing-bow {
  transform: scaleX(-1);
}

.room-strip-crew-drawing {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.room-strip-crew-head {
  fill: var(--color-engraving);
}

.room-strip-crew-body,
.room-strip-crew-limb {
  fill: none;
  stroke: var(--color-engraving);
  stroke-linecap: round;
  stroke-linejoin: round;
}

.room-strip-crew-body {
  stroke-width: 3.4;
}

.room-strip-crew-limb {
  stroke-width: 2;
}

.room-strip-tools {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.room-strip-button {
  padding: 0.375rem 0.75rem;
  border: 0.125rem solid var(--color-brass);
  border-radius: 0.375rem;
  background: var(--color-bakelite);
  color: var(--color-engraving);
  font-family: var(--font-label);
  cursor: pointer;
}

/* An icon button is square, its drawing sized by the button's text */
.room-strip-button.is-icon {
  display: grid;
  place-items: center;
  padding: 0.375rem;
}

.room-strip-icon {
  display: block;
  width: 1.5em;
  height: 1.5em;
}

.room-strip-icon-fill {
  fill: var(--color-engraving);
}

.room-strip-icon-line {
  fill: none;
  stroke: var(--color-engraving);
  stroke-width: 2;
  stroke-linecap: round;
}

/* The tool slot: a black bezel round a dark recess, as tall as the buttons beside it */
.room-strip-hand {
  display: block;
  flex: none;
  width: 1.875rem;
  height: 2.5rem;
  padding: 0.125rem;
  border: 0.1875rem solid var(--color-plate);
  border-radius: 0.3125rem;
  background: linear-gradient(var(--color-plate), var(--color-panel-shadow) 30%, var(--color-plate));
  box-shadow: inset 0 0.125rem 0.25rem var(--color-shadow), 0 1px 0 var(--color-panel-highlight);
}

.room-strip-hand-drawing {
  display: block;
  width: 100%;
  height: 100%;
}

/* The brass hook a tool hangs from, left bare with empty hands */
.room-strip-hand-hook-plate {
  fill: var(--color-brass);
  stroke: var(--color-brass-dark);
  stroke-width: 1.5;
}

.room-strip-hand-hook-hole {
  fill: var(--color-brass-dark);
}

/* The line down the bug's back, cut through to the bakelite */
.room-strip-icon-seam {
  fill: none;
  stroke: var(--color-bakelite);
  stroke-width: 1.25;
  stroke-linecap: round;
}

.room-strip-short {
  display: none;
}

/* Narrow screens: the buttons on their own row above the rooms */
@media (max-width: 64rem) {
  .room-strip {
    flex-wrap: wrap;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem 0.75rem;
  }

  .room-strip-tools {
    order: 1;
    justify-content: flex-end;
    width: 100%;
  }

  .room-strip-nav {
    order: 2;
    flex-basis: 100%;
  }

  /* Short names; the full name stays for screen readers */
  .room-strip-name {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .room-strip-short {
    display: block;
    flex: 1;
  }
}

/* Phones: names stacked over their lamps, no key numbers */
@media (max-width: 40rem) {
  .room-strip-rooms {
    gap: 0.125rem;
  }

  .room-strip-room {
    flex-direction: column;
    justify-content: center;
    gap: 0.25rem;
    min-height: 2.75rem;
    padding: 0.375rem 0.125rem;
    font-size: 0.8125rem;
    text-align: center;
  }

  .room-strip-key {
    display: none;
  }

  .room-strip-button.is-icon {
    padding: 0.1875rem;
    font-size: 0.875rem;
  }

  /* As tall as the smaller buttons */
  .room-strip-hand {
    width: 1.4375rem;
    height: 1.9375rem;
    padding: 0.0625rem;
    border-width: 0.125rem;
  }

  .room-strip-short {
    flex: none;
  }

  /* A smaller figure, hanging low enough that its head stays below the rooms' lamps */
  .room-strip-crew {
    bottom: -0.375rem;
    width: 0.5rem;
    height: 0.75rem;
    margin-left: -0.25rem;
  }
}
</style>
