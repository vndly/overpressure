<!-- A crewmate's name plate pinned to the top right corner of the control they hold or work, whose box has the
     crew-pin-host class; nothing while no crewmate does -->
<script setup lang="ts">
import CrewTag from '@/components/crew/crew_tag.vue'
import type {Crewmate} from '@/components/crew/crewmates'

defineProps<{
  crewmate: Crewmate | null // the crewmate at the control, or null for none
}>()
</script>

<template>
  <CrewTag v-if="crewmate !== null" class="crew-pin" :member="crewmate.member" :name="crewmate.name" aria-hidden="true" />
</template>
