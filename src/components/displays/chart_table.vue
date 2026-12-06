<!-- The navigator's chart on a 1980s vector screen: the charted rock's rounded coastline over a faint glow, with fainter
     contour lines inside it, the resource zones marked by their corners, the depth limit with the water below it hatched,
     the dock, and the boat's plotted track and cursor -->
<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {colorWithAlpha, prefersReducedMotion, prepareCanvas, tokenColor, useAnimationFrame} from '@/components/displays/canvas_support'
import {COASTLINE_LEVEL, contourLines, type ContourLine} from '@/components/displays/chart_contours'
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
  phone: boolean // true on a phone screen, where marks are drawn smaller and closer
}

/** How the boat is moving, in metres per second */
interface Velocity {
  velocityX: number // positive ahead, towards the map's right edge
  velocityY: number // positive diving
}

const canvas = ref<HTMLCanvasElement | null>(null)
const track: Point[] = [] // where the plotter has marked the boat, oldest first
let lastMarkAt = -Infinity // mission time of the last track mark

const DESKTOP_LETTERING = 16 // pixel size of the lettering on desktop screens
const SMALLEST_LETTERING = 9 // the smallest it shrinks to on narrow screens
const BLINKS_PER_SECOND = 1.5 // how often the boat's cursor goes dim and bright again
const ROCK_FILL = 0.1 // opacity of the glow that fills the charted rock

// The contour lines inside the rock: cells from open water and how bright each is; a phone shows only the first
const INNER_CONTOURS = [
  [
    1.5,
    0.34,
  ],
  [
    2.5,
    0.2,
  ],
  [
    3.5,
    0.11,
  ],
] as const

/**
 * Adds contour lines to the current path, closing those that loop.
 * @param screen The screen.
 * @param lines The lines, in metres.
 */
function traceLines(screen: Screen, lines: ContourLine[]): void {
  const {
    ctx, scale,
  } = screen
  for (const line of lines) {
    line.points.forEach((point, index) => {
      if (index === 0) {
        ctx.moveTo(point.x * scale, point.y * scale)
      } else {
        ctx.lineTo(point.x * scale, point.y * scale)
      }
    })
    if (line.closed) {
      ctx.closePath()
    }
  }
}

/**
 * Lights the glow round the lines drawn next, or puts it out.
 * @param screen The screen.
 * @param blur The glow's blur in CSS pixels; 0 puts it out.
 * @param color The glow's colour; the screen's green when left out.
 */
function glowing(screen: Screen, blur: number, color?: string): void {
  screen.ctx.shadowColor = color ?? screen.phosphor
  screen.ctx.shadowBlur = blur
}

/**
 * Draws a small cross every 100 m of depth and every 250 m across.
 * @param screen The screen.
 * @param map The seabed.
 */
function drawGraticule(screen: Screen, map: MissionMap): void {
  const {
    ctx, scale, phosphor,
  } = screen
  const arm = screen.phone ? 2 : 4
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.32)
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let depth = 100; depth < map.height; depth += 100) {
    for (let across = 250; across < map.width; across += 250) {
      const x = across * scale
      const y = depth * scale
      ctx.moveTo(x - arm, y)
      ctx.lineTo(x + arm, y)
      ctx.moveTo(x, y - arm)
      ctx.lineTo(x, y + arm)
    }
  }
  ctx.stroke()
}

/**
 * Hatches the water below the depth limit, the only way a one-colour screen can say danger, then draws the limit
 * as a glowing dashed line with small teeth hanging under it.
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
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.08)
  ctx.lineWidth = 1
  ctx.beginPath()
  const hatchSpacing = screen.phone ? 5 : 9
  for (let offset = -height; offset < width; offset += hatchSpacing) {
    ctx.moveTo(offset, height)
    ctx.lineTo(offset + height, 0)
  }
  ctx.stroke()
  ctx.restore()

  glowing(screen, screen.glow)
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
  ctx.setLineDash([])
  ctx.lineWidth = 1
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.6)
  ctx.beginPath()
  const tooth = screen.phone ? 2 : 4
  for (let x = 8; x < width; x += screen.phone ? 8 : 16) {
    ctx.moveTo(x, limit)
    ctx.lineTo(x - tooth, limit + tooth)
  }
  ctx.stroke()
  glowing(screen, 0)
}

/**
 * Draws the charted rock: a faint glow inside its coastline, fainter contour lines further in, then the coastline
 * itself, bright and glowing. Rock missing from the chart stays off it.
 * @param screen The screen.
 * @param map The seabed.
 */
