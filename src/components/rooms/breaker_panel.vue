<!-- A room's breaker box: a lamp per system, and the wires to match to reset a tripped breaker -->
<script setup lang="ts">
import {computed} from 'vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import WirePuzzle from '@/components/controls/wire_puzzle.vue'
import StationPanel from '@/components/rooms/station_panel.vue'
import {SYSTEM_NAMES, SYSTEM_ROOMS, SYSTEMS, type RoomId} from '@/game/catalog'
import type {Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission aboard
  room: RoomId // whose breaker box this is
}>()

/** The systems wired to this box */
const systems = computed(() => SYSTEMS.filter((system) => SYSTEM_ROOMS[system] === props.room))

/** The tripped breaker being worked on: the oldest in this box */
const tripped = computed(() => props.mission.breakers.trippedIn(props.room)[0])

/**
 * Closes the tripped breaker once its wires are matched.
 */
function onSolved(): void {
  if (tripped.value !== undefined) {
    props.mission.resetBreaker(tripped.value.system)
  }
}
</script>

<template>
  <StationPanel title="Breaker box" class="breaker-panel">
    <ul class="breaker-panel-list">
      <li v-for="system in systems" :key="system">
        <IndicatorLamp
          :state="mission.breakers.isOn(system) ? 'on' : 'blink'"
          :color="mission.breakers.isOn(system) ? 'green' : 'red'"
          :label="SYSTEM_NAMES[system]"
        />
      </li>
    </ul>
    <div v-if="tripped !== undefined" class="breaker-panel-reset">
      <p class="breaker-panel-hint">{{ SYSTEM_NAMES[tripped.system] }} breaker tripped</p>
      <WirePuzzle
        :key="`${tripped.system}-${tripped.puzzleSeed}`"
        :wire-count="mission.wiresPerBreaker"
        :seed="tripped.puzzleSeed"
        @solved="onSolved"
      />
    </div>
  </StationPanel>
</template>

<style scoped>
.breaker-panel-list {
  display: grid;
  gap: 0.5rem;
  --lamp-size: 1.25rem;
}

/* Narrow screens: the lamps side by side, saving height */
@media (max-width: 64rem) {
  .breaker-panel-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
  }
}

.breaker-panel-reset {
  display: grid;
  gap: 0.5rem;
  width: 100%;
  max-width: 16rem;
}

.breaker-panel-hint {
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 0.875rem;
  line-height: 1.3;
}
</style>
