<!-- The bulkhead behind every room: steel plates laid like brickwork, each seam pressed in with a row of rivets -->
<script setup lang="ts">
import {useId} from 'vue'

/** A straight seam between two plates, in pixels inside one tile of the pattern */
interface Seam {
  x1: number // where it starts across
  y1: number // where it starts down
  x2: number // where it ends across
  y2: number // where it ends down
}

/** A rivet's centre, in pixels inside one tile of the pattern */
interface Rivet {
  x: number // across
  y: number // down
}

const TILE_WIDTH = 512 // two plates across
const TILE_HEIGHT = 320 // two courses of plates down
const COURSE_HEIGHT = TILE_HEIGHT / 2 // one course of plates
const PLATE_WIDTH = TILE_WIDTH / 2 // one plate
const RIVET_PITCH = 32 // pixels between rivets along a seam
const RIVET_INSET = 8 // pixels from a seam to its row of rivets
const GLINT_OFFSET = 1.5 // how far the light edge sits from its seam, below or to the right

const patternId = `${useId()}-plates` // unique per bulkhead, so two never share a pattern

/**
 * Makes a seam.
 * @param x1 Where it starts across.
 * @param y1 Where it starts down.
 * @param x2 Where it ends across.
 * @param y2 Where it ends down.
 */
function seam(x1: number, y1: number, x2: number, y2: number): Seam {
  return {
    x1: x1,
    y1: y1,
    x2: x2,
    y2: y2,
  }
}

/** The seams: one along the top of each course, and the plates' ends, the second course offset by half a plate */
const SEAMS: Seam[] = [
  seam(0, 0.75, TILE_WIDTH, 0.75),
  seam(0, COURSE_HEIGHT + 0.75, TILE_WIDTH, COURSE_HEIGHT + 0.75),
  ...[
    0,
    PLATE_WIDTH,
  ].map((x) => seam(x + 0.75, 0, x + 0.75, COURSE_HEIGHT)),
  ...[
    PLATE_WIDTH / 2,
    PLATE_WIDTH * 1.5,
  ].map((x) => seam(x + 0.75, COURSE_HEIGHT, x + 0.75, TILE_HEIGHT)),
]

/** The light edge each seam's lower or right lip catches */
const GLINTS: Seam[] = SEAMS.map((line) => {
  const across = line.x1 === line.x2 ? GLINT_OFFSET : 0
  const down = line.y1 === line.y2 ? GLINT_OFFSET : 0
  return seam(line.x1 + across, line.y1 + down, line.x2 + across, line.y2 + down)
})

/**
 * Rivets every pitch along a stretch, from half a pitch in.
 * @param length How long the stretch is.
 * @param place Turns a distance along the stretch into a rivet.
 */
function rivetRow(length: number, place: (along: number) => Rivet): Rivet[] {
  const row: Rivet[] = []
  for (let along = RIVET_PITCH / 2; along < length; along += RIVET_PITCH) {
    row.push(place(along))
  }
  return row
}

/** The rivets: a row under each course's top seam and beside each plate's end */
const RIVETS: Rivet[] = [
  ...[
    RIVET_INSET,
    COURSE_HEIGHT + RIVET_INSET,
  ].flatMap((y) => rivetRow(TILE_WIDTH, (along) => ({
    x: along,
    y: y,
  }))),
  ...[
    0,
    PLATE_WIDTH,
  ].flatMap((x) => rivetRow(COURSE_HEIGHT, (along) => ({
    x: x + RIVET_INSET + 1,
    y: along + RIVET_PITCH / 4,
  })).filter((rivet) => rivet.y < COURSE_HEIGHT)),
  ...[
    PLATE_WIDTH / 2,
    PLATE_WIDTH * 1.5,
  ].flatMap((x) => rivetRow(COURSE_HEIGHT, (along) => ({
    x: x + RIVET_INSET + 1,
    y: COURSE_HEIGHT + along + RIVET_PITCH / 4,
  })).filter((rivet) => rivet.y < TILE_HEIGHT)),
]
</script>

<template>
  <svg class="bulkhead" aria-hidden="true">
    <defs>
      <pattern
        :id="patternId"
        :width="TILE_WIDTH"
        :height="TILE_HEIGHT"
        patternUnits="userSpaceOnUse"
      >
        <line
          v-for="(line, index) in SEAMS"
          :key="`seam-${index}`"
          class="bulkhead-seam"
          :x1="line.x1"
          :y1="line.y1"
          :x2="line.x2"
          :y2="line.y2"
        />
        <line
          v-for="(line, index) in GLINTS"
          :key="`glint-${index}`"
          class="bulkhead-glint"
          :x1="line.x1"
          :y1="line.y1"
          :x2="line.x2"
          :y2="line.y2"
        />
        <template v-for="(rivet, index) in RIVETS" :key="`rivet-${index}`">
          <circle class="bulkhead-rivet" :cx="rivet.x" :cy="rivet.y" r="2.3" />
          <circle class="bulkhead-rivet-glint" :cx="rivet.x - 0.5" :cy="rivet.y - 0.6" r="0.9" />
        </template>
      </pattern>
    </defs>
    <rect width="100%" height="100%" :fill="`url(#${patternId})`" />
  </svg>
</template>

<style scoped>
.bulkhead {
  display: block;
  width: 100%;
  height: 100%;
}

/* Kept faint, so the plates read as wall and never compete with the panels' edges */
.bulkhead-seam {
  stroke: var(--color-plate);
  stroke-width: 1.5;
  opacity: 0.42;
}

.bulkhead-glint {
  stroke: var(--color-engraving);
  stroke-width: 1;
  opacity: 0.06;
}

.bulkhead-rivet {
  fill: var(--color-plate);
  opacity: 0.45;
}

.bulkhead-rivet-glint {
  fill: var(--color-engraving);
  opacity: 0.13;
}
</style>
