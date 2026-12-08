<!-- The arm camera: a vector monitor drawing in glowing green strokes the seabed under the boat, the deposits near it, the arm's reach and the arm at work -->
<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {bracketSize, placeTags} from '@/components/displays/camera_tags'
import {armShoulder, cameraView, depositMarks, elbowPosition, traceBoat, type CameraView, type DepositMark} from '@/components/displays/camera_view'
import {colorWithAlpha, prefersReducedMotion, prepareCanvas, tokenColor, useAnimationFrame} from '@/components/displays/canvas_support'
import {drawOre} from '@/components/displays/ore_sprites'
import {useScreenWear} from '@/components/rooms/part_paint'
import {settleOnSeabed, traceRockCells, traceRockEdges} from '@/components/displays/seabed_outline'
import type {Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission whose arm camera this is
}>()

/** One frame on the screen: what every part of the picture is drawn with */
interface Frame {
  ctx: CanvasRenderingContext2D // drawing context, in CSS pixels
  view: CameraView // the window on the seabed
  phosphor: string // the screen's green
  flash: string // the brighter blue-white of what is being worked on
  black: string // the screen's black
  glow: number // blur of the glow round each line, in CSS pixels
  font: string // the CSS font for the lettering
  fontSize: number // the lettering's size in pixels
  narrow: boolean // a narrow screen: smaller lettering and a shorter progress bar
  clock: number // seconds since the screen came on; stays at 0 for a player who asked for less motion
}

const canvas = ref<HTMLCanvasElement | null>(null)
const drawWear = useScreenWear(canvas, 'arm-camera') // the glass's smudges, over the picture, blank or not
const startedAt = performance.now() // when the screen came on, in milliseconds, for the blinking brackets and the gold's glints

const DESKTOP_LETTERING = 18 // pixel size of the lettering on desktop screens
const NARROW_LETTERING = 14 // its size on narrow screens
const HATCH_SPACING = 5 // pixels between the lines that hatch the rock
const BLINKS_PER_SECOND = 1.25 // how often the brackets on the deposit being worked go out and come back

/**
 * The rock: hatched with fine horizontal lines inside its rough outline, and a glowing line wherever it meets water.
 * @param frame The frame.
 */
function drawRock(frame: Frame): void {
  const {
    ctx, view, phosphor, glow,
  } = frame
  const map = props.mission.map
  ctx.save()
  ctx.beginPath()
  traceRockCells(ctx, view, map)
  ctx.clip()
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.2)
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let y = 0.5; y < view.height; y += HATCH_SPACING) {
    ctx.moveTo(0, y)
    ctx.lineTo(view.width, y)
  }
  ctx.stroke()
  ctx.restore()

  ctx.beginPath()
  traceRockEdges(ctx, view, map)
  ctx.shadowColor = phosphor
  ctx.shadowBlur = glow
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.95)
  ctx.lineWidth = 1.4
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.shadowBlur = 0
}

/**
 * The deposits in view, outlined in green: what they are shows in their shapes, and gold shines.
 * @param frame The frame.
 * @param marks The deposits in view.
 */
function drawDeposits(frame: Frame, marks: DepositMark[]): void {
  const {
    ctx, view, phosphor, flash, glow,
  } = frame
  ctx.shadowColor = phosphor
  ctx.shadowBlur = glow * 0.8
  for (const mark of marks) {
    const gold = mark.deposit.resource === 'gold'
    drawOre(ctx, mark.deposit.resource, mark.x, mark.y, view.scale * 0.55, {
      fill: gold ? colorWithAlpha(flash, 0.95) : colorWithAlpha(phosphor, 0.1),
      edge: colorWithAlpha(phosphor, 0.95),
      glint: colorWithAlpha(flash, 0.9),
      shadow: colorWithAlpha(phosphor, 0),
      host: colorWithAlpha(phosphor, 0.08),
    }, frame.clock, mark.deposit.id)
  }
  ctx.shadowBlur = 0
}

/**
 * The reticle: the arm's reach as a dashed ring ticked every 15°, range marks every 10 m below the boat and the
 * centre cross.
 * @param frame The frame.
 */
