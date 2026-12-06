<!-- The first screen: the game's name and the button that starts the mission -->
<script setup lang="ts">
import {computed} from 'vue'
import {useRoute} from 'vue-router'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {crewSizeFromQuery} from '@/game/crew_query'

const route = useRoute()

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
</script>

<template>
  <main class="home-screen">
    <h1 class="home-title">Overpressure</h1>
    <p class="label-plate home-mission">
      {{ KESTREL_TRENCH.name }}<template v-if="crewSize > 1">, balanced for a crew of {{ crewSize }}</template>
    </p>
    <RouterLink class="home-start" :to="playTarget">Start mission</RouterLink>
  </main>
</template>

<style scoped>
.home-screen {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 1.5rem;
  height: 100%;
  padding: 1rem;
}

/* Sized to the viewport so the name stays on one line down to a 320px phone */
.home-title {
  font-family: var(--font-display);
  font-size: clamp(2rem, 11vw, 5.5rem);
  font-weight: 400; /* the stencil face has one weight; a bold would be faked */
  line-height: 1;
  letter-spacing: -0.02em;
  text-align: center;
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
</style>
