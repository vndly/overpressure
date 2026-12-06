<!-- The boat in profile along the top of the screen: one compartment per room, the player's place in it, and the way there -->
<script setup lang="ts">
import {computed} from 'vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import {ROOM_NAMES, ROOM_SHORT_NAMES, ROOMS_BOW_TO_STERN, type RoomId} from '@/game/catalog'
import type {Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission aboard
  muted: boolean // whether sound is off
}>()

const emit = defineEmits<{
  pause: [] // the player wants to pause
  'toggle-mute': [] // the player wants sound off or on again
  'toggle-dev': [] // the developer wants the dev drawer open or shut; dev server only
}>()

const devTools = import.meta.env.DEV // whether the strip offers the dev drawer: only on the dev server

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

/** The mission clock, minutes and seconds */
const clock = computed(() => {
  const seconds = Math.floor(props.mission.time)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
})
</script>

<template>
  <header class="room-strip">
    <nav class="room-strip-hull" aria-label="Rooms">
      <ol class="room-strip-rooms">
        <li v-for="entry in rooms" :key="entry.room">
          <button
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
      <span class="room-strip-crew" :style="{left: crewLeft}" aria-hidden="true"></span>
    </nav>
    <div class="room-strip-tools">
      <span class="label-plate room-strip-clock" aria-label="Mission time">{{ clock }}</span>
      <button v-if="devTools" type="button" class="room-strip-button" aria-keyshortcuts="`" @click="emit('toggle-dev')">Dev</button>
      <button type="button" class="room-strip-button" aria-keyshortcuts="m" @click="emit('toggle-mute')">
        {{ muted ? 'Sound on' : 'Mute' }}
      </button>
      <button type="button" class="room-strip-button" aria-keyshortcuts="p" @click="emit('pause')">Pause</button>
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

/* The pressure hull in profile: rounded bow on the left, blunt stern on the right */
.room-strip-hull {
  position: relative;
  flex: 1;
  padding: 0.375rem 1rem 0.375rem 2.5rem;
  border-radius: 4rem 1.5rem 1.5rem 4rem;
  background: var(--color-panel);
  box-shadow: inset 0 1px 0 var(--color-panel-highlight), inset 0 -2px 0 var(--color-plate);
}

.room-strip-rooms {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0.25rem;
}

/* A compartment, its bulkhead hatch the button */
.room-strip-room {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.5rem 0.625rem;
  border: 0.125rem solid transparent;
  border-radius: 0.375rem;
  background: var(--color-panel-shadow);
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

/* The crew member: a brass marker sliding along the keel as they walk */
.room-strip-crew {
  position: absolute;
  bottom: -0.375rem;
  width: 0.75rem;
  height: 0.75rem;
  margin-left: -0.375rem;
  border-radius: 50%;
  background: var(--color-lamp);
  box-shadow: 0 0 0.5rem var(--color-lamp);
}

.room-strip-tools {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.room-strip-clock {
  min-width: 3.5rem;
  font-size: 1rem;
  font-variant-numeric: tabular-nums;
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

.room-strip-short {
  display: none;
}

/* Narrow screens: the clock and buttons on their own row above the boat */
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

  .room-strip-hull {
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
  .room-strip-hull {
    padding: 0.25rem 0.375rem 0.375rem 1.25rem;
  }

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

  .room-strip-button,
  .room-strip-clock {
    padding: 0.1875rem 0.625rem;
    font-size: 0.875rem;
  }

  .room-strip-short {
    flex: none;
  }
}
</style>