function drawReticle(frame: Frame): void {
  const {
    ctx, view, phosphor,
  } = frame
  const armReach = props.mission.balance.armReach
  const reach = armReach * view.scale
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.6)
  ctx.lineWidth = 1
  ctx.setLineDash([
    4,
    5,
  ])
  ctx.beginPath()
  ctx.arc(view.centreX, view.centreY, reach, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  for (let degrees = 0; degrees < 360; degrees += 15) {
    const angle = (degrees * Math.PI) / 180
    const length = degrees % 90 === 0 ? 8 : 4
    ctx.moveTo(view.centreX + Math.cos(angle) * reach, view.centreY + Math.sin(angle) * reach)
    ctx.lineTo(view.centreX + Math.cos(angle) * (reach + length), view.centreY + Math.sin(angle) * (reach + length))
  }
  ctx.moveTo(view.centreX, view.centreY + 12 * view.scale)
  ctx.lineTo(view.centreX, view.centreY + reach)
  ctx.stroke()
  ctx.fillStyle = colorWithAlpha(phosphor, 0.75)
  ctx.font = frame.font
  for (let metres = 10; metres <= armReach; metres += 10) {
    const y = view.centreY + metres * view.scale
    ctx.beginPath()
    ctx.moveTo(view.centreX - 5, y)
    ctx.lineTo(view.centreX + 5, y)
    ctx.stroke()
    ctx.fillText(`${metres}`, view.centreX + 8, y + frame.fontSize * 0.3)
  }
  ctx.beginPath()
  ctx.moveTo(view.width / 2 - 10, 12)
  ctx.lineTo(view.width / 2 + 10, 12)
  ctx.moveTo(view.width / 2, 4)
  ctx.lineTo(view.width / 2, 20)
  ctx.stroke()
}

/**
 * The boat in glowing outline over a black fill, its pressure hull dashed along the middle and the arm's mounting under it.
 * @param frame The frame.
 */
function drawBoat(frame: Frame): void {
  const {
    ctx, view, phosphor, black, glow,
  } = frame
  traceBoat(ctx, view)
  ctx.fillStyle = black
  ctx.fill()
  ctx.shadowColor = phosphor
  ctx.shadowBlur = glow
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.95)
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.shadowBlur = 0
  const unit = view.scale
  ctx.setLineDash([
    3,
    4,
  ])
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.4)
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(view.centreX - 14 * unit, view.centreY)
  ctx.lineTo(view.centreX + 15 * unit, view.centreY)
  ctx.stroke()
  ctx.setLineDash([])
  const [
    shoulderX,
    shoulderY,
  ] = armShoulder(view)
  ctx.strokeStyle = colorWithAlpha(phosphor, 0.8)
  ctx.beginPath()
  ctx.arc(shoulderX, shoulderY, Math.max(2.5, 1.2 * unit), 0, Math.PI * 2)
  ctx.stroke()
}

/**
 * The arm reaching down from under the hull to the deposit it is working on: two links, a ring at each joint and an
 * open claw.
 * @param frame The frame.
 * @param target The deposit being extracted.
 */
function drawArm(frame: Frame, target: DepositMark): void {
  const {
    ctx, view, flash, glow,
  } = frame
  const unit = view.scale
  const [
    shoulderX,
    shoulderY,
  ] = armShoulder(view)
  const handX = target.x
  const handY = target.y - 6 * unit
  const linkLength = Math.max(Math.hypot(handX - shoulderX, handY - shoulderY) * 0.62, 8 * unit)
  const [
    elbowX,
    elbowY,
  ] = elbowPosition(shoulderX, shoulderY, handX, handY, linkLength, linkLength)
  const joint = Math.max(2.5, 1.3 * unit)
  const claw = Math.max(5, 2.6 * unit)
  ctx.shadowColor = flash
  ctx.shadowBlur = glow
  ctx.strokeStyle = colorWithAlpha(flash, 0.95)
  ctx.lineWidth = 1.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(shoulderX, shoulderY)
  ctx.lineTo(elbowX, elbowY)
  ctx.lineTo(handX, handY)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(elbowX, elbowY, joint, 0, Math.PI * 2)
  ctx.moveTo(handX + joint, handY)
  ctx.arc(handX, handY, joint, 0, Math.PI * 2)
  ctx.moveTo(handX - joint * 0.6, handY + joint * 0.8)
  ctx.lineTo(handX - claw, handY + claw * 1.4)
  ctx.moveTo(handX + joint * 0.6, handY + joint * 0.8)
  ctx.lineTo(handX + claw, handY + claw * 1.4)
  ctx.stroke()
  ctx.lineCap = 'butt'
  ctx.shadowBlur = 0
}

