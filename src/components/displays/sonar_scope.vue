<!-- The sonar scope: a round phosphor screen centred on the boat, the control room's only view outside. Each ping's ring
     sweeps out and lights the seabed it passes, rock missing from the chart included, drawn as the chart draws rock;
     the picture fades until the next ping. Mines echo as crosses and deposits as rings named for their resource, and a
     dashed circle shows the arm's reach. Rings mark distance only, never depth. -->
<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {colorWithAlpha, prepareCanvas, tokenColor, useAnimationFrame} from '@/components/displays/canvas_support'
import {COASTLINE_LEVEL, contourLines, type ContourLine} from '@/components/displays/chart_contours'
import {useScreenWear} from '@/components/rooms/part_paint'
import {RESOURCE_NAMES} from '@/game/catalog'
import type {Mission} from '@/game/mission'
import type {Point} from '@/game/mission_map'
import type {SonarReturn} from '@/game/sonar'
import {SubmarineBody} from '@/game/submarine_body'

const props = defineProps<{
  mission: Mission // the mission whose sonar this is
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
const drawWear = useScreenWear(canvas, 'sonar', true) // the round glass's smudges, over the picture
const FLASH_SECONDS = 0.18 // how long an echo glows blue-white before fading through yellow-green
const DEPOSIT_RING = 6 // a deposit's ring's radius, in CSS pixels
const ROCK_FILL = 0.13 // opacity of the glow that fills the rock
const SMALLEST_LETTERING = 12 // pixel size of the deposits' names on the smallest scope
const LARGEST_LETTERING = 20 // and on the largest

// The contour lines inside the rock: cells from open water and how bright each is
const INNER_CONTOURS = [
  [
    1.5,
    0.34,
  ],
  [
    2.5,
    0.2,
  ],
] as const

/** What every part of the scope is drawn with */
interface Scope {
  ctx: CanvasRenderingContext2D // drawing context, centred on the boat
  scale: number // CSS pixels per metre
  phosphor: string // the screen's green
  flash: string // an echo's first glow
}

/**
 * Adds lines in metres to the current path, placed round the boat.
 * @param scope The scope.
 * @param lines The lines.
 * @param closeAll Whether to close every line, as a fill needs.
 */
function traceLines(scope: Scope, lines: ContourLine[], closeAll: boolean): void {
  const {
    ctx, scale,
  } = scope
  const boat = props.mission.body
  for (const line of lines) {
    line.points.forEach((point, index) => {
      const x = (point.x - boat.x) * scale
      const y = (point.y - boat.y) * scale
      if (index === 0) {
        ctx.moveTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }
    })
    if (closeAll || line.closed) {
      ctx.closePath()
    }
  }
}

/**
 * Draws the seabed the ping's ring has passed: the rock's glow, its fainter inner lines, then its glowing edge.
 * @param scope The scope.
 * @param glow The edge's glow, in CSS pixels.
 */
function drawSeabed(scope: Scope, glow: number): void {
  const {
    ctx, phosphor,
  } = scope
  const map = props.mission.map
  const coastline = contourLines(map, COASTLINE_LEVEL, 'heard')
  ctx.beginPath()
  traceLines(scope, coastline, true)
  ctx.fillStyle = colorWithAlpha(phosphor, ROCK_FILL)
  ctx.fill('evenodd')
  ctx.lineJoin = 'round'
  ctx.lineWidth = 1
  for (const [
    level,
    brightness,
  ] of INNER_CONTOURS) {
    ctx.strokeStyle = colorWithAlpha(phosphor, brightness)
    ctx.beginPath()
    traceLines(scope, contourLines(map, level, 'heard'), false)
    ctx.stroke()
  }
  ctx.shadowColor = phosphor
  ctx.shadowBlur = glow
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.95)
  ctx.lineWidth = 1.6
  ctx.beginPath()
  traceLines(scope, coastline, true)
  ctx.stroke()
  ctx.shadowBlur = 0
}

/**
 * Draws one echo: a mine as a cross, a deposit as a ring with its resource's name.
 * @param scope The scope.
 * @param echo The echo.
 * @param x Its position on the scope.
 * @param y Its position on the scope.
 */
