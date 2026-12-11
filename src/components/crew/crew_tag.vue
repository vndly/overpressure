<!-- A crewmate's engraved black name plate with a stripe in their colour down its left edge: in full, or their initial
     where room is short; dashed while they are on their way to where it shows -->
<script setup lang="ts">
import {computed} from 'vue'
import {crewColor} from '@/components/crew/crewmates'

const props = withDefaults(defineProps<{
  member: number // the crew member, by index, which sets the colour
  name: string // their name
  short?: boolean // true shows the initial alone
  walking?: boolean // true dashes the plate: they are on their way
}>(), {
  short: false,
  walking: false,
})

/** What the plate reads */
const text = computed(() => props.short ? [...props.name][0] ?? '' : props.name)
</script>

<template>
  <span class="crew-tag" :class="{'is-walking': walking}" :style="{'--crew-color': crewColor(member)}">{{ text }}</span>
</template>

<style scoped>
.crew-tag {
  display: inline-block;
  max-width: 100%;
  padding: 0.0625rem 0.4375rem 0.0625rem 0.3125rem;
  border: 1px solid var(--color-panel-shadow);
  border-left: 0.3125rem solid var(--crew-color);
  border-radius: 0.125rem;
  background: var(--color-plate);
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 0.8125rem;
  line-height: 1.3;
  letter-spacing: 0.03em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  user-select: none;
}

/* On the way: an outline in place of the plate, until they arrive */
.crew-tag.is-walking {
  border-style: dashed;
  border-left-style: solid;
  background: transparent;
  opacity: 0.75;
}
</style>
