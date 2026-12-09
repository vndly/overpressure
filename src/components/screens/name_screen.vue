<!-- Shown before any other screen until the player gives a name; nothing goes on without one -->
<script setup lang="ts">
import NameForm from '@/components/settings/name_form.vue'
import {savePlayerName} from '@/settings/player_name'
</script>

<template>
  <main class="name-screen">
    <h1 class="screen-title">Under Pressure</h1>
    <NameForm class="name-screen-form" label="What's your name?" submit-label="Continue" @save="savePlayerName" />
  </main>
</template>

<style scoped>
.name-screen {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 2.5rem;
  height: 100%;
  padding: 1rem;
}

.name-screen-form {
  --name-form-align: center;
  width: min(22rem, 100%);
}
</style>