/**
 * Adds the four corner brackets round a deposit to a new path.
 * @param ctx The drawing context.
 * @param view The window.
 * @param mark The deposit.
 */
function traceBrackets(ctx: CanvasRenderingContext2D, view: CameraView, mark: DepositMark): void {
  const size = bracketSize(view)
  const middleY = mark.y - size * 0.7
  const length = size * 0.42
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
    const cornerX = mark.x + sideX * size
    const cornerY = middleY + sideY * size
    ctx.moveTo(cornerX, cornerY - sideY * length)
    ctx.lineTo(cornerX, cornerY)
    ctx.lineTo(cornerX - sideX * length, cornerY)
  }
}

/**
 * Target brackets round every deposit in reach, blinking blue-white on the one being worked, and a boxed name tag on
 * every deposit in view.
 * @param frame The frame.
 * @param marks The deposits in view.
 */
function drawTags(frame: Frame, marks: DepositMark[]): void {
  const {
    ctx, view, phosphor, flash, black, glow,
  } = frame
  const blinkOn = Math.floor(frame.clock * BLINKS_PER_SECOND * 2) % 2 === 0
  ctx.shadowColor = phosphor
  ctx.shadowBlur = glow * 0.7
  for (const mark of marks) {
    if (mark.inReach && (blinkOn || !mark.extracting)) {
      traceBrackets(ctx, view, mark)
      ctx.strokeStyle = mark.extracting ? flash : phosphor
      ctx.lineWidth = 1.8
      ctx.stroke()
    }
  }
  ctx.font = frame.font
  const height = Math.round(frame.fontSize * 1.05)
  const tags = placeTags(view, marks, {
    measure: (text) => ctx.measureText(text).width,
    height: height,
    padding: 5,
    gap: 6,
    reach: props.mission.balance.armReach * view.scale,
  })
  for (const tag of tags) {
    ctx.fillStyle = colorWithAlpha(black, 0.85)
    ctx.fillRect(tag.x, tag.y, tag.width, tag.height)
    ctx.strokeStyle = colorWithAlpha(phosphor, tag.mark.inReach ? 0.9 : 0.4)
    ctx.lineWidth = 1
    ctx.strokeRect(tag.x + 0.5, tag.y + 0.5, tag.width - 1, tag.height - 1)
    ctx.fillStyle = colorWithAlpha(phosphor, tag.mark.inReach ? 1 : 0.62)
    ctx.fillText(tag.text, tag.x + 5, tag.y + height * 0.78)
  }
  ctx.shadowBlur = 0
}

/**
 * The captions along the top: the screen's name and the boat's depth.
 * @param frame The frame.
 */
function drawCaptions(frame: Frame): void {
  const {
    ctx, view, phosphor,
  } = frame
  ctx.font = frame.font
  ctx.fillStyle = colorWithAlpha(phosphor, 0.85)
  const baseline = 8 + frame.fontSize * 0.8
  ctx.fillText('Arm camera', 10, baseline)
  const depthText = `Depth ${Math.round(props.mission.body.depth)} m`
  ctx.fillText(depthText, view.width - ctx.measureText(depthText).width - 10, baseline)
}

/**
 * The extraction's progress under the captions, over open water: a row of segments that light up as the work is done,
 * the newest one blue-white.
 * @param frame The frame.
 * @param target The deposit being extracted.
 */
