<!-- The arm camera: a 1960s underwater television showing the seabed under the boat, the deposits near it, the arm's reach and the arm at work -->
<script setup lang="ts">
import {ref} from 'vue'
import {armShoulder, cameraView, depositMarks, elbowPosition, forEachRockCell, isOpenWater, noise, traceBoat, type CameraView, type DepositMark} from '@/components/displays/camera_view'
import {colorWithAlpha, mixColors, prefersReducedMotion, prepareCanvas, tokenColor, useAnimationFrame} from '@/components/displays/canvas_support'
import {drawOre} from '@/components/displays/ore_sprites'
import type {ResourceKind} from '@/game/catalog'
import type {Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission whose arm camera this is
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
const startedAt = performance.now() // when the tube came on, in milliseconds, for its roll and flicker

/** How bright each resource shows on a black-and-white tube: ice shines, nodules are dark */
const ORE_TONES: Record<ResourceKind, number> = {
  methane: 0.95,
  manganese: 0.24,
  cobalt: 0.62,
  gold: 0.78,
}

/** One frame on the tube: what every part of the picture is drawn with */
interface Frame {
  ctx: CanvasRenderingContext2D // drawing context, in CSS pixels
  view: CameraView // the window on the seabed
  black: string // the tube's black
  white: string // the tube's brightest white
  font: string // the label font's family
  clock: number // seconds since the tube came on; stays at 0 for a player who asked for less motion
}

/**
 * A grey on the tube, from its black to its white.
 * @param frame The frame.
 * @param brightness From 0 (black) to 1 (white).
 */
function tone(frame: Frame, brightness: number): string {
  return mixColors(frame.black, frame.white, brightness)
}

/**
 * Dim water, brighter where the camera's lamp reaches, and the rock in view: grainy, with bright ledges facing open water.
 * @param frame The frame.
 */
function drawSeabed(frame: Frame): void {
  const {
    ctx, view,
  } = frame
  const map = props.mission.map
  const lampX = view.centreX
  const lampY = view.centreY + 18 * view.scale
  ctx.fillStyle = tone(frame, 0.1)
  ctx.fillRect(0, 0, view.width, view.height)
  const pool = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, view.width * 0.55)
  pool.addColorStop(0, tone(frame, 0.42))
  pool.addColorStop(1, colorWithAlpha(tone(frame, 0.1), 0))
  ctx.fillStyle = pool
  ctx.fillRect(0, 0, view.width, view.height)

  ctx.fillStyle = tone(frame, 0.3)
  ctx.beginPath()
  forEachRockCell(view, map, (_, __, x, y, size) => {
    ctx.rect(x, y, size + 0.5, size + 0.5)
  })
  ctx.fill()
  ctx.fillStyle = tone(frame, 0.44)
  forEachRockCell(view, map, (column, row, x, y, size) => {
    for (let i = 0; i < 7; i++) {
      const seed = column * 31 + row * 17 + i
      ctx.fillRect(x + noise(seed) * size, y + noise(seed + 9) * size, 1.5, 1.5)
    }
  })
  ctx.strokeStyle = tone(frame, 0.72)
  ctx.lineWidth = 2
  ctx.beginPath()
  forEachRockCell(view, map, (column, row, x, y, size) => {
    if (isOpenWater(map, column, row - 1)) {
      ctx.moveTo(x, y + 1)
      ctx.lineTo(x + size, y + 1)
    }
  })
  ctx.stroke()
}

/**
 * The deposits in view, in greys: what they are shows in their shapes.
 * @param frame The frame.
 * @param marks The deposits in view.
 */
function drawDeposits(frame: Frame, marks: DepositMark[]): void {
  for (const mark of marks) {
    const brightness = ORE_TONES[mark.deposit.resource]
    drawOre(frame.ctx, mark.deposit.resource, mark.x, mark.y, frame.view.scale * 0.55, {
      fill: tone(frame, brightness),
      edge: tone(frame, brightness > 0.5 ? brightness - 0.4 : brightness + 0.35),
      glint: tone(frame, 1),
      shadow: colorWithAlpha(frame.black, 0.5),
      host: tone(frame, 0.36),
    }, frame.clock, mark.deposit.id)
  }
}

/**
 * The boat's hull in the middle of the picture, dark against the water.
 * @param frame The frame.
 */
function drawBoat(frame: Frame): void {
  const ctx = frame.ctx
  traceBoat(ctx, frame.view)
  ctx.fillStyle = tone(frame, 0.05)
  ctx.fill()
  ctx.strokeStyle = tone(frame, 0.5)
  ctx.lineWidth = 1.5
  ctx.stroke()
}