function drawEcho(scope: Scope, echo: SonarReturn, x: number, y: number): void {
  const {
    ctx,
  } = scope
  ctx.lineWidth = 2
  ctx.beginPath()
  if (echo.kind === 'mine') {
    ctx.moveTo(x - 6, y - 6)
    ctx.lineTo(x + 6, y + 6)
    ctx.moveTo(x + 6, y - 6)
    ctx.lineTo(x - 6, y + 6)
    ctx.stroke()
    return
  }
  ctx.arc(x, y, DEPOSIT_RING, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillText(RESOURCE_NAMES[echo.resource], x + 9, y - 7)
}

/**
 * Where an echo is drawn on the scope, in CSS pixels from the boat. A deposit lies in the water cell over the rock it
 * stands on, at the cell's centre, so its ring is let down to rest on the seabed's line, which runs along the cell's foot.
 * @param scope The scope.
 * @param echo The echo.
 */
function echoPlace(scope: Scope, echo: SonarReturn): Point {
  const mission = props.mission
  const x = (echo.x - mission.body.x) * scope.scale
  const y = (echo.y - mission.body.y) * scope.scale
  const half = mission.map.cellSize / 2
  if (echo.kind === 'deposit' && mission.map.isSolid(echo.x, echo.y + half + 1)) {
    return {
      x: x,
      y: (echo.y + half - mission.body.y) * scope.scale - DEPOSIT_RING,
    }
  }
  return {
    x: x,
    y: y,
  }
}

const BOAT_DRAWING_HALF_LENGTH = 11 // units from the drawing's centre to its bow

/**
 * Draws the boat at the centre, bow to the right.
 * @param ctx The drawing context, centred on the boat.
 * @param size The drawing's scale, in CSS pixels per unit.
 */
function drawBoat(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.save()
  ctx.scale(size, size)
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
  ctx.restore()
  ctx.stroke()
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
  const balance = mission.balance
  const radius = Math.min(width, height) / 2 - 2
  // A scope with no room to draw in (not laid out yet, or taken off the page) skips the frame: the browser
  // throws on a negative radius, and an error here would stop the frames for good
  if (radius <= 0) {
    return
  }
  const scope: Scope = {
    ctx: ctx,
    scale: radius / balance.sonarRange,
    phosphor: tokenColor('--color-phosphor'),
    flash: tokenColor('--color-phosphor-flash'),
  }
  const {
    scale, phosphor, flash,
  } = scope

  ctx.clearRect(0, 0, width, height)
  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.fillStyle = tokenColor('--color-scope')
  ctx.fill()
  ctx.clip()

  if (mission.isPowered('sonar')) {
    // Range rings and crosshair: distances only, no depth
    ctx.strokeStyle = phosphor
    ctx.globalAlpha = 0.14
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

    // The seabed the ring has passed, fading with the ping's age, and the ring still sweeping out
    const ping = mission.sonar.lastPing
    if (ping !== null) {
      const age = mission.time - ping.time
      const reach = Math.min(balance.sonarRange, Math.max(0, age * balance.sonarRingSpeed))
      const fade = Math.max(0, 1 - age / balance.sonarFadeSeconds)
      const originX = (ping.x - mission.body.x) * scale
      const originY = (ping.y - mission.body.y) * scale
      if (reach > 0 && fade > 0) {
        ctx.save()
        ctx.beginPath()
        ctx.arc(originX, originY, reach * scale, 0, Math.PI * 2)
        ctx.clip()
        ctx.globalAlpha = fade
        drawSeabed(scope, Math.max(2, radius / 40))
        ctx.restore()
      }
      if (reach < balance.sonarRange) {
        ctx.strokeStyle = flash
        ctx.globalAlpha = 0.7
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(originX, originY, reach * scale, 0, Math.PI * 2)
        ctx.stroke()
      }
    }

    // Echoes: a blue-white flash, then a yellow-green afterglow that fades
    const lettering = Math.max(SMALLEST_LETTERING, Math.min(LARGEST_LETTERING, radius / 11))
    ctx.font = `${lettering}px ${getComputedStyle(canvas.value).getPropertyValue('--font-screen')}`
    for (const echo of mission.sonar.returns) {
      const age = mission.time - echo.appearsAt
      if (age < 0) {
        continue
      }
      const colour = age < FLASH_SECONDS ? flash : phosphor
      ctx.fillStyle = colour
      ctx.strokeStyle = colour
      ctx.globalAlpha = Math.max(0, 1 - age / balance.sonarFadeSeconds)
      const place = echoPlace(scope, echo)
      drawEcho(scope, echo, place.x, place.y)
    }

    // The arm's reach, dashed, and the boat at the centre
    ctx.globalAlpha = 0.5
    ctx.strokeStyle = phosphor
    ctx.lineWidth = 1.2
    ctx.setLineDash([
      4,
      4,
    ])
    ctx.beginPath()
    ctx.arc(0, 0, balance.armReach * scale, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = 0.95
    ctx.lineWidth = 1.5
    ctx.lineJoin = 'round'
    drawBoat(ctx, (SubmarineBody.HALF_LENGTH / BOAT_DRAWING_HALF_LENGTH) * scale) // to scale
  }
  ctx.restore()
  ctx.globalAlpha = 1
  drawWear(ctx, width, height)
}

// The screen font is used only on the canvas, which some browsers don't count as a reason to fetch it: ask for it outright
onMounted(() => {
  if (canvas.value !== null && 'fonts' in document) {
    document.fonts.load(`${LARGEST_LETTERING}px ${getComputedStyle(canvas.value).getPropertyValue('--font-screen')}`).catch(() => undefined)
  }
})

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
