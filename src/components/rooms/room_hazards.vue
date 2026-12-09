<!-- The damage station on the wall of every room: a plate each for fire, a leak and standing water, its lamp dark and its button dead while the room is clear of it, and a lamp for the tool its job needs -->
<script setup lang="ts">
import {computed} from 'vue'
import HoldButton from '@/components/controls/hold_button.vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import {vWorn} from '@/components/rooms/part_paint'
import {TOOL_NAMES, type RoomId, type ToolId} from '@/game/catalog'
import type {HeldAction, Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission aboard
  room: RoomId // the room the player stands in
}>()

/** One plate of the station: the hazard it watches, and the tool job that deals with it while there is one */
interface Plate {
  key: string // unique among the plates
  name: string // the hazard, engraved beside its lamp
  tool: ToolId // the tool its job needs
  verb: string // the job, engraved on its button's plate
  job: string // the job's button's name, told apart from the hydraulic pump's Pump in maintenance
  kind: HeldAction['kind'] // the job, which colours the gauge
  action: HeldAction | null // the job on the hazard now in the room, or null while there is none
  gauge: number // for a fire or a leak its size, for water its depth; from 0 to 1
  gaugeLabel: string // what the gauge shows
}

/** The station's plates: the room's fire, its leak (the one being welded, else the largest), its water */
const plates = computed((): Plate[] => {
  const mission = props.mission
  const fire = mission.fireWatch.fires.find((candidate) => candidate.room === props.room)
  const held = mission.holding
  // The leak being welded stays on the plate until it is shut, though welding shrinks it below another
  let leak = held?.kind === 'weld' ? mission.hull.leaks.find((candidate) => candidate.id === held.leakId && candidate.room === props.room) : undefined
  if (leak === undefined) {
    for (const candidate of mission.hull.leaks) {
      if (candidate.room === props.room && (leak === undefined || candidate.size > leak.size)) {
        leak = candidate
      }
    }
  }
  const depth = mission.hull.water[props.room]
  return [
    {
      key: 'fire',
      name: 'Fire',
      tool: 'extinguisher',
      verb: 'Spray',
      job: 'Spray fire',
      kind: 'extinguish',
      action: fire === undefined
        ? null
        : {
          kind: 'extinguish',
          fireId: fire.id,
        },
      gauge: fire?.size ?? 0,
      gaugeLabel: 'Size',
    },
    {
      key: 'leak',
      name: 'Leak',
      tool: 'welder',
      verb: 'Weld',
      job: 'Weld leak',
      kind: 'weld',
      action: leak === undefined
        ? null
        : {
          kind: 'weld',
          leakId: leak.id,
        },
      gauge: leak?.size ?? 0,
      gaugeLabel: 'Size',
    },
    {
      key: 'water',
      name: 'Water',
      tool: 'pump',
      verb: 'Pump',
      job: 'Pump water',
      kind: 'pump',
      action: depth > 0
        ? {
          kind: 'pump',
        }
        : null,
      gauge: depth / 100,
      gaugeLabel: 'Depth',
    },
  ]
})

/**
 * Whether a tool is in hand and ready: the welder also needs its power.
 * @param tool The tool.
 */
function toolReady(tool: ToolId): boolean {
  return props.mission.crew.tools.includes(tool) && (tool !== 'welder' || props.mission.isPowered('welder'))
}

/**
 * Whether a plate's job can't run now: nothing to deal with, or something in the way.
 * @param plate The plate.
 */
function blocked(plate: Plate): boolean {
  return plate.action === null || props.mission.blocker(plate.action) !== null
}

/**
 * Starts a plate's job, while there is one.
 * @param plate The plate.
 */
function start(plate: Plate): void {
  if (plate.action !== null) {
    props.mission.hold(plate.action)
  }
}
</script>

<template>
  <ul class="room-hazards" aria-label="Damage in this room">
    <li v-for="plate in plates" :key="plate.key" v-worn="`hazard-${plate.key}`" class="room-hazards-item">
      <div class="room-hazards-lamps">
        <IndicatorLamp
          class="room-hazards-lamp"
          :state="plate.action === null ? 'off' : 'blink'"
          color="red"
          :label="plate.name"
        />
        <IndicatorLamp
          class="room-hazards-tool"
          :state="toolReady(plate.tool) ? 'on' : 'off'"
          color="green"
          :label="TOOL_NAMES[plate.tool]"
        />
      </div>
      <label class="room-hazards-gauge">
        {{ plate.gaugeLabel }}
        <meter
          :class="`is-${plate.kind}`"
          :value="plate.gauge"
          min="0"
          max="1"
        ></meter>
      </label>
      <div class="room-hazards-button">
        <HoldButton
          :label="plate.job"
          :plate="plate.verb"
          :disabled="blocked(plate)"
          :lit="plate.action !== null && mission.isHolding(plate.action)"
          @hold-start="start(plate)"
          @hold-end="mission.release()"
        />
      </div>
    </li>
  </ul>
</template>

<style scoped>
.room-hazards {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

/* A black plate per hazard, always on the wall; its red lamp says when the hazard is in the room */
.room-hazards-item {
  display: flex;
  flex: 1 1 18rem;
  align-items: center;
  gap: 1rem;
  padding: 0.5rem 1rem;
  border: 0.1875rem solid var(--color-panel-shadow);
  border-radius: 0.5rem;
  background: var(--color-plate);
}

/* The hazard's lamp over its tool's smaller one */
.room-hazards-lamps {
  display: grid;
  gap: 0.375rem;
  flex: none;
}

.room-hazards-lamp {
  --lamp-size: 1.5rem;
}

.room-hazards-tool {
  --lamp-size: 1rem;
}

.room-hazards-gauge {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 0.875rem;
}

.room-hazards-gauge meter {
  flex: 1;
  min-width: 0;
}

/* A fire's or a leak's size reads in red, the water's depth in sea blue */
.room-hazards-gauge meter.is-extinguish::-webkit-meter-optimum-value,
.room-hazards-gauge meter.is-weld::-webkit-meter-optimum-value {
  background: var(--color-alarm);
}

.room-hazards-gauge meter.is-extinguish::-moz-meter-bar,
.room-hazards-gauge meter.is-weld::-moz-meter-bar {
  background: var(--color-alarm);
}

.room-hazards-gauge meter.is-pump::-webkit-meter-optimum-value {
  background: var(--color-flood-water);
}

.room-hazards-gauge meter.is-pump::-moz-meter-bar {
  background: var(--color-flood-water);
}

.room-hazards-button {
  flex: none;
  width: 4.5rem;
}

/* Phones: the three plates side by side, each a narrow column: its lamps, its gauge, its button */
@media (max-width: 30rem) {
  .room-hazards {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.375rem;
  }

  .room-hazards-item {
    flex-direction: column;
    align-items: stretch;
    gap: 0.375rem;
    min-width: 0;
    padding: 0.375rem 0.25rem 0.25rem;
  }

  .room-hazards-lamps {
    gap: 0.25rem;
  }

  /* The tool's plate in smaller letters, so "Extinguisher" fits a third of a 360 px phone */
  .room-hazards-tool {
    gap: 0.25rem;
  }

  .room-hazards-tool :deep(.label-plate) {
    padding: 0.125rem 0.25rem 0.0625rem;
    font-size: 0.6875rem;
    letter-spacing: 0.02em;
  }

  .room-hazards-gauge {
    gap: 0.25rem;
    font-size: 0.75rem;
  }

  .room-hazards-button {
    align-self: center;
    width: 3.5rem;
  }
}
</style>