/**
 * The arm reaching down from under the hull to the deposit it is working on.
 * @param frame The frame.
 * @param target The deposit being extracted.
 */
function drawArm(frame: Frame, target: DepositMark): void {
  const ctx = frame.ctx
  const unit = frame.view.scale
  const [
    shoulderX,
    shoulderY,
  ] = armShoulder(frame.view)
  const handX = target.x
  const handY = target.y - 6 * unit
  const linkLength = Math.max(Math.hypot(handX - shoulderX, handY - shoulderY) * 0.62, 8 * unit)
  const [
    elbowX,
    elbowY,
  ] = elbowPosition(shoulderX, shoulderY, handX, handY, linkLength, linkLength)
  ctx.lineCap = 'round'
  // A dark outline under a bright arm, so it reads against water and rock alike
  for (const [
    brightness,
    lineWidth,
  ] of [
      [
        0.08,
        6,
      ],
      [
        0.7,
        3,
      ],
    ] as const) {
    ctx.strokeStyle = tone(frame, brightness)
    ctx.lineWidth = lineWidth
    ctx.beginPath()
    ctx.moveTo(shoulderX, shoulderY)
    ctx.lineTo(elbowX, elbowY)
    ctx.lineTo(handX, handY)
    ctx.stroke()
  }
  ctx.lineCap = 'butt'
}

/**
 * The reticle on the glass: the arm's reach, range marks every 10 m down from the boat, and the centre cross.
 * @param frame The frame.
 */
