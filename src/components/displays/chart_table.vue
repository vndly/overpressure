<!-- The navigator's chart on a 1980s vector screen: glowing green contours of the charted rock, the resource zones,
     the depth limit with the water below it hatched, the dock, and the boat's plotted track and cursor -->
<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {colorWithAlpha, prefersReducedMotion, prepareCanvas, tokenColor, useAnimationFrame} from '@/components/displays/canvas_support'
import type {Mission} from '@/game/mission'
import type {MissionMap, Point} from '@/game/mission_map'

const props = defineProps<{
  mission: Mission // the mission whose chart this is
}>()

/** What every part of the screen is drawn with */
interface Screen {
  ctx: CanvasRenderingContext2D // drawing context, in CSS pixels
  width: number // CSS pixels across
  height: number // CSS pixels down
  scale: number // CSS pixels per metre
  phosphor: string // the screen's green
  glow: number // blur of the glow round each line, in CSS pixels
}

const canvas = ref<HTMLCanvasElement | null>(null)
const track: Point[] = [] // where the plotter has marked the boat, oldest first
let lastMarkAt = -Infinity // mission time of the last track mark

const DESKTOP_LETTERING = 16 // pixel size of the lettering on desktop screens
const SMALLEST_LETTERING = 9 // the smallest it shrinks to on narrow screens
const BLINKS_PER_SECOND = 1.5 // how often the boat's cursor goes dim and bright again

/**
 * Draws the dotted graticule: a line every 100 m of depth and every 250 m across.
 * @param screen The screen.
 * @param map The seabed.
 */
function drawGraticule(screen: Screen, map: MissionMap): void {
  const {
    ctx, width, height, scale, phosphor,
  } = screen
  ctx.lineWidth = 1
  ctx.setLineDash([
    1,
    4,
  ])
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.18)
  ctx.beginPath()
  for (let depth = 100; depth < map.height; depth += 100) {
    ctx.moveTo(0, depth * scale)
    ctx.lineTo(width, depth * scale)
  }
  ctx.stroke()
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.09)
  ctx.beginPath()
  for (let across = 250; across < map.width; across += 250) {
    ctx.moveTo(across * scale, 0)
    ctx.lineTo(across * scale, height)
  }
  ctx.stroke()
  ctx.setLineDash([])
}

/**
 * Hatches the water below the depth limit: the only way a one-colour screen can say danger.
 * @param screen The screen.
 * @param limit The depth limit's height on the screen, in CSS pixels.
 */
function drawDangerBand(screen: Screen, limit: number): void {
  const {
    ctx, width, height, phosphor,
  } = screen
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, limit, width, height - limit)
  ctx.clip()
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.1)
  ctx.beginPath()
  for (let offset = -height; offset < width; offset += 9) {
    ctx.moveTo(offset, height)
    ctx.lineTo(offset + height, 0)
  }
  ctx.stroke()
  ctx.restore()
}

/**
 * Draws the charted rock: a dot in every other cell, then a glowing contour wherever it meets anything else.
 * Rock missing from the chart stays off it.
 * @param screen The screen.
 * @param map The seabed.
 */
function drawRock(screen: Screen, map: MissionMap): void {
  const {
    ctx, scale, phosphor, glow,
  } = screen
  const cell = map.cellSize * scale
  ctx.fillStyle = colorWithAlpha(phosphor, 0.28)
  ctx.beginPath()
  for (let row = 0; row < map.rows; row++) {
    for (let column = row % 2; column < map.columns; column += 2) {
      if (map.cellKind(column, row) === 'rock') {
        ctx.rect((column + 0.5) * cell - 0.75, (row + 0.5) * cell - 0.75, 1.5, 1.5)
      }
    }
  }
  ctx.fill()

  // One path for every edge, so the glow is drawn once
  ctx.beginPath()
  for (let row = 0; row < map.rows; row++) {
    for (let column = 0; column < map.columns; column++) {
      if (map.cellKind(column, row) !== 'rock') {
        continue
      }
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
    }
  }
  ctx.shadowColor = phosphor
  ctx.shadowBlur = glow
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.95)
  ctx.lineWidth = 1.2
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.shadowBlur = 0
}

/**
 * Draws the depth limit, the zones, the start and the dock, and letters them with the depth lines.
 * @param screen The screen.
 * @param map The seabed.
 * @param depthLimit The depth limit in metres.
 * @param font The CSS font for the lettering.
 * @param zoneNames Whether to letter the zones too; a phone's chart is too small to letter them all.
 */
