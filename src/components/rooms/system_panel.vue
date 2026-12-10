<!-- A console panel for one powered system: its breaker lamp set into the name plate (dark in a blackout) and, while the breaker is tripped, the wires to match to reset it -->
<script setup lang="ts">
import {computed} from 'vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import WirePuzzle from '@/components/controls/wire_puzzle.vue'
import StationPanel from '@/components/rooms/station_panel.vue'
import {vWorn} from '@/components/rooms/part_paint'
import {SYSTEM_NAMES, type SystemId} from '@/game/catalog'
import type {Mission} from '@/game/mission'

const props = withDefaults(defineProps<{
  mission: Mission // the mission aboard
  system: SystemId // the system behind this panel's breaker
  title: string // engraved on the panel's name plate
  dark?: boolean // true dims the panel when its system has no power
  handControls?: boolean // true when the panel's controls still work by hand without power: the wires then go under them, not over them
}>(), {
  dark: false,
  handControls: false,
})

/** The panel's breaker, while it is tripped */
const tripped = computed(() => props.mission.breakers.tripped.find((breaker) => breaker.system === props.system))

/** Where the wires go: over the dead controls, or under controls that still work */
const resetSlot = computed(() => props.handControls ? 'foot' : 'cover')

/**
 * Closes the tripped breaker once its wires are matched.
 */
function onSolved(): void {
  props.mission.resetBreaker(props.system)
}
</script>

<template>
  <StationPanel :title="title" :dark="dark">
    <template #plate>
      <IndicatorLamp
        :state="!mission.grid.live ? 'off' : tripped === undefined ? 'on' : 'blink'"
        :color="tripped === undefined ? 'green' : 'red'"
        :label="`${SYSTEM_NAMES[system]} breaker`"
        :reading="!mission.grid.live ? '' : tripped === undefined ? 'on' : 'tripped'"
        bare
      />
    </template>
    <template v-if="tripped !== undefined" #[resetSlot]>
      <div class="system-panel-reset">
        <span v-worn class="label-plate system-panel-plate">{{ SYSTEM_NAMES[system] }} breaker</span>
        <WirePuzzle
          :key="tripped.puzzleSeed"
          :wire-count="mission.wiresPerBreaker"
          :seed="tripped.puzzleSeed"
          @solved="onSolved"
        />
      </div>
    </template>
    <slot />
  </StationPanel>
</template>

<style scoped>
/* The breaker's access plate, unscrewed and held over the panel */
.system-panel-reset {
  display: grid;
  gap: 0.5rem;
  padding: 0.625rem 0.75rem 0.75rem;
  border: 0.125rem solid var(--color-alarm);
  border-radius: 0.375rem;
  background: var(--color-plate);
  box-shadow: 0 0.375rem 1.25rem var(--color-shadow);
}

/* The breaker's name, engraved on the access plate */
.system-panel-plate {
  justify-self: start;
}
</style>