function drawRock(screen: Screen, map: MissionMap): void {
  const {
    ctx, phosphor,
  } = screen
  const coastline = contourLines(map, COASTLINE_LEVEL)
  ctx.beginPath()
  traceLines(screen, coastline.map((line) => ({
    points: line.points,
    closed: true,
  })))
  ctx.fillStyle = colorWithAlpha(phosphor, ROCK_FILL)
  ctx.fill('evenodd')

  ctx.lineWidth = 1
  ctx.lineJoin = 'round'
  const inner = screen.phone ? INNER_CONTOURS.slice(0, 1) : INNER_CONTOURS
  for (const [
    level,
    brightness,
  ] of inner) {
    ctx.strokeStyle = colorWithAlpha(phosphor, brightness)
    ctx.beginPath()
    traceLines(screen, contourLines(map, level))
    ctx.stroke()
  }

  glowing(screen, screen.glow)
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.95)
  ctx.lineWidth = 1.4
  ctx.beginPath()
  traceLines(screen, coastline)
  ctx.stroke()
  glowing(screen, 0)
}

/**
 * Adds a box's four corners to the current path, each a short bracket.
 * @param ctx The drawing context.
 * @param x The box's left edge, in CSS pixels.
 * @param y The box's top edge, in CSS pixels.
 * @param width The box's width, in CSS pixels.
 * @param height The box's height, in CSS pixels.
 * @param length How long each arm of a bracket is, at most a third of the box's side.
 */
function traceCorners(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, length: number): void {
  const across = Math.min(length, width / 3)
  const down = Math.min(length, height / 3)
  ctx.moveTo(x, y + down)
  ctx.lineTo(x, y)
  ctx.lineTo(x + across, y)
  ctx.moveTo(x + width - across, y)
  ctx.lineTo(x + width, y)
  ctx.lineTo(x + width, y + down)
  ctx.moveTo(x + width, y + height - down)
  ctx.lineTo(x + width, y + height)
  ctx.lineTo(x + width - across, y + height)
  ctx.moveTo(x + across, y + height)
  ctx.lineTo(x, y + height)
  ctx.lineTo(x, y + height - down)
}

/**
 * Draws the zones by their corners, the dock boxed and bracketed, the start as a ring, and letters them with the depth
 * lines and the depth limit.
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
  const bracket = screen.phone ? 5 : 12
  glowing(screen, glow)
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.85)
  ctx.lineWidth = 1.2
  ctx.beginPath()
  for (const zone of map.zones) {
    traceCorners(ctx, zone.x * scale, zone.y * scale, zone.width * scale, zone.height * scale, bracket)
  }
  ctx.stroke()

  const dock = map.destination
  const dockX = dock.x * scale
  const dockY = dock.y * scale
  ctx.strokeStyle = phosphor
  ctx.lineWidth = 1.6
  ctx.strokeRect(dockX, dockY, dock.width * scale, dock.height * scale)
  ctx.lineWidth = 1
  ctx.beginPath()
  traceCorners(ctx, dockX - 3, dockY - 3, dock.width * scale + 6, dock.height * scale + 6, bracket / 2)
  ctx.stroke()

  const startX = map.start.x * scale
  const startY = map.start.y * scale
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.arc(startX, startY, screen.phone ? 2.5 : 4.5, 0, Math.PI * 2)
  ctx.stroke()

  ctx.shadowBlur = glow * 0.6
  ctx.fillStyle = phosphor
  ctx.font = font
  for (let depth = 100; depth < map.height; depth += 100) {
    ctx.fillText(`${depth} m`, 4, depth * scale - 3)
  }
  if (zoneNames) {
    for (const zone of map.zones) {
      ctx.fillText(zone.label, zone.x * scale + 2, zone.y * scale - 5)
    }
  }
  const limit = depthLimit * scale
  const limitLabel = `Depth limit ${depthLimit} m`
  ctx.fillText(limitLabel, width - ctx.measureText(limitLabel).width - 6, limit - 5)
  ctx.fillText('Start', startX + (screen.phone ? 6 : 10), startY + 4)
  ctx.fillText('Dock', dockX + 3, dockY - 6)
  glowing(screen, 0)
}

/**
 * Points every so many pixels along the plotted track, from its first mark to its last.
 * @param screen The screen.
 * @param spacing CSS pixels between two points.
 */
function trackDots(screen: Screen, spacing: number): Point[] {
  const dots: Point[] = []
  let carried = 0 // how far into the next stretch the next dot falls
  for (let i = 1; i < track.length; i++) {
    const from = track[i - 1]
    const to = track[i]
    if (from === undefined || to === undefined) {
      continue
    }
    const fromX = from.x * screen.scale
    const fromY = from.y * screen.scale
    const toX = to.x * screen.scale
    const toY = to.y * screen.scale
    const length = Math.hypot(toX - fromX, toY - fromY)
    let along = carried
    while (along <= length) {
      const share = length === 0 ? 0 : along / length
      dots.push({
        x: fromX + (toX - fromX) * share,
        y: fromY + (toY - fromY) * share,
      })
      along += spacing
    }
    carried = along - length
  }
  return dots
}

