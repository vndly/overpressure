<!-- The smoke over a burning room: soft billows lit from above, rolling under the ceiling and hanging lower the
     thicker the room's smoke, which follows its fire. It stays put while the room scrolls, lets every click through, and
     holds still under reduced motion; there is none on the way between rooms. -->
<script setup lang="ts">
import {computed, ref} from 'vue'
import {colorWithAlpha, prefersReducedMotion, tokenColor, useAnimationFrame} from '@/components/displays/canvas_support'
import {billowsAt, smokeDepth} from '@/components/rooms/smoke_billows'
import type {Mission} from '@/game/mission'
import {Random} from '@/game/random'

const props = defineProps<{
  mission: Mission // the mission whose smoke this is
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
const RESOLUTION = 0.5 // canvas pixels per CSS pixel: soft smoke needs no more, and fewer pixels draw faster
const BILLOW_PIXELS = 256 // the billow picture's width and height
const BLOB_COUNT = 26 // soft blobs heaped into the billow picture
const BASE_HAZE = 0.6 // opacity of the haze behind the billows, at the ceiling
const FULL_DOWN_TO = 0.55 // share of the fade's length drawn at full strength before the smoke fades out
const FADE_PAST = 1.3 // the smoke fades out by this many times its depth
let billowPicture: HTMLCanvasElement | null = null // one billow, painted once and stamped many times over
let holdsSmoke = false // whether the canvas has smoke on it to clear

/** How thick the smoke is in the room the player stands in, from 0 to 1; none on the way between rooms */
const smoke = computed(() => props.mission.here === null ? 0 : props.mission.fireWatch.smoke[props.mission.here])

/** How much of the room the smoke hides */
const opacity = computed(() => props.mission.balance.smokeThickness * smoke.value)

/**
 * Paints one billow: soft blobs heaped into a lumpy cloud, lighter on its crown and darker underneath, as lit by the
 * ceiling lamps. Returns null where canvases can't draw, such as in tests.
 */
function paintBillow(): HTMLCanvasElement | null {
  const picture = document.createElement('canvas')
  picture.width = BILLOW_PIXELS
  picture.height = BILLOW_PIXELS
  const ctx = picture.getContext('2d')
  if (ctx === null) {
    return null
  }
  const color = tokenColor('--color-smoke')
  const middle = BILLOW_PIXELS / 2
  const random = new Random(7)
  for (let i = 0; i < BLOB_COUNT; i++) {
    const angle = random.next() * Math.PI * 2
    const distance = Math.sqrt(random.next()) * BILLOW_PIXELS * 0.24
    const x = middle + Math.cos(angle) * distance
    // Flattened a little: billows are wider than they are tall
    const y = middle + Math.sin(angle) * distance * 0.8
    const radius = BILLOW_PIXELS * (0.13 + random.next() * 0.12)
    const blob = ctx.createRadialGradient(x, y, 0, x, y, radius)
    blob.addColorStop(0, colorWithAlpha(color, 0.34))
    blob.addColorStop(1, colorWithAlpha(color, 0))
    ctx.fillStyle = blob
    ctx.fillRect(0, 0, BILLOW_PIXELS, BILLOW_PIXELS)
  }
  ctx.globalCompositeOperation = 'source-atop'
  const light = ctx.createLinearGradient(0, BILLOW_PIXELS * 0.16, 0, BILLOW_PIXELS * 0.84)
  light.addColorStop(0, tokenColor('--color-smoke-lit'))
  light.addColorStop(1, tokenColor('--color-smoke-shade'))
  ctx.fillStyle = light
  ctx.fillRect(0, 0, BILLOW_PIXELS, BILLOW_PIXELS)
  return picture
}

/**
 * Draws the smoke for this frame: a haze under the ceiling with the billows drifting through it, fading out below.
 * Leaves the canvas empty while there is no smoke.
 */
function draw(): void {
  const element = canvas.value
  const ctx = element?.getContext('2d') ?? null
  if (element === null || ctx === null) {
    return
  }
  const level = smoke.value
  if (level <= 0) {
    if (holdsSmoke) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, element.width, element.height)
      holdsSmoke = false
    }
    return
  }
  billowPicture ??= paintBillow()
  if (billowPicture === null) {
    return
  }
  const width = element.clientWidth
  const height = element.clientHeight
  const pixelWidth = Math.round(width * RESOLUTION)
  const pixelHeight = Math.round(height * RESOLUTION)
  if (element.width !== pixelWidth || element.height !== pixelHeight) {
    element.width = pixelWidth
    element.height = pixelHeight
  }
  ctx.setTransform(RESOLUTION, 0, 0, RESOLUTION, 0, 0)
  ctx.clearRect(0, 0, width, height)
  const color = tokenColor('--color-smoke')
  const depth = smokeDepth(height, level, props.mission.balance.smokeReach)
  const haze = ctx.createLinearGradient(0, 0, 0, depth)
  haze.addColorStop(0, colorWithAlpha(color, BASE_HAZE))
  haze.addColorStop(1, colorWithAlpha(color, 0))
  ctx.fillStyle = haze
  ctx.fillRect(0, 0, width, depth)
  // On the mission's clock, so the smoke stops drifting while the game is paused
  const seconds = prefersReducedMotion() ? 0 : props.mission.time
  for (const billow of billowsAt(width, height, depth, level, seconds)) {
    ctx.drawImage(billowPicture, billow.x - billow.size / 2, billow.y - billow.size / 2, billow.size, billow.size)
  }
  // Fade the smoke out below its depth, keeping what is above at full strength
  ctx.globalCompositeOperation = 'destination-in'
  const fade = ctx.createLinearGradient(0, 0, 0, Math.min(height, depth * FADE_PAST))
  fade.addColorStop(0, 'rgba(0, 0, 0, 1)')
  fade.addColorStop(FULL_DOWN_TO, 'rgba(0, 0, 0, 1)')
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'source-over'
  holdsSmoke = true
}

useAnimationFrame(draw)
</script>

<template>
  <canvas v-show="opacity > 0" ref="canvas" class="room-smoke" :style="{opacity: opacity}" aria-hidden="true"></canvas>
</template>

<style scoped>
/* Over the room and under its blur and light, by page order; every click passes through to the controls */
.room-smoke {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
