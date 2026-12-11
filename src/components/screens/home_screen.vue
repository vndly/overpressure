<!-- The first screen: the game's name, a card holding the chosen map's chart, the crew's size and the button that starts
     its mission (or, for a crew, creates the crew), the panel that joins a friend's crew, and the settings. The chart
     and the map's name plate open the map selector. -->
<script setup lang="ts">
import {computed, inject, nextTick, onBeforeUnmount, ref, useTemplateRef} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import JoinPanel from '@/components/crew/join_panel.vue'
import PaperChart from '@/components/displays/paper_chart.vue'
import MapSelector from '@/components/maps/map_selector.vue'
import {vWorn} from '@/components/rooms/part_paint'
import SettingsDialog from '@/components/settings/settings_dialog.vue'
import {resolveBalance} from '@/game/balance'
import {crewSizeFromQuery} from '@/game/crew_query'
import {catalogMap, type MapId} from '@/game/map_catalog'
import {CREW_DATABASE} from '@/net/crew_database_key'
import {CREW_UNREACHABLE, CrewLobby} from '@/net/crew_lobby'
import {chooseMap, chosenMap} from '@/settings/chosen_map'
import {playerName} from '@/settings/player_name'

/** The crew sizes the card's keys offer: 1 plays alone, more create a crew */
const CREW_KEYS = [
  1,
  2,
  3,
  4,
] as const

const route = useRoute()
const router = useRouter()
const openCrewDatabase = inject(CREW_DATABASE, null) // connects to the crews' database, to create a crew
const crewKey = ref<number>(1) // the crew size pressed on the card
const creating = ref(false) // whether a crew is being created
const createError = ref('') // why the last crew couldn't be created
let gone = false // whether the screen has gone, so a crew created meanwhile doesn't take the player away
// Why the player is back from a crew's address, such as a join turned down, for the Join panel to show
const crewMessage = takeCrewMessage()
const settingsOpen = ref(false) // whether the settings dialog is open
const selectorOpen = ref(false) // whether the map selector is open
const settingsButton = useTemplateRef<HTMLButtonElement>('settingsButton')
const mapButton = useTemplateRef<HTMLButtonElement>('mapButton')

/** The crew size to start with, carried over from ?crew= */
const crewSize = computed(() => crewSizeFromQuery(route.query.crew))

/** The depth limit the charts print, as the mission will hold the boat to it */
const depthLimit = computed(() => resolveBalance(crewSize.value).depthLimit)

/** The chosen map's seabed */
const map = computed(() => catalogMap(chosenMap.value))

/** Where the start button goes: the chosen map's mission, keeping a bigger crew if one was asked for */
const playTarget = computed(() => ({
  name: 'play',
  query: {
    map: chosenMap.value,
    ...(crewSize.value > 1
      ? {
        crew: String(crewSize.value),
      }
      : {}),
  },
}))

/**
 * Why the player is back from a crew's address, read once from the page's history entry and taken off it, so going
 * back to the home screen or reloading it doesn't say it again; empty when they aren't back from a crew.
 */
function takeCrewMessage(): string {
  const state: unknown = window.history.state
  if (state === null || typeof state !== 'object' || !('crewMessage' in state)) {
    return ''
  }
  const {
    crewMessage: message,
    ...rest
  } = state as Record<string, unknown>
  window.history.replaceState(rest, '')
  return typeof message === 'string' ? message : ''
}

/**
 * Creates a crew of the size pressed on the chosen map, with the player as its host, and goes to its lobby.
 */
async function createCrew(): Promise<void> {
  if (creating.value) {
    return
  }
  creating.value = true
  createError.value = ''
  try {
    if (openCrewDatabase === null) {
      throw new Error('No crews\' database was provided')
    }
    const lobby = new CrewLobby(await openCrewDatabase())
    const code = await lobby.create({
      name: playerName.value ?? '',
      map: chosenMap.value,
      crewSize: crewKey.value,
    })
    // The player went elsewhere meanwhile: that stands, and the crew, its host gone, is given up
    if (gone) {
      void lobby.leave(code).catch(() => undefined)
      return
    }
    await router.push({
      name: 'crew',
      params: {
        code: code,
      },
    })
  } catch {
    createError.value = CREW_UNREACHABLE
  } finally {
    creating.value = false
  }
}

onBeforeUnmount(() => {
  gone = true
})

/**
 * Closes the settings, handing the keyboard back to the button that opened them.
 */
async function closeSettings(): Promise<void> {
  settingsOpen.value = false
  await nextTick()
  settingsButton.value?.focus()
}

/**
 * Closes the map selector, handing the keyboard back to the card's map button.
 */
async function closeSelector(): Promise<void> {
  selectorOpen.value = false
  await nextTick()
  mapButton.value?.focus()
}

/**
 * Keeps the map picked in the selector, then closes it.
 * @param id The map picked.
 */
function pickMap(id: MapId): void {
  chooseMap(id)
  void closeSelector()
}
</script>