function drawMarkings(screen: Screen, map: MissionMap, depthLimit: number, font: string, zoneNames: boolean): void {
  const {
    ctx, width, scale, phosphor, glow,
  } = screen
  const limit = depthLimit * scale
  ctx.shadowColor = phosphor
  ctx.shadowBlur = glow
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.95)
  ctx.lineWidth = 1.4
  ctx.setLineDash([
    10,
    6,
  ])
  ctx.beginPath()
  ctx.moveTo(0, limit)
  ctx.lineTo(width, limit)
  ctx.stroke()
  ctx.lineWidth = 1
  ctx.setLineDash([
    6,
    4,
  ])
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.75)
  for (const zone of map.zones) {
    ctx.strokeRect(zone.x * scale, zone.y * scale, zone.width * scale, zone.height * scale)
  }
  ctx.setLineDash([])
  ctx.strokeStyle = phosphor
  const start = map.start
  ctx.strokeRect(start.x * scale - 4, start.y * scale - 4, 8, 8)
  const dock = map.destination
  ctx.lineWidth = 1.6
  ctx.strokeRect(dock.x * scale, dock.y * scale, dock.width * scale, dock.height * scale)

  ctx.shadowBlur = glow * 0.6
  ctx.fillStyle = phosphor
  ctx.font = font
  for (let depth = 100; depth < map.height; depth += 100) {
    ctx.fillText(`${depth} m`, 4, depth * scale - 3)
  }
  if (zoneNames) {
    for (const zone of map.zones) {
      ctx.fillText(zone.label, zone.x * scale + 3, zone.y * scale - 4)
    }
  }
  const limitLabel = `Depth limit ${depthLimit} m`
  ctx.fillText(limitLabel, width - ctx.measureText(limitLabel).width - 6, limit - 4)
  ctx.fillText('Start', start.x * scale + 9, start.y * scale + 4)
  ctx.fillText('Dock', dock.x * scale + 3, dock.y * scale - 4)
  ctx.shadowBlur = 0
}

/**
 * Draws the plotted track, fading with age like phosphor persistence, and the boat's cursor, which blinks bright
 * and dim (never out, so the boat is always findable) or holds bright when the player asked for less motion.
 * @param screen The screen.
 * @param boat Where the boat is, in metres.
 */
function drawPlotter(screen: Screen, boat: Point): void {
  const {
    ctx, scale, phosphor, glow,
  } = screen
  track.forEach((mark, index) => {
    ctx.fillStyle = colorWithAlpha(phosphor, 0.12 + 0.6 * ((index + 1) / track.length))
    ctx.fillRect(mark.x * scale - 1, mark.y * scale - 1, 2, 2)
  })

  const flash = tokenColor('--color-phosphor-flash')
  const bright = prefersReducedMotion() || Math.floor((performance.now() / 1000) * BLINKS_PER_SECOND * 2) % 2 === 0
  const x = boat.x * scale
  const y = boat.y * scale
  ctx.shadowColor = flash
  ctx.shadowBlur = bright ? glow * 1.5 : 0
  ctx.strokeStyle = colorWithAlpha(flash, bright ? 1 : 0.4)
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.rect(x - 4, y - 4, 8, 8)
  ctx.moveTo(x - 12, y)
  ctx.lineTo(x - 6, y)
  ctx.moveTo(x + 6, y)
  ctx.lineTo(x + 12, y)
  ctx.moveTo(x, y - 12)
  ctx.lineTo(x, y - 6)
  ctx.moveTo(x, y + 6)
  ctx.lineTo(x, y + 12)
  ctx.stroke()
  ctx.shadowBlur = 0
}

/**
 * Darkens the tube's corners.
 * @param screen The screen.
 */
function drawTubeCorners(screen: Screen): void {
  const {
    ctx, width, height,
  } = screen
  const shade = tokenColor('--color-shadow')
  const corners = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.3, width / 2, height / 2, Math.max(width, height) * 0.62)
  corners.addColorStop(0, colorWithAlpha(shade, 0))
  corners.addColorStop(1, colorWithAlpha(shade, 0.55))
  ctx.fillStyle = corners
  ctx.fillRect(0, 0, width, height)
}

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
  const screen: Screen = {
    ctx: ctx,
    width: width,
    height: height,
    scale: width / map.width,
    phosphor: tokenColor('--color-phosphor'),
    glow: Math.max(2, (6 * width) / 960),
  }

  ctx.fillStyle = tokenColor('--color-scope')
  ctx.fillRect(0, 0, width, height)

  // Lettering keeps to its desktop size, shrinking only on narrow screens (as the rooms' layout does) so labels don't pile up
  const narrowScreen = window.matchMedia('(max-width: 64rem)').matches
  const fontSize = narrowScreen ? Math.max(SMALLEST_LETTERING, Math.min(DESKTOP_LETTERING, width / 80)) : DESKTOP_LETTERING
  const font = `${fontSize}px ${getComputedStyle(canvas.value).getPropertyValue('--font-screen')}`
  // On a phone the zones keep their boxes but lose their names, which would pile onto each other and the start
  const phoneScreen = window.matchMedia('(max-width: 40rem)').matches

  drawGraticule(screen, map)
  drawDangerBand(screen, mission.balance.depthLimit * screen.scale)
  drawRock(screen, map)
  drawMarkings(screen, map, mission.balance.depthLimit, font, !phoneScreen)

  // The plotter: track and cursor, only while the chart table has power
  if (mission.isPowered('chart')) {
    if (mission.time - lastMarkAt >= 2) {
      track.push({
        x: mission.body.x,
        y: mission.body.y,
      })
      lastMarkAt = mission.time
    }
    drawPlotter(screen, mission.body)
  }
  drawTubeCorners(screen)
}

// The screen font is used only on the canvas, which some browsers don't count as a reason to fetch it: ask for it outright
onMounted(() => {
  if (canvas.value !== null && 'fonts' in document) {
    document.fonts.load(`${DESKTOP_LETTERING}px ${getComputedStyle(canvas.value).getPropertyValue('--font-screen')}`).catch(() => undefined)
  }
})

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
