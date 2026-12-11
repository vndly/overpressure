<!-- A crew's lobby, over the home screen's photograph while every computer paints the rooms: the map's chart, the crew's
     code to read out, a lamp per seat (dark empty, flashing amber while that computer gets the boat ready, green once it
     is ready), a status line, and Leave; a signal sounds as a crewmate comes aboard, a seat gets ready and the crew sets
     off -->
<script setup lang="ts">
import {computed, inject, watch} from 'vue'
import {SOUND_BOARD} from '@/audio/sound_board_key'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import PaperChart from '@/components/displays/paper_chart.vue'
import {vWorn} from '@/components/rooms/part_paint'
import {resolveBalance} from '@/game/balance'
import {catalogMap, DEFAULT_MAP, isMapId} from '@/game/map_catalog'
import type {CrewMatch} from '@/net/crew_lobby'

/** What a seat's lamp shows */
type SeatState = 'empty' | 'loading' | 'ready'

/** One seat as the lobby lists it */
interface SeatRow {
  member: number // the crew member it plays, by index
  name: string // who sits there, or Empty seat
  state: SeatState // empty, getting the boat ready, or ready
}

const props = defineProps<{
  code: string // the crew's code
  match: CrewMatch | null // the crew as the database holds it; null while joining
  uid: string // this browser's user id, to mark the player's own seat
}>()

const emit = defineEmits<{
  leave: [] // the player leaves the crew
}>()

// The lamp each seat's state lights
const LAMPS: Record<SeatState, {state: 'off' | 'on' | 'blink',
  color: 'amber' | 'green',
  reading: string}> = {
  empty: {
    state: 'off',
    color: 'amber',
    reading: 'empty',
  },
  loading: {
    state: 'blink',
    color: 'amber',
    reading: 'getting the boat ready',
  },
  ready: {
    state: 'on',
    color: 'green',
    reading: 'ready',
  },
}

const sound = inject(SOUND_BOARD, null) // plays the crew's signals; none where no board is handed down

// One signal for each news of the crew, the most telling: the crew setting off, a crewmate coming aboard, a seat
// getting ready. Nothing for the crew as first found, nor for the player's own seat, taken again or not
watch(() => props.match, (match, previous) => {
  if (sound === null || match === null || previous === null || previous === undefined) {
    return
  }
  const seats = Object.entries(match.seats)
  if (previous.status === 'lobby' && match.status !== 'lobby') {
    sound.signal('start')
  } else if (seats.some(([uid]) => uid !== props.uid && previous.seats[uid] === undefined)) {
    sound.signal('aboard')
  } else if (seats.some(([
    uid,
    seat,
  ]) => seat.ready && previous.seats[uid]?.ready === false)) {
    sound.signal('ready')
  }
})

/** The crew's map's seabed */
const map = computed(() => catalogMap(props.match !== null && isMapId(props.match.map) ? props.match.map : DEFAULT_MAP))

/** The depth limit the chart prints, as the mission will hold the boat to it */
const depthLimit = computed(() => resolveBalance(props.match?.crewSize ?? 1).depthLimit)

/** Every seat of the crew, by crew member */
const seats = computed<SeatRow[]>(() => {
  const match = props.match
  if (match === null) {
    return []
  }
  const taken = Object.entries(match.seats)
  return Array.from({
    length: match.crewSize,
  }, (_, member) => {
    const seat = taken.find(([
      , candidate,
    ]) => candidate.member === member)
    if (seat === undefined) {
      return {
        member: member,
        name: 'Empty seat',
        state: 'empty',
      }
    }
    const [
      uid,
      held,
    ] = seat
    return {
      member: member,
      name: uid === props.uid ? `${held.name} (you)` : held.name,
      state: held.ready ? 'ready' : 'loading',
    }
  })
})

/** Whether the crew is setting off */
const starting = computed(() => props.match !== null && props.match.status !== 'lobby')

/** What the crew waits for, or that it sets off */
const status = computed(() => {
  const match = props.match
  if (match === null) {
    return `Joining crew ${props.code}`
  }
  if (starting.value) {
    return 'Starting'
  }
  const missing = match.crewSize - Object.keys(match.seats).length
  return missing > 0 ? `Waiting for ${missing} more` : 'All aboard, getting the boat ready'
})

/**
 * Copies the crew's code, to send to friends.
 */
function copyCode(): void {
  void navigator.clipboard.writeText(props.code).catch(() => undefined)
}
</script>