/**
 * Draws the plotted track as a dotted line, fading with age like phosphor persistence, and the boat's cursor:
 * a small submarine facing the way it moves, with a tick ahead of it that grows with its speed. The cursor blinks
 * bright and dim (never out, so the boat is always findable) or holds bright when the player asked for less motion.
 * @param screen The screen.
 * @param boat Where the boat is, in metres.
 * @param velocity How the boat is moving.
 */
function drawPlotter(screen: Screen, boat: Point, velocity: Velocity): void {
  const {
    ctx, scale, phosphor, glow,
  } = screen
  const dots = trackDots(screen, screen.phone ? 3 : 5)
  dots.forEach((dot, index) => {
    ctx.fillStyle = colorWithAlpha(phosphor, 0.12 + 0.63 * ((index + 1) / dots.length))
    ctx.beginPath()
    ctx.arc(dot.x, dot.y, screen.phone ? 0.75 : 1.1, 0, Math.PI * 2)
    ctx.fill()
  })

  const flash = tokenColor('--color-phosphor-flash')
  const bright = prefersReducedMotion() || Math.floor((performance.now() / 1000) * BLINKS_PER_SECOND * 2) % 2 === 0
  const x = boat.x * scale
  const y = boat.y * scale
  const size = screen.phone ? 0.7 : 1.25 // the cursor's scale: its hull is 22 units long
  const facing = velocity.velocityX < -0.05 ? -1 : 1
  glowing(screen, bright ? glow * 1.5 : 0, flash)
  ctx.strokeStyle = colorWithAlpha(flash, bright ? 1 : 0.45)
  ctx.lineWidth = 1.4
  ctx.lineJoin = 'round'
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(facing * size, size)
  ctx.beginPath()
  // The hull
  ctx.moveTo(-11, 0)
  ctx.bezierCurveTo(-11, -2.6, -8, -3.4, -5, -3.4)
  ctx.lineTo(6, -3.4)
  ctx.bezierCurveTo(9.5, -3.4, 11, -1.6, 11, 0)
  ctx.bezierCurveTo(11, 1.6, 9.5, 3.4, 6, 3.4)
  ctx.lineTo(-5, 3.4)
  ctx.bezierCurveTo(-8, 3.4, -11, 2.6, -11, 0)
  ctx.closePath()
  // The sail
  ctx.moveTo(-2, -3.4)
  ctx.lineTo(-1.2, -7)
  ctx.lineTo(2.6, -7)
  ctx.lineTo(3.4, -3.4)
  // The rudder
  ctx.moveTo(-11, 0)
  ctx.lineTo(-14, -3)
  ctx.lineTo(-14, 2)
  ctx.closePath()
  ctx.stroke()
  ctx.restore()

  const speed = Math.hypot(velocity.velocityX, velocity.velocityY)
  if (speed > 0.2) {
    const tick = Math.min(4 + speed * 4, 20) * size
    const directionX = velocity.velocityX / speed
    const directionY = velocity.velocityY / speed
    const tickX = x + directionX * 14 * size
    const tickY = y + directionY * 14 * size
    ctx.beginPath()
    ctx.moveTo(tickX, tickY)
    ctx.lineTo(tickX + directionX * tick, tickY + directionY * tick)
    ctx.stroke()
  }
  glowing(screen, 0)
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
  // On a phone the zones keep their corners but lose their names, which would pile onto each other and the start,
  // and every mark is drawn smaller
  const phoneScreen = window.matchMedia('(max-width: 40rem)').matches
  const screen: Screen = {
    ctx: ctx,
    width: width,
    height: height,
    scale: width / map.width,
    phosphor: tokenColor('--color-phosphor'),
    glow: Math.max(2, (6 * width) / 960),
    phone: phoneScreen,
  }

  ctx.fillStyle = tokenColor('--color-scope')
  ctx.fillRect(0, 0, width, height)

  // Lettering keeps to its desktop size, shrinking only on narrow screens (as the rooms' layout does) so labels don't pile up
  const narrowScreen = window.matchMedia('(max-width: 64rem)').matches
  const fontSize = narrowScreen ? Math.max(SMALLEST_LETTERING, Math.min(DESKTOP_LETTERING, width / 80)) : DESKTOP_LETTERING
  const font = `${fontSize}px ${getComputedStyle(canvas.value).getPropertyValue('--font-screen')}`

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
    drawPlotter(screen, mission.body, mission.body)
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
