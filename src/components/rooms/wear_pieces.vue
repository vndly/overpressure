<!-- A drawing's worn look, laid in pieces where the drawing places it, taking no pointer -->
<script setup lang="ts">
import type {WearImage} from '@/components/rooms/part_paint'

defineProps<{
  pieces: WearImage[] // the wear's pieces, in the drawing's own units
  transform?: string // undoes the transform of the group it is laid in, so it lines up with the drawing's units
}>()
</script>

<template>
  <g v-if="pieces.length > 0" class="part-wear" :transform="transform">
    <image
      v-for="piece in pieces"
      :key="piece.url"
      :href="piece.url"
      :x="piece.x"
      :y="piece.y"
      :width="piece.width"
      :height="piece.height"
      preserveAspectRatio="none"
    />
  </g>
</template>

<style scoped>
/* The wear lies over the drawing's controls, so it must never take their clicks */
.part-wear {
  pointer-events: none;
}
</style>
