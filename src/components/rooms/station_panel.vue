<!-- A console panel bolted to the bulkhead: painted steel with an engraved name plate, holding one station's controls -->
<script setup lang="ts">
defineProps<{
  title: string // engraved on the panel's name plate
  dark?: boolean // true dims the panel when its system has no power
}>()

defineSlots<{
  default(): unknown // the station's controls
  plate?(): unknown // beside the name plate, such as the panel's breaker lamp
  cover?(): unknown // laid over the controls, centred, such as a tripped breaker's wires
  foot?(): unknown // under the controls, centred
}>()
</script>

<template>
  <section class="station-panel" :class="{'is-dark': dark}" :aria-label="title">
    <div class="station-panel-head">
      <h2 class="label-plate station-panel-title">{{ title }}</h2>
      <slot name="plate" />
    </div>
    <div class="station-panel-stage">
      <div class="station-panel-body" :inert="$slots.cover !== undefined">
        <slot />
      </div>
      <div v-if="$slots.cover" class="station-panel-cover">
        <slot name="cover" />
      </div>
    </div>
    <div v-if="$slots.foot" class="station-panel-foot">
      <slot name="foot" />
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

/* The name plate, with anything that belongs to it close beside */
.station-panel-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  --lamp-size: 1.125rem;
}

.station-panel-title {
  font-size: 0.875rem;
  font-weight: 400;
}

/* The controls and their cover share one cell, so a cover bigger than the controls grows the panel */
.station-panel-stage {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr);
  min-height: 0;
}

.station-panel-body,
.station-panel-cover {
  grid-area: 1 / 1;
}

.station-panel-body {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
}

/* Positioned without a z-index: it paints over the dimmed controls before it in the page, yet stays under the pause dialog and the report */
.station-panel-cover {
  position: relative;
  place-self: center;
}

.station-panel-cover,
.station-panel-foot {
  width: 100%;
  max-width: 17rem;
}

.station-panel-foot {
  align-self: center;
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
