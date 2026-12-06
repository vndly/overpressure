<!-- Damage control: the damage board, the tool rack and the bilge pump -->
<script setup lang="ts">
import {computed} from 'vue'
import AnalogDial from '@/components/controls/analog_dial.vue'
import HoldButton from '@/components/controls/hold_button.vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import RoomHazards from '@/components/rooms/room_hazards.vue'
import SystemPanel from '@/components/rooms/system_panel.vue'
import {ROOM_NAMES, ROOM_SHORT_NAMES, ROOMS_BOW_TO_STERN, TOOL_NAMES, TOOLS, type ToolId} from '@/game/catalog'
import type {HeldAction, Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission aboard
}>()

const PUMP: HeldAction = {
  kind: 'pump',
}

/** Whether the damage board has power */
const boardLive = computed(() => props.mission.isPowered('damageBoard'))

/** Rooms from bow to stern, as the board draws the boat with its bow to the left, like the room strip */
const boardRooms = computed(() => {
  const mission = props.mission
  return ROOMS_BOW_TO_STERN.map((room) => ({
    room: room,
    fire: mission.fireWatch.fires.some((fire) => fire.room === room),
    leak: mission.hull.leaks.some((leak) => leak.room === room),
    breaker: mission.breakers.trippedIn(room).length > 0,
  }))
})

/** Whether the player's hands are full */
const handsFull = computed(() => props.mission.crew.tools.length >= props.mission.toolSlots)

/** Whether the tool rack's or the pump's breaker is tripped, so phones give that row's wires the full width */
const pairTripped = computed(() => !props.mission.breakers.isOn('welder') || !props.mission.breakers.isOn('bilgePump'))

/**
 * Takes a tool from the rack, or puts it back if it is in hand.
 * @param tool The tool.
 */
function toggleTool(tool: ToolId): void {
  if (props.mission.crew.tools.includes(tool)) {
    props.mission.returnTool(tool)
  } else {
    props.mission.takeTool(tool)
  }
}
</script>

<template>
  <div class="room damage-control" :class="{'has-tripped-pair': pairTripped}">
    <RoomHazards :mission="mission" room="damage" class="room-hazards-area" />
    <SystemPanel
      :mission="mission"
      system="damageBoard"
      title="Damage board"
      class="damage-board-panel"
      :dark="!boardLive"
    >
      <ol class="damage-board">
        <li v-for="entry in boardRooms" :key="entry.room" class="damage-board-room">
          <span class="label-plate damage-board-name">{{ ROOM_NAMES[entry.room] }}</span>
          <span class="label-plate damage-board-short" aria-hidden="true">{{ ROOM_SHORT_NAMES[entry.room] }}</span>
          <div class="damage-board-lamps">
            <IndicatorLamp :state="boardLive && entry.fire ? 'blink' : 'off'" color="red" label="Fire" />
            <IndicatorLamp :state="boardLive && entry.leak ? 'blink' : 'off'" color="white" label="Leak" />
            <IndicatorLamp :state="boardLive && entry.breaker ? 'on' : 'off'" color="amber" label="Breaker" />
          </div>
        </li>
      </ol>
    </SystemPanel>
    <SystemPanel
      :mission="mission"
      system="welder"
      title="Tool rack"
      class="damage-tools-panel"
      hand-controls
    >
      <ul class="damage-tools">
        <li v-for="tool in TOOLS" :key="tool">
          <button
            type="button"
            class="damage-tool"
            :class="{'is-taken': mission.crew.tools.includes(tool)}"
            :disabled="!mission.crew.tools.includes(tool) && handsFull"
            @click="toggleTool(tool)"
          >
            {{ mission.crew.tools.includes(tool) ? `Put back the ${tool}` : `Take the ${tool}` }}
          </button>
        </li>
      </ul>
      <p class="room-note">
        In hand: {{ mission.crew.tools.length === 0 ? 'nothing' : mission.crew.tools.map((tool) => TOOL_NAMES[tool].toLowerCase()).join(' and ') }}
      </p>
    </SystemPanel>
    <SystemPanel
      :mission="mission"
      system="bilgePump"
      title="Bilge pump"
      class="damage-pump-panel"
      :dark="!mission.isPowered('bilgePump')"
    >
      <div class="damage-pump">
        <div class="damage-pump-button">
          <HoldButton
            label="Pump"
            :disabled="mission.blocker(PUMP) !== null"
            :lit="mission.isHolding(PUMP)"
            @hold-start="mission.hold(PUMP)"
            @hold-end="mission.release()"
          />
        </div>
        <AnalogDial
          :value="mission.hull.flood"
          :min="0"
          :max="100"
          label="Flooding"
          unit="%"
          :danger-above="mission.balance.floodWarning"
        />
      </div>
      <p v-if="mission.blocker(PUMP) !== null" class="room-note">{{ mission.blocker(PUMP) }}</p>
    </SystemPanel>
  </div>