function drawReticle(frame: Frame): void {
  const {
    ctx, view,
  } = frame
  const armReach = props.mission.balance.armReach
  const reach = armReach * view.scale
  ctx.strokeStyle = tone(frame, 0.62)
  ctx.lineWidth = 1
  ctx.setLineDash([
    3,
    6,
  ])
  ctx.beginPath()
  ctx.arc(view.centreX, view.centreY, reach, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.moveTo(view.centreX, view.centreY + 12 * view.scale)
  ctx.lineTo(view.centreX, view.centreY + reach)
  ctx.stroke()
  ctx.fillStyle = tone(frame, 0.72)
  ctx.font = `11px ${frame.font}`
  for (let metres = 10; metres <= armReach; metres += 10) {
    const y = view.centreY + metres * view.scale
    ctx.beginPath()
    ctx.moveTo(view.centreX - 5, y)
    ctx.lineTo(view.centreX + 5, y)
    ctx.stroke()
    ctx.fillText(`${metres}`, view.centreX + 8, y + 4)
  }
  ctx.beginPath()
  ctx.moveTo(view.width / 2 - 10, 12)
  ctx.lineTo(view.width / 2 + 10, 12)
  ctx.moveTo(view.width / 2, 4)
  ctx.lineTo(view.width / 2, 20)
  ctx.stroke()
}

/**
 * A name tag on every deposit in view, and target brackets round each one in reach; they blink while the arm works on it.
 * @param frame The frame.
 * @param marks The deposits in view.
 */
function drawTags(frame: Frame, marks: DepositMark[]): void {
  const {
    ctx, view,
  } = frame
  const blinkOn = Math.floor(frame.clock * 2.5) % 2 === 0
  ctx.font = `12px ${frame.font}`
  for (const mark of marks) {
    const middleY = mark.y - 2.5 * view.scale
    const halfSize = 7 * view.scale
    if (mark.inReach && (blinkOn || !mark.extracting)) {
      const bracketLength = halfSize * 0.4
      ctx.strokeStyle = tone(frame, 0.98)
      ctx.lineWidth = 2
      ctx.beginPath()
      for (const [
        sideX,
        sideY,
      ] of [
          [
            -1,
            -1,
          ],
          [
            1,
            -1,
          ],
          [
            1,
            1,
          ],
          [
            -1,
            1,
          ],
        ] as const) {
        const cornerX = mark.x + sideX * halfSize
        const cornerY = middleY + sideY * halfSize
        ctx.moveTo(cornerX, cornerY - sideY * bracketLength)
        ctx.lineTo(cornerX, cornerY)
        ctx.lineTo(cornerX - sideX * bracketLength, cornerY)
      }
      ctx.stroke()
    }
    const text = mark.inReach ? `${mark.name}, in reach` : mark.name
    const textWidth = ctx.measureText(text).width
    const tagX = Math.min(view.width - textWidth - 12, Math.max(4, mark.x - textWidth / 2 - 4))
    const tagY = middleY - halfSize - 22
    ctx.fillStyle = colorWithAlpha(frame.black, 0.75)
    ctx.fillRect(tagX, tagY, textWidth + 8, 17)
    ctx.fillStyle = tone(frame, mark.inReach ? 0.98 : 0.6)
    ctx.fillText(text, tagX + 4, tagY + 13)
  }
}

/**
 * The monitor's captions along the top: its name and the boat's depth.
 * @param frame The frame.
 */
function drawCaptions(frame: Frame): void {
  const ctx = frame.ctx
  ctx.font = `12px ${frame.font}`
  ctx.fillStyle = tone(frame, 0.8)
  ctx.fillText('Arm camera', 10, 18)
  const depthText = `Depth ${Math.round(props.mission.body.depth)} m`
  ctx.fillText(depthText, frame.view.width - ctx.measureText(depthText).width - 10, 18)
}

/**
 * The extraction's progress in a bar along the bottom of the picture.
 * @param frame The frame.
 * @param target The deposit being extracted.
 */
function drawProgress(frame: Frame, target: DepositMark): void {
  const {
    ctx, view,
  } = frame
  const barX = 10
  const barWidth = Math.min(260, view.width - 20)
  const barY = view.height - 30
  ctx.fillStyle = colorWithAlpha(frame.black, 0.8)
  ctx.fillRect(barX - 4, barY - 18, barWidth + 8, 34)
  ctx.font = `12px ${frame.font}`
  ctx.fillStyle = tone(frame, 0.9)
  ctx.fillText(`Extracting ${target.name.toLowerCase()}`, barX, barY - 4)
  const percent = `${Math.round(target.share * 100)}%`
  ctx.fillText(percent, barX + barWidth - ctx.measureText(percent).width, barY - 4)
  ctx.strokeStyle = tone(frame, 0.7)
  ctx.lineWidth = 1
  ctx.strokeRect(barX + 0.5, barY + 2.5, barWidth - 1, 8)
  ctx.fillStyle = tone(frame, 0.95)
  ctx.fillRect(barX + 2, barY + 4, (barWidth - 4) * target.share, 5)
}

/**
 * The tube itself: scanlines, a slow bar rolling down the picture, a faint flicker and dark corners.
 * @param frame The frame.
 */
function drawTube(frame: Frame): void {
  const {
    ctx, view, clock,
  } = frame
  ctx.fillStyle = colorWithAlpha(frame.black, 0.32)
  for (let y = 0; y < view.height; y += 3) {
    ctx.fillRect(0, y, view.width, 1)
  }
  const roll = ((clock * 28) % (view.height + 80)) - 40
  const bar = ctx.createLinearGradient(0, roll - 40, 0, roll + 40)
  bar.addColorStop(0, colorWithAlpha(frame.white, 0))
  bar.addColorStop(0.5, colorWithAlpha(frame.white, 0.05))
  bar.addColorStop(1, colorWithAlpha(frame.white, 0))
  ctx.fillStyle = bar
  ctx.fillRect(0, roll - 40, view.width, 80)
  ctx.fillStyle = colorWithAlpha(frame.black, 0.04 + 0.03 * Math.sin(clock * 9.7))
  ctx.fillRect(0, 0, view.width, view.height)
  const corners = ctx.createRadialGradient(view.centreX, view.centreY, view.width * 0.3, view.centreX, view.centreY, view.width * 0.72)
  corners.addColorStop(0, colorWithAlpha(frame.black, 0))
  corners.addColorStop(1, colorWithAlpha(frame.black, 0.88))
  ctx.fillStyle = corners
  ctx.fillRect(0, 0, view.width, view.height)
}

/**
 * Draws the camera picture.
 */
function draw(): void {
  if (canvas.value === null) {
    return
  }
  const surface = prepareCanvas(canvas.value)
  if (surface === null) {
    return
  }
  const frame: Frame = {
    ctx: surface.ctx,
    view: cameraView(surface.width, surface.height, props.mission),
    black: tokenColor('--color-scope'),
    white: mixColors(tokenColor('--color-phosphor'), tokenColor('--color-engraving'), 0.6),
    font: getComputedStyle(canvas.value).getPropertyValue('--font-label'),
    clock: prefersReducedMotion() ? 0 : (performance.now() - startedAt) / 1000,
  }
  const marks = depositMarks(frame.view, props.mission)
  const target = marks.find((mark) => mark.extracting)
  drawSeabed(frame)
  drawDeposits(frame, marks)
  drawBoat(frame)
  if (target !== undefined) {
    drawArm(frame, target)
  }
  // Everything written on the glass glows a little
  frame.ctx.save()
  frame.ctx.shadowColor = tone(frame, 0.9)
  frame.ctx.shadowBlur = 6
  drawReticle(frame)
  drawTags(frame, marks)
  drawCaptions(frame)
  if (target !== undefined) {
    drawProgress(frame, target)
  }
  frame.ctx.restore()
  drawTube(frame)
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