<template>
  <div class="crew-lobby photo-screen" role="dialog" aria-modal="true" :aria-label="`Crew ${code}`">
    <div class="crew-lobby-main photo-screen-main">
      <h1 class="screen-title crew-lobby-title">Under Pressure</h1>
      <div class="crew-lobby-card photo-card">
        <template v-if="match !== null">
          <PaperChart :map="map" :depth-limit="depthLimit" class="crew-lobby-chart" aria-hidden="true" />
          <p v-worn="'crew-lobby-mission'" class="label-plate crew-lobby-mission">{{ map.name }}, crew of {{ match.crewSize }}</p>
          <div class="crew-lobby-code-row">
            <p v-worn="'crew-lobby-code'" class="crew-lobby-code">
              <!-- On one line, so the space between them stays and the plate reads "Code HF7M" -->
              <span class="crew-lobby-code-name">Code</span> <span class="crew-lobby-code-value">{{ code }}</span>
            </p>
            <button v-worn type="button" class="crew-lobby-copy" @click="copyCode">Copy</button>
          </div>
          <ul class="crew-lobby-seats">
            <li v-for="seat in seats" :key="seat.member" class="crew-lobby-seat">
              <IndicatorLamp
                :state="LAMPS[seat.state].state"
                :color="LAMPS[seat.state].color"
                :label="seat.name"
                :reading="LAMPS[seat.state].reading"
                bare
              />
              <span v-worn class="label-plate crew-lobby-name" aria-hidden="true" :class="{'is-empty': seat.state === 'empty'}">{{ seat.name }}</span>
            </li>
          </ul>
        </template>
        <p class="crew-lobby-status" :class="{'is-starting': starting}" role="status">{{ status }}</p>
      </div>
      <button type="button" class="photo-button crew-lobby-leave" @click="emit('leave')">Leave</button>
    </div>
  </div>
</template>

<style scoped>
/* ============================================
   The lobby, over the whole game screen and the photograph of the control room
   ============================================ */

.crew-lobby {
  position: fixed;
  inset: 0;
  background: var(--color-background);
}

/* The lobby lies over the game screen, so it scrolls in a box of its own, the window's height */
.crew-lobby-main {
  height: 100%;
  display: grid;
  place-content: safe center;
  justify-items: center;
  gap: 1.5rem;
  padding: 1rem;
  overflow-y: auto;
}

/* Smaller than the home screen's, as the card below holds more */
.crew-lobby-title {
  font-size: clamp(1.75rem, 6.2vw, 3.5rem);
}

.crew-lobby-card {
  gap: 1.125rem;
}

.crew-lobby-chart {
  width: 100%;
}

.crew-lobby-mission {
  margin: 0;
  font-size: 1.125rem;
}

/* The code on a plate of its own, in the stencil face, large enough to read out across a room */
.crew-lobby-code-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.625rem;
}

.crew-lobby-code {
  display: inline-flex;
  align-items: center;
  gap: 0.875rem;
  margin: 0;
  padding: 0.375rem 0.875rem;
  border: 1px solid var(--color-panel-shadow);
  border-radius: 0.2rem;
  background: var(--color-plate);
  color: var(--color-engraving);
}

.crew-lobby-code-name {
  color: var(--color-panel-highlight);
  font-family: var(--font-label);
  font-size: 0.9375rem;
  letter-spacing: 0.04em;
}

.crew-lobby-code-value {
  font-family: var(--font-display);
  font-size: 2.5rem;
  line-height: 1.1;
  letter-spacing: 0.18em;
}

.crew-lobby-copy {
  min-height: 2.25rem;
  padding: 0.25rem 0.75rem;
  border: 0.125rem solid var(--color-brass);
  border-radius: 0.3rem;
  background: var(--color-bakelite);
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 0.9375rem;
  cursor: pointer;
}

.crew-lobby-copy:hover {
  border-color: var(--color-lamp);
}

/* A seat per crew member in two columns, its lamp beside its name plate */
.crew-lobby-seats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem 1.5rem;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}

.crew-lobby-seat {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  min-width: 0;
  --lamp-size: 1.25rem;
}

.crew-lobby-name {
  font-size: 1rem;
}

.crew-lobby-name.is-empty {
  opacity: 0.5;
}

.crew-lobby-status {
  margin: 0;
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 1.0625rem;
}

/* Setting off: the green of a running lamp, flashing */
.crew-lobby-status.is-starting {
  color: var(--color-ok);
  animation: crew-lobby-flash 0.8s steps(1) infinite;
}

@keyframes crew-lobby-flash {
  50% {
    opacity: 0.4;
  }
}
</style>
