<!-- The first screen: the game's name, a card holding the chosen map's chart and the button that starts its mission,
     and the settings. The chart and the map's name plate open the map selector. -->
<script setup lang="ts">
import {computed, nextTick, ref, useTemplateRef} from 'vue'
import {useRoute} from 'vue-router'
import PaperChart from '@/components/displays/paper_chart.vue'
import MapSelector from '@/components/maps/map_selector.vue'
import {vWorn} from '@/components/rooms/part_paint'
import SettingsDialog from '@/components/settings/settings_dialog.vue'
import {resolveBalance} from '@/game/balance'
import {crewSizeFromQuery} from '@/game/crew_query'
import {catalogMap, type MapId} from '@/game/map_catalog'
import {chooseMap, chosenMap} from '@/settings/chosen_map'

const route = useRoute()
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
      <div class="home-card">
        <button ref="mapButton" type="button" class="home-map" aria-haspopup="dialog" @click="selectorOpen = true">
          <PaperChart :map="map" :depth-limit="depthLimit" class="home-chart" aria-hidden="true" />
          <span v-worn="'home-mission'" class="label-plate home-mission">
            {{ map.name }}<template v-if="crewSize > 1">, balanced for a crew of {{ crewSize }}</template>
            <svg class="home-mission-arrow" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 5l5 5 5-5" /></svg>
          </span>
        </button>
        <RouterLink v-worn="'home-start'" class="home-start" :to="playTarget">Start mission</RouterLink>
      </div>
      <button ref="settingsButton" type="button" class="home-settings" @click="settingsOpen = true">Settings</button>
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

/* The chosen map's chart, its name plate and the start button, framed together in dark brass */
.home-card {
  display: grid;
  justify-items: center;
  gap: 1.375rem;
  width: min(29.5rem, 100vw - 2rem);
  margin-top: 0.25rem;
  padding: 1rem 1rem 1.5rem;
  border: 0.125rem solid var(--color-brass-dark);
  border-radius: 0.5rem;
  background: var(--color-photo-button-fill);
  box-shadow: 0 1rem 2.5rem var(--color-shadow);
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
}

.home-start:hover {
  border-color: var(--color-lamp);
}

.home-start:active {
  transform: translateY(0.125rem);
  box-shadow: 0 0.125rem 0 var(--color-brass-dark);
}

/* Set apart from the start button and quieter: no bakelite, a steel rim round a dark fill that keeps it clear of the photograph */
.home-settings {
  margin-top: 0.5rem;
  padding: 0.375rem 1rem;
  border: 0.125rem solid var(--color-panel);
  border-radius: 0.375rem;
  background: var(--color-photo-button-fill);
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 1rem;
  letter-spacing: 0.04em;
  cursor: pointer;
}

.home-settings:hover {
  border-color: var(--color-brass);
}
</style>
