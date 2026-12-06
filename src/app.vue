<!-- Each screen is a route of src/router.ts; until the player gives a name, the name screen stands in for all of them -->
<script setup lang="ts">
import NameScreen from '@/components/screens/name_screen.vue'
import {playerName} from '@/settings/player_name'
</script>

<template>
  <NameScreen v-if="playerName === null" />
  <RouterView v-else />
</template>