</template>

<style scoped>
.damage-control {
  grid-template-areas:
    'hazards hazards'
    'board board'
    'tools pump';
  grid-template-columns: minmax(14rem, 20rem) minmax(20rem, 1fr);
}

.damage-board-panel {
  grid-area: board;
}

.damage-tools-panel {
  grid-area: tools;
}

.damage-pump-panel {
  grid-area: pump;
}

/* The boat's compartments from bow to stern, three lamps each */
.damage-board {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0.5rem;
  padding: 0.75rem;
  border-radius: 6rem 3rem 3rem 6rem;
  background: var(--color-panel-shadow);
  --lamp-size: 1.125rem;
}

.damage-board-room {
  display: grid;
  justify-items: center;
  gap: 0.5rem;
}

.damage-board-short {
  display: none;
}

.damage-board-lamps {
  display: grid;
  gap: 0.25rem;
}

.damage-tools {
  display: grid;
  gap: 0.75rem;
}

/* A tool hanging on the rack: brass when it's there, an empty outline once taken */
.damage-tool {
  width: 100%;
  padding: 0.75rem 1rem;
  border: 0.1875rem solid var(--color-brass);
  border-radius: 0.375rem;
  background: var(--color-bakelite);
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 1rem;
  text-align: left;
  cursor: pointer;
}

.damage-tool.is-taken {
  border-style: dashed;
  background: transparent;
}

.damage-tool:disabled {
  border-color: var(--color-panel-shadow);
  color: var(--color-panel-highlight);
  cursor: default;
}

.damage-pump {
  display: grid;
  grid-template-columns: 8rem minmax(0, 15rem);
  align-items: center;
  justify-content: center;
  gap: 1.5rem;
}

.damage-control .room-note {
  color: var(--color-engraving);
  opacity: 0.8;
}

/* Narrow screens: board, then the tools beside the pump */
@media (max-width: 64rem) {
  .damage-control {
    grid-template-areas:
      'hazards hazards'
      'board board'
      'tools pump';
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* Phones and small tablets: half the width leaves a tripped breaker's wires too small to touch, so the
   tools and the pump stack while either breaker is out */
@media (max-width: 40rem) {
  .damage-control.has-tripped-pair {
    grid-template-areas:
      'hazards hazards'
      'board board'
      'tools tools'
      'pump pump';
  }
}

/* Phones: the board in two rows of three compartments under short names, and a slimmer pump */
@media (max-width: 30rem) {
  .damage-board {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    border-radius: 3rem 1.5rem 1.5rem 3rem;
  }

  /* The full name stays for screen readers */
  .damage-board-name {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .damage-board-short {
    display: inline-block;
  }

  .damage-tool {
    padding: 0.5rem 0.625rem;
    font-size: 0.9375rem;
  }

  .damage-pump {
    grid-template-columns: 4.5rem minmax(0, 5.5rem);
    gap: 0.5rem;
  }
}
</style>
