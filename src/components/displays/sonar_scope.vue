<!-- The sonar scope: a round phosphor screen centred on the boat, where each ping's echoes flash and fade -->
<script setup lang="ts">
import {ref} from 'vue'
import {prepareCanvas, tokenColor, useAnimationFrame} from '@/components/displays/canvas_support'
import {useScreenWear} from '@/components/rooms/part_paint'
import type {Mission} from '@/game/mission'
import type {SonarReturn} from '@/game/sonar'

const props = defineProps<{
  mission: Mission // the mission whose sonar this is
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
const drawWear = useScreenWear(canvas, 'sonar', true) // the round glass's smudges, over the picture
const FLASH_SECONDS = 0.18 // how long an echo glows blue-white before fading through yellow-green

/**
 * Draws one echo: rock as a dot, a mine as a cross, a deposit as a ring.
 * @param ctx The drawing context, centred on the boat.
 * @param echo The echo.
 * @param x Its position on the scope.
 * @param y Its position on the scope.
 */
function drawEcho(ctx: CanvasRenderingContext2D, echo: SonarReturn, x: number, y: number): void {
  switch (echo.kind) {
    case 'rock':
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3)
      return
    case 'mine':
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x - 5, y - 5)
      ctx.lineTo(x + 5, y + 5)
      ctx.moveTo(x + 5, y - 5)
      ctx.lineTo(x - 5, y + 5)
      ctx.stroke()
      return
    case 'deposit':
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, Math.PI * 2)
      ctx.stroke()
  }
}

/**
 * Draws the scope.
 */
function draw(): void {
  if (canvas.value === null) {
    return
  }
  const surface = prepareCanvas(canvas.value)
  if (surface === null) {
    return
  }
  const {
    ctx, width, height,
  } = surface
  const mission = props.mission
  const radius = Math.min(width, height) / 2 - 2
  // A scope with no room to draw in (not laid out yet, or taken off the page) skips the frame: the browser
  // throws on a negative radius, and an error here would stop the frames for good
  if (radius <= 0) {
    return
  }
  const scale = radius / mission.balance.sonarRange
  const phosphor = tokenColor('--color-phosphor')
  const flash = tokenColor('--color-phosphor-flash')

  ctx.clearRect(0, 0, width, height)
  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.fillStyle = tokenColor('--color-scope')
  ctx.fill()
  ctx.clip()

  const powered = mission.isPowered('sonar')
  if (powered) {
    // Range rings and crosshair
    ctx.strokeStyle = phosphor
    ctx.globalAlpha = 0.16
    ctx.lineWidth = 1
    for (let ring = 1; ring <= 3; ring++) {
      ctx.beginPath()
      ctx.arc(0, 0, (radius * ring) / 4, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(-radius, 0)
    ctx.lineTo(radius, 0)
    ctx.moveTo(0, -radius)
    ctx.lineTo(0, radius)
    ctx.stroke()

    // The ping's ring sweeping out
    const ping = mission.sonar.lastPing
    if (ping !== null) {
      const travelled = (mission.time - ping.time) * mission.balance.sonarRingSpeed
      if (travelled < mission.balance.sonarRange) {
        ctx.strokeStyle = flash
        ctx.globalAlpha = 0.7
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc((ping.x - mission.body.x) * scale, (ping.y - mission.body.y) * scale, travelled * scale, 0, Math.PI * 2)
        ctx.stroke()
      }
    }

    // Echoes: a blue-white flash, then a yellow-green afterglow that fades
    for (const echo of mission.sonar.returns) {
      const age = mission.time - echo.appearsAt
      if (age < 0) {
        continue
      }
      const colour = age < FLASH_SECONDS ? flash : phosphor
      ctx.fillStyle = colour
      ctx.strokeStyle = colour
      ctx.globalAlpha = Math.max(0, 1 - age / mission.balance.sonarFadeSeconds)
      drawEcho(ctx, echo, (echo.x - mission.body.x) * scale, (echo.y - mission.body.y) * scale)
    }

    // The boat itself, bow to the right
    ctx.globalAlpha = 0.9
    ctx.strokeStyle = phosphor
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.ellipse(0, 0, 20 * scale, 6 * scale, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
  ctx.globalAlpha = 1
  drawWear(ctx, width, height)
}

useAnimationFrame(draw)
</script>

<template>
  <canvas ref="canvas" class="sonar-scope" role="img" aria-label="Sonar scope"></canvas>
</template>

<style scoped>
.sonar-scope {
  display: block;
  width: 100%;
  aspect-ratio: 1;
}
</style>
