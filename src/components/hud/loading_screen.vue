<!-- The loading screen: covers the game while every room's wear is painted, a lamp lit for each room ready -->
<script setup lang="ts">
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import {vWorn} from '@/components/rooms/part_paint'
import {ROOM_NAMES, ROOMS_BOW_TO_STERN, type RoomId} from '@/game/catalog'

defineProps<{
  ready: readonly RoomId[] // the rooms whose wear is painted
}>()
</script>

<template>
  <div class="dialog loading-screen" role="dialog" aria-modal="true" aria-labelledby="loading-screen-title">
    <div v-worn="'loading'" class="dialog-card">
      <h2 id="loading-screen-title" class="dialog-title">Getting the boat ready</h2>
      <ul class="loading-screen-rooms">
        <li v-for="room in ROOMS_BOW_TO_STERN" :key="room">
          <IndicatorLamp :state="ready.includes(room) ? 'on' : 'off'" color="green" :label="ROOM_NAMES[room]" />
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
/* Opaque, so the rooms changing behind it while they are painted never show */
.loading-screen {
  background: var(--color-background);
}

/* The rooms bow to stern, read row by row: three a row, one under another on a phone */
.loading-screen-rooms {
  display: grid;
  grid-template-columns: repeat(3, auto);
  gap: 1rem 2rem;
  justify-content: start;
}

@media (max-width: 40rem) {
  .loading-screen-rooms {
    grid-template-columns: auto;
    gap: 0.75rem;
  }
}
</style>
