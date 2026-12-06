<!-- A console panel bolted to the bulkhead: painted steel with an engraved name plate, holding one station's controls -->
<script setup lang="ts">
defineProps<{
  title: string // engraved on the panel's name plate
  dark?: boolean // true dims the panel when its system has no power
}>()
</script>

<template>
  <section class="station-panel" :class="{'is-dark': dark}" :aria-label="title">
    <h2 class="label-plate station-panel-title">{{ title }}</h2>
    <div class="station-panel-body">
      <slot />
    </div>
    <p v-if="dark" class="station-panel-dark">No power</p>
  </section>
</template>

<style scoped>
/* Painted steel with a bevel and a rivet in each corner */
.station-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
  padding: 0.75rem 1rem 1rem;
  border-radius: 0.5rem;
  background:
    radial-gradient(circle at 0.5rem 0.5rem, var(--color-panel-shadow) 0.1875rem, transparent 0.25rem),
    radial-gradient(circle at calc(100% - 0.5rem) 0.5rem, var(--color-panel-shadow) 0.1875rem, transparent 0.25rem),
    radial-gradient(circle at 0.5rem calc(100% - 0.5rem), var(--color-panel-shadow) 0.1875rem, transparent 0.25rem),
    radial-gradient(circle at calc(100% - 0.5rem) calc(100% - 0.5rem), var(--color-panel-shadow) 0.1875rem, transparent 0.25rem),
    var(--color-panel);
  box-shadow:
    inset 0 1px 0 var(--color-panel-highlight),
    inset 0 -2px 0 var(--color-panel-shadow),
    0 0.25rem 0.75rem var(--color-shadow);
}

.station-panel-title {
  align-self: flex-start;
  font-size: 0.875rem;
  font-weight: 400;
}

.station-panel-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.75rem;
  min-height: 0;
}

/* Without power the gauges and lamps go dead */
.station-panel.is-dark .station-panel-body {
  opacity: 0.45;
  filter: saturate(0.4);
}

/* Phones: less steel around the controls */
@media (max-width: 30rem) {
  .station-panel {
    gap: 0.5rem;
    padding: 0.625rem 0.75rem 0.75rem;
  }

  .station-panel-body {
    gap: 0.5rem;
  }
}

.station-panel-dark {
  position: absolute;
  top: 0.75rem;
  right: 1rem;
  color: var(--color-alarm);
  font-family: var(--font-label);
  font-size: 0.875rem;
}
</style>
