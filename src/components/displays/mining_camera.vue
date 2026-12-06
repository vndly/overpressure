<!-- The arm camera: the floodlit seabed under the boat, the deposits near it and the arm's reach -->
<script setup lang="ts">
import {ref} from 'vue'
import {prepareCanvas, tokenColor, useAnimationFrame} from '@/components/displays/canvas_support'
import type {ResourceKind} from '@/game/catalog'
import type {Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission whose arm camera this is
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
const VIEW_WIDTH = 220 // metres of seabed the camera shows across

/** The colour token of each resource */
const ORE_COLOURS: Record<ResourceKind, string> = {
  methane: '--color-ore-methane',
  manganese: '--color-ore-manganese',
  cobalt: '--color-ore-cobalt',
  gold: '--color-ore-gold',
}

/**
 * Draws the camera view.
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
  const body = mission.body
  const scale = width / VIEW_WIDTH
  const left = body.x - width / scale / 2
  const top = body.y - height / scale / 2
  /**
   * Converts metres on the map to pixels in the view.
   * @param x Metres from the map's left edge.
   * @param y Metres below the surface.
   */
  const toView = (x: number, y: number): [number, number] => [
    (x - left) * scale,
    (y - top) * scale,
  ]

  // Murky water, lit around the boat
  ctx.fillStyle = tokenColor('--color-water')
  ctx.fillRect(0, 0, width, height)
  const light = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, width * 0.45)
  light.addColorStop(0, tokenColor('--color-floodlight'))
  light.addColorStop(1, tokenColor('--color-water'))
  ctx.fillStyle = light
  ctx.fillRect(0, 0, width, height)

  // Rock, charted or not: the camera sees whatever is close
  ctx.fillStyle = tokenColor('--color-seabed')
  const cell = map.cellSize
  const firstColumn = Math.floor(left / cell)
  const firstRow = Math.max(0, Math.floor(top / cell))
  for (let row = firstRow; row * cell < top + height / scale; row++) {
    for (let column = firstColumn; column * cell < left + width / scale; column++) {
      if (map.cellKind(column, row) !== 'water') {
        const [
          x,
          y,
        ] = toView(column * cell, row * cell)
        ctx.fillRect(x, y, cell * scale + 0.5, cell * scale + 0.5)
      }
    }
  }

  // The arm's reach
  const [
    centreX,
    centreY,
  ] = toView(body.x, body.y)
  ctx.strokeStyle = tokenColor('--color-engraving')
  ctx.globalAlpha = 0.4
  ctx.setLineDash([
    5,
    4,
  ])
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(centreX, centreY, mission.balance.armReach * scale, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.globalAlpha = 1

  // Deposits: a cluster of nodules in the resource's colour, ringed when in reach
  const inReach = new Set(mission.depositsInReach.map((deposit) => deposit.id))
  const holding = mission.holding
  for (const deposit of mission.deposits) {
    if (deposit.extracted) {
      continue
    }
    const [
      x,
      y,
    ] = toView(deposit.x, deposit.y + cell / 2 - 4)
    if (x < -20 || y < -20 || x > width + 20 || y > height + 20) {
      continue
    }
    ctx.fillStyle = tokenColor(ORE_COLOURS[deposit.resource])
    for (const [
      dx,
      dy,
      size,
    ] of [
        [
          -6,
          0,
          4,
        ],
        [
          2,
          -2,
          5,
        ],
        [
          8,
          1,
          3,
        ],
      ] as const) {
      ctx.beginPath()
      ctx.arc(x + dx * scale * 0.4, y + dy * scale * 0.4, size * scale * 0.45, 0, Math.PI * 2)
      ctx.fill()
    }
    if (inReach.has(deposit.id)) {
      ctx.strokeStyle = tokenColor('--color-lamp')
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(x, y, 16, 0, Math.PI * 2)
      ctx.stroke()
    }
    if (holding?.kind === 'extract' && holding.depositId === deposit.id) {
      // The arm reaching down, with the extraction's progress around the deposit
      ctx.strokeStyle = tokenColor('--color-brass')
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(centreX, centreY + 6 * scale)
      ctx.lineTo((centreX + x) / 2 - 10, (centreY + y) / 2)
      ctx.lineTo(x, y - 6)
      ctx.stroke()
      const share = mission.extractDepositId === deposit.id ? mission.extractSeconds / mission.extractTime(deposit.resource) : 0
      ctx.strokeStyle = tokenColor('--color-ok')
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(x, y, 20, -Math.PI / 2, -Math.PI / 2 + share * Math.PI * 2)
      ctx.stroke()
    }
  }

  // The boat, bow to the right
  ctx.fillStyle = tokenColor('--color-panel-shadow')
  ctx.strokeStyle = tokenColor('--color-panel-highlight')
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.ellipse(centreX, centreY, 20 * scale, 6 * scale, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillRect(centreX - 2 * scale, centreY - 10 * scale, 6 * scale, 5 * scale)
}

useAnimationFrame(draw)
</script>

<template>
  <canvas ref="canvas" class="mining-camera" role="img" aria-label="Arm camera"></canvas>
</template>

<style scoped>
.mining-camera {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 0.25rem;
}
</style>