<template>
  <div class="home-screen photo-screen">
    <main class="home-main photo-screen-main" :inert="settingsOpen || selectorOpen">
      <h1 class="screen-title">Under Pressure</h1>
      <div class="home-columns">
        <div class="home-card photo-card">
          <button ref="mapButton" type="button" class="home-map" aria-haspopup="dialog" @click="selectorOpen = true">
            <PaperChart :map="map" :depth-limit="depthLimit" class="home-chart" aria-hidden="true" />
            <span v-worn="'home-mission'" class="label-plate home-mission">
              {{ map.name }}<template v-if="crewSize > 1">, balanced for a crew of {{ crewSize }}</template>
              <svg class="home-mission-arrow" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 5l5 5 5-5" /></svg>
            </span>
          </button>
          <div class="home-crew" role="group" aria-labelledby="home-crew-plate">
            <span id="home-crew-plate" v-worn="'home-crew'" class="label-plate home-crew-plate">Crew</span>
            <button
              v-for="size in CREW_KEYS"
              :key="size"
              v-worn
              type="button"
              class="home-crew-key"
              :aria-pressed="size === crewKey"
              @click="crewKey = size"
            >
              {{ size }}
            </button>
          </div>
          <RouterLink v-if="crewKey === 1" v-worn="'home-start'" class="home-start" :to="playTarget">Start mission</RouterLink>
          <button v-else v-worn="'home-start'" type="button" class="home-start" :disabled="creating" @click="createCrew">Create crew</button>
          <p v-if="createError !== ''" class="home-create-error" role="alert">{{ createError }}</p>
        </div>
        <JoinPanel :message="crewMessage" />
      </div>
      <button ref="settingsButton" type="button" class="home-settings photo-button" @click="settingsOpen = true">Settings</button>
    </main>
    <SettingsDialog v-if="settingsOpen" @close="closeSettings" />
    <MapSelector v-if="selectorOpen" :chosen="chosenMap" :depth-limit="depthLimit" @choose="pickMap" @close="closeSelector" />
  </div>
</template>

<style scoped>
/* ============================================
   Title and controls, over the photograph of the control room
   ============================================ */

.home-main {
  display: grid;
  place-content: safe center;
  justify-items: center;
  gap: 1.5rem;
  padding: 1rem;
}

/* The chart card and the Join a crew panel: side by side on a desktop, the panel below the card on a phone */
.home-columns {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: 1.5rem;
}

@media (max-width: 64rem) {
  .home-columns {
    flex-direction: column;
    align-items: center;
  }
}

/* The chosen map's chart, its name plate and the start button, framed together in dark brass */
.home-card {
  margin-top: 0.25rem;
}

/* The chart and the name plate under it, one button that opens the map selector */
.home-map {
  display: grid;
  justify-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}

.home-chart {
  width: 100%;
}

.home-map:hover .home-chart {
  filter: brightness(1.06);
}

.home-mission {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  padding-right: 0.625rem;
  font-size: 1.125rem;
}

.home-map:hover .home-mission {
  border-color: var(--color-brass);
}

/* A brass arrow: the plate opens a list */
.home-mission-arrow {
  flex: none;
  width: 0.875rem;
  height: 0.875rem;
  fill: none;
  stroke: var(--color-brass);
  stroke-width: 2;
}

/* The crew's size: a plate and a row of bakelite keys, the one pressed sunk and lit amber */
.home-crew {
  display: flex;
  align-items: center;
  gap: 0.375rem;
}

.home-crew-plate {
  margin-right: 0.25rem;
  font-size: 0.9375rem;
}

.home-crew-key {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  border: 0.125rem solid var(--color-plate);
  border-radius: 0.3rem;
  background: var(--color-bakelite);
  box-shadow: inset 0 1px 0 var(--color-panel-highlight), 0 0.1875rem 0 var(--color-plate);
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 1.125rem;
  cursor: pointer;
}

.home-crew-key:hover {
  border-color: var(--color-brass-dark);
}

.home-crew-key[aria-pressed='true'] {
  border-color: var(--color-brass);
  box-shadow: inset 0 0.125rem 0.25rem var(--color-shadow);
  color: var(--color-lamp);
  transform: translateY(0.125rem);
}

/* Amber, like a warning lamp: the crew couldn't be created */
.home-create-error {
  margin: -0.5rem 0 0;
  color: var(--color-lamp);
  font-family: var(--font-label);
  font-size: 0.9375rem;
}

/* A bakelite push button set in a brass bezel */
.home-start {
  padding: 0.875rem 2.25rem;
  border: 0.25rem solid var(--color-brass);
  border-radius: 2rem;
  background: var(--color-bakelite);
  box-shadow: 0 0.25rem 0 var(--color-brass-dark);
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 1.25rem;
  letter-spacing: 0.04em;
  cursor: pointer;
}

.home-start:disabled {
  opacity: 0.6;
  cursor: default;
}

.home-start:hover {
  border-color: var(--color-lamp);
}

.home-start:active {
  transform: translateY(0.125rem);
  box-shadow: 0 0.125rem 0 var(--color-brass-dark);
}

/* Set apart from the start button */
.home-settings {
  margin-top: 0.5rem;
}
</style>