function drawProgress(frame: Frame, target: DepositMark): void {
  const {
    ctx, view, phosphor, flash, black, glow, fontSize,
  } = frame
  const barWidth = Math.min(300, view.width - 24)
  const segments = frame.narrow ? 16 : 24
  const segmentWidth = barWidth / segments
  const segmentHeight = frame.narrow ? 7 : 9
  const baseline = 8 + fontSize * 0.8 + fontSize + 6
  const barTop = baseline + 5
  ctx.fillStyle = colorWithAlpha(black, 0.85)
  ctx.fillRect(6, baseline - fontSize, barWidth + 12, barTop + segmentHeight + 6 - (baseline - fontSize))
  ctx.shadowColor = phosphor
  ctx.shadowBlur = glow * 0.6
  ctx.font = frame.font
  ctx.fillStyle = phosphor
  ctx.fillText(`Extracting ${target.name.toLowerCase()}`, 12, baseline)
  const percent = `${Math.round(target.share * 100)}%`
  ctx.fillText(percent, 12 + barWidth - ctx.measureText(percent).width, baseline)
  const lit = Math.floor(target.share * segments + 0.0001)
  for (let segment = 0; segment < segments; segment++) {
    const left = 12 + segment * segmentWidth
    if (segment < lit) {
      ctx.fillStyle = segment === lit - 1 ? colorWithAlpha(flash, 0.95) : phosphor
      ctx.fillRect(left + 1, barTop, segmentWidth - 2, segmentHeight)
    } else {
      ctx.strokeStyle = colorWithAlpha(phosphor, 0.45)
      ctx.lineWidth = 1
      ctx.strokeRect(left + 1.5, barTop + 0.5, segmentWidth - 3, segmentHeight - 1)
    }
  }
  ctx.shadowBlur = 0
}

/**
 * Darkens the screen's corners.
 * @param frame The frame.
 */
function drawScreenCorners(frame: Frame): void {
  const {
    ctx, view,
  } = frame
  const shade = tokenColor('--color-shadow')
  const corners = ctx.createRadialGradient(view.centreX, view.centreY, view.width * 0.32, view.centreX, view.centreY, view.width * 0.62)
  corners.addColorStop(0, colorWithAlpha(shade, 0))
  corners.addColorStop(1, colorWithAlpha(shade, 0.6))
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
  // Lettering and the progress bar keep their desktop size, shrinking only on narrow screens (as the rooms' layout does)
  const narrow = window.matchMedia('(max-width: 64rem)').matches
  const fontSize = narrow ? NARROW_LETTERING : DESKTOP_LETTERING
  const frame: Frame = {
    ctx: surface.ctx,
    view: cameraView(surface.width, surface.height, props.mission),
    phosphor: tokenColor('--color-phosphor'),
    flash: tokenColor('--color-phosphor-flash'),
    black: tokenColor('--color-scope'),
    glow: Math.max(2, (5 * surface.width) / 800),
    font: `${fontSize}px ${getComputedStyle(canvas.value).getPropertyValue('--font-screen')}`,
    fontSize: fontSize,
    narrow: narrow,
    clock: prefersReducedMotion() ? 0 : (performance.now() - startedAt) / 1000,
  }
  frame.ctx.fillStyle = frame.black
  frame.ctx.fillRect(0, 0, surface.width, surface.height)
  // Without the arm's power the monitor is dead: a blank screen
  if (!props.mission.isPowered('miningArm')) {
    drawScreenCorners(frame)
    drawWear(frame.ctx, surface.width, surface.height)
    return
  }
  const marks = settleOnSeabed(frame.view, depositMarks(frame.view, props.mission))
  const target = marks.find((mark) => mark.extracting)
  drawRock(frame)
  drawDeposits(frame, marks)
  drawReticle(frame)
  drawBoat(frame)
  if (target !== undefined) {
    drawArm(frame, target)
  }
  drawTags(frame, marks)
  drawCaptions(frame)
  if (target !== undefined) {
    drawProgress(frame, target)
  }
  drawScreenCorners(frame)
  drawWear(frame.ctx, surface.width, surface.height)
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
  <canvas ref="canvas" class="mining-camera" role="img" aria-label="Arm camera"></canvas>
</template>

<style scoped>
.mining-camera {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 0.25rem;
  box-shadow: inset 0 0 0 1px var(--color-panel-shadow);
}
</style>
