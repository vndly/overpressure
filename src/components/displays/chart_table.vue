<!-- The navigator's chart: charted rock, resource zones, the depth limit, the dock and the boat's plotted track -->
<script setup lang="ts">
import {ref} from 'vue'
import {prepareCanvas, tokenColor, useAnimationFrame} from '@/components/displays/canvas_support'
import type {Mission} from '@/game/mission'
import type {Point} from '@/game/mission_map'

const props = defineProps<{
  mission: Mission // the mission whose chart this is
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
const track: Point[] = [] // where the plotter has marked the boat, oldest first
let lastMarkAt = -Infinity // mission time of the last track mark

/**
 * Draws the whole chart.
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
  const map = mission.map
  const scale = width / map.width
  const ink = tokenColor('--color-ink')

  ctx.fillStyle = tokenColor('--color-dial')
  ctx.fillRect(0, 0, width, height)

  // Depth lines every 100 m, labelled down the left edge
  ctx.strokeStyle = ink
  ctx.fillStyle = ink
  // Text keeps to its desktop size, shrinking only on narrow screens (as the rooms' layout does) so the labels don't pile up
  const narrowScreen = window.matchMedia('(max-width: 64rem)').matches
  const fontSize = narrowScreen ? Math.max(7, Math.min(11, width / 80)) : 11
  ctx.font = `${fontSize}px ${getComputedStyle(canvas.value).getPropertyValue('--font-label')}`
  ctx.lineWidth = 1
  for (let depth = 100; depth < map.height; depth += 100) {
    ctx.globalAlpha = 0.12
    ctx.beginPath()
    ctx.moveTo(0, depth * scale)
    ctx.lineTo(width, depth * scale)
    ctx.stroke()
    ctx.globalAlpha = 0.55
    ctx.fillText(`${depth} m`, 4, depth * scale - 3)
  }

  // Charted rock: shaded in one pass so the cells' overlaps don't show, then outlined where it meets anything else
  const cell = map.cellSize * scale
  ctx.globalAlpha = 0.2
  ctx.beginPath()
  for (let row = 0; row < map.rows; row++) {
    for (let column = 0; column < map.columns; column++) {
      if (map.cellKind(column, row) === 'rock') {
        ctx.rect(column * cell, row * cell, cell + 0.5, cell + 0.5)
      }
    }
  }
  ctx.fill()
  for (let row = 0; row < map.rows; row++) {
    for (let column = 0; column < map.columns; column++) {
      if (map.cellKind(column, row) !== 'rock') {
        continue
      }
      ctx.globalAlpha = 0.85
      ctx.lineWidth = 1.5
      ctx.beginPath()
      if (row > 0 && map.cellKind(column, row - 1) !== 'rock') {
        ctx.moveTo(column * cell, row * cell)
        ctx.lineTo((column + 1) * cell, row * cell)
      }
      if (map.cellKind(column + 1, row) !== 'rock' && column + 1 < map.columns) {
        ctx.moveTo((column + 1) * cell, row * cell)
        ctx.lineTo((column + 1) * cell, (row + 1) * cell)
      }
      if (map.cellKind(column - 1, row) !== 'rock' && column > 0) {
        ctx.moveTo(column * cell, row * cell)
        ctx.lineTo(column * cell, (row + 1) * cell)
      }
      if (row + 1 < map.rows && map.cellKind(column, row + 1) !== 'rock') {
        ctx.moveTo(column * cell, (row + 1) * cell)
        ctx.lineTo((column + 1) * cell, (row + 1) * cell)
      }
      ctx.stroke()
    }
  }

  // Resource zones
  ctx.setLineDash([
    4,
    3,
  ])
  ctx.lineWidth = 1
  for (const zone of map.zones) {
    ctx.globalAlpha = 0.7
    ctx.strokeRect(zone.x * scale, zone.y * scale, zone.width * scale, zone.height * scale)
    ctx.globalAlpha = 0.9
    ctx.fillText(zone.label, zone.x * scale + 3, zone.y * scale - 4)
  }

  // The depth limit
  const limit = mission.balance.depthLimit * scale
  ctx.strokeStyle = tokenColor('--color-alarm')
  ctx.fillStyle = tokenColor('--color-alarm')
  ctx.globalAlpha = 0.9
  ctx.lineWidth = 1.5
  ctx.setLineDash([
    8,
    5,
  ])
  ctx.beginPath()
  ctx.moveTo(0, limit)
  ctx.lineTo(width, limit)
  ctx.stroke()
  ctx.setLineDash([])
  const limitLabel = `Depth limit ${mission.balance.depthLimit} m`
  ctx.fillText(limitLabel, width - ctx.measureText(limitLabel).width - 6, limit - 4)

  // Start and dock
  ctx.strokeStyle = ink
  ctx.fillStyle = ink
  const start = map.start
  ctx.beginPath()
  ctx.arc(start.x * scale, start.y * scale, 6, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillText('Start', start.x * scale + 9, start.y * scale + 4)
  const dock = map.destination
  ctx.lineWidth = 2
  ctx.strokeRect(dock.x * scale, dock.y * scale, dock.width * scale, dock.height * scale)
  ctx.fillText('Dock', dock.x * scale + 3, dock.y * scale - 4)

  // The plotter: track and position bug, only while the chart table has power
  if (!mission.isPowered('chart')) {
    ctx.globalAlpha = 1
    return
  }
  if (mission.time - lastMarkAt >= 2) {
    track.push({
      x: mission.body.x,
      y: mission.body.y,
    })
    lastMarkAt = mission.time
  }
  ctx.fillStyle = ink
  ctx.globalAlpha = 0.45
  for (const mark of track) {
    ctx.fillRect(mark.x * scale - 1, mark.y * scale - 1, 2, 2)
  }
  const x = mission.body.x * scale
  const y = mission.body.y * scale
  ctx.globalAlpha = 0.35
  ctx.fillStyle = tokenColor('--color-lamp')
  ctx.beginPath()
  ctx.arc(x, y, 9, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.beginPath()
  ctx.arc(x, y, 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = ink
  ctx.lineWidth = 1
  ctx.stroke()
}

useAnimationFrame(draw)
</script>

<template>
  <canvas
    ref="canvas"
    class="chart-table"
    role="img"
    :aria-label="`Chart of ${props.mission.map.name}`"
    :style="{aspectRatio: `${props.mission.map.width} / ${props.mission.map.height}`}"
  ></canvas>
</template>

<style scoped>
.chart-table {
  display: block;
  width: 100%;
  border-radius: 0.25rem;
  box-shadow: inset 0 0 0 1px var(--color-panel-shadow);
}
</style>
