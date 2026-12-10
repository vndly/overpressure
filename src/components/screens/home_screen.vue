<!-- The first screen: the game's name, the button that starts the mission and the settings -->
<script setup lang="ts">
import {computed, nextTick, ref, useTemplateRef} from 'vue'
import {useRoute} from 'vue-router'
import {vWorn} from '@/components/rooms/part_paint'
import SettingsDialog from '@/components/settings/settings_dialog.vue'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {crewSizeFromQuery} from '@/game/crew_query'

const route = useRoute()
const settingsOpen = ref(false) // whether the settings dialog is open
const settingsButton = useTemplateRef<HTMLButtonElement>('settingsButton')

/** The crew size to start with, carried over from ?crew= */
const crewSize = computed(() => crewSizeFromQuery(route.query.crew))

/** Where the start button goes: the mission, keeping a bigger crew if one was asked for */
const playTarget = computed(() => ({
  name: 'play',
  query: crewSize.value > 1
    ? {
      crew: String(crewSize.value),
    }
    : {},
}))

/**
 * Closes the settings, handing the keyboard back to the button that opened them.
 */
async function closeSettings(): Promise<void> {
  settingsOpen.value = false
  await nextTick()
  settingsButton.value?.focus()
}
</script>

<template>
  <div class="home-screen">
    <main class="home-main" :inert="settingsOpen">
      <h1 class="screen-title">Under Pressure</h1>
      <p v-worn="'home-mission'" class="label-plate home-mission">
        {{ KESTREL_TRENCH.name }}<template v-if="crewSize > 1">, balanced for a crew of {{ crewSize }}</template>
      </p>
      <RouterLink v-worn="'home-start'" class="home-start" :to="playTarget">Start mission</RouterLink>
      <button ref="settingsButton" type="button" class="home-settings" @click="settingsOpen = true">Settings</button>
    </main>
    <SettingsDialog v-if="settingsOpen" @close="closeSettings" />
  </div>
</template>

<style scoped>
/* ============================================
   The photograph of the control room behind everything
   ============================================ */

.home-screen {
  position: relative;
  height: 100%;
}

/* The photograph, a little drained of colour, its crop kept left of centre */
.home-screen::before {
  content: '';
  position: absolute;
  inset: 0;
  background: url('@/assets/images/home_background.webp') 30% 50% / cover no-repeat;
  filter: saturate(85%);
}

/* ============================================
   Title and controls
   ============================================ */

/* Laid over the photograph by page order: an even shade, and corners falling off to dark */
.home-main {
  position: relative;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 1.5rem;
  height: 100%;
  padding: 1rem;
  background:
    radial-gradient(ellipse at 50% 50%, transparent 40%, var(--color-photo-corners) 100%),
    var(--color-photo-shade);
}

/* A shadow keeps the title clear of the pipes and lamps behind it */
.home-main .screen-title {
  text-shadow: 0 0.125rem 1rem var(--color-photo-title-shadow);
}

.home-mission {
  font-size: 1rem;
}

/* A bakelite push button set in a brass bezel */
.home-start {
  margin-top: 1rem;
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
