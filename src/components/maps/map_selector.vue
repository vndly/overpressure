<!-- The map selector: every map's chart laid out at once over the shade, the chosen one ringed in brass. A click on a
     chart chooses its map and closes the selector; Cancel or Escape closes it as it was. -->
<script setup lang="ts">
import {onBeforeUnmount, onMounted, useTemplateRef} from 'vue'
import PaperChart from '@/components/displays/paper_chart.vue'
import {catalogMap, MAP_IDS, MAP_LAYOUTS, type MapId} from '@/game/map_catalog'

defineProps<{
  chosen: MapId // the map chosen now, ringed in brass
  depthLimit: number // metres: the depth limit the charts print
}>()

const emit = defineEmits<{
  choose: [id: MapId] // the player picked this map
  close: [] // the player left the choice as it was
}>()

const table = useTemplateRef<HTMLElement>('table')

/**
 * Closes without choosing on Escape, wherever the keyboard is: a click on the shade takes it out of the selector,
 * onto the page.
 * @param event The key press.
 */
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    emit('close')
  }
}

// The keyboard starts on the selector itself, not on a chart, so no ring shows; Tab moves on to Cancel and the charts
onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  table.value?.focus()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="dialog map-selector" role="dialog" aria-modal="true" aria-labelledby="map-selector-title">
    <div ref="table" class="map-selector-table" tabindex="-1">
      <div class="map-selector-head">
        <h2 id="map-selector-title" class="dialog-title">Choose a map</h2>
        <button type="button" class="push-button is-quiet" @click="emit('close')">Cancel</button>
      </div>
      <button
        v-for="id in MAP_IDS"
        :key="id"
        type="button"
        class="map-selector-sheet"
        :class="{'is-chosen': id === chosen}"
        :aria-pressed="id === chosen"
        :aria-label="MAP_LAYOUTS[id].name"
        @click="emit('choose', id)"
      >
        <PaperChart :map="catalogMap(id)" :depth-limit="depthLimit" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Scrolls when the charts don't fit, as on a phone held sideways */
.map-selector {
  overflow-y: auto;
}

/* The charts one above another, as wide as three fit the window's height */
.map-selector-table {
  display: grid;
  gap: 1rem;
  width: min(45rem, 100%, 100dvh - 8rem);
  min-width: min(20rem, 100%);
}

/* It takes the keyboard when it opens, but is no control: no ring */
.map-selector-table:focus-visible {
  outline: none;
}

.map-selector-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

/* Phones: the title stays on one line beside Cancel */
@media (max-width: 30rem) {
  .map-selector-head .dialog-title {
    font-size: 1.75rem;
  }
}

/* A chart to click; the chosen one ringed in brass, a dark gap between ring and paper */
.map-selector-sheet {
  display: block;
  padding: 0;
  border: 0;
  border-radius: 0.25rem;
  background: none;
  cursor: pointer;
}

.map-selector-sheet.is-chosen {
  box-shadow:
    0 0 0 0.25rem var(--color-background),
    0 0 0 0.5rem var(--color-brass);
}

.map-selector-sheet:hover:not(.is-chosen) {
  box-shadow:
    0 0 0 0.25rem var(--color-background),
    0 0 0 0.4375rem var(--color-brass-dark);
}

/* Keyboard focus rings the chart outside the brass, so the chosen one keeps its ring */
.map-selector-sheet:focus-visible {
  outline-offset: 0.75rem;
}
</style>
