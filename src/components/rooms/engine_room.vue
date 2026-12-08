<!-- The engine room: the reactor's power valve (a crank wheel), the steam vent (a brass handwheel), fuel, and the battery and load gauges, each panel's gauges on a breaker of its own -->
<script setup lang="ts">
import {computed} from 'vue'
import AnalogDial from '@/components/controls/analog_dial.vue'
import CrankWheel from '@/components/controls/crank_wheel.vue'
import HoldButton from '@/components/controls/hold_button.vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import ValveWheel from '@/components/controls/valve_wheel.vue'
import RoomHazards from '@/components/rooms/room_hazards.vue'
import SystemPanel from '@/components/rooms/system_panel.vue'
import type {SystemId} from '@/game/catalog'
import type {HeldAction, Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission aboard
}>()

const BURN: HeldAction = {
  kind: 'burn',
}

/**
 * The reactor's state lamp: green running, red flashing after a burst, off without fuel; without its gauges' power it
 * is out and its plate names the reactor alone, telling nothing of its state
 */
const reactorLamp = computed(() => {
  const reactor = props.mission.reactor
  if (!props.mission.isPowered('reactorGauges')) {
    return {
      state: 'off',
      color: 'green',
      label: 'Reactor',
    } as const
  }
  if (reactor.shutdownSeconds > 0) {
    return {
      state: 'blink',
      color: 'red',
      label: 'Shut down',
    } as const
  }
  return reactor.running
    ? {
      state: 'on',
      color: 'green',
      label: 'Running',
    } as const
    : {
      state: 'off',
      color: 'green',
      label: 'Stopped',
    } as const
})

/** Whether a breaker of the reactor or steam panel is tripped, so phones give that row's wires the full width */
const topPairTripped = computed(() => !props.mission.breakers.isOn('reactorGauges') || !props.mission.breakers.isOn('steamGauges'))

/** Whether a breaker of the battery or fuel panel is tripped, so phones give that row's wires the full width */
const bottomPairTripped = computed(() => !props.mission.breakers.isOn('batteryGauges') || !props.mission.breakers.isOn('fuelGauges'))

/**
 * A gauge reading, or zero while its panel's gauges have no power.
 * @param system The breaker the gauge is wired to.
 * @param value The real reading.
 */
function reading(system: SystemId, value: number): number {
  return props.mission.isPowered(system) ? value : 0
}
</script>

<template>
  <div
    class="room engine-room"
    :class="{
      'has-tripped-top-pair': topPairTripped,
      'has-tripped-bottom-pair': bottomPairTripped,
    }"
  >
    <RoomHazards :mission="mission" room="engine" class="room-hazards-area" />
    <SystemPanel
      :mission="mission"
      system="reactorGauges"
      title="Reactor"
      class="engine-reactor"
      :dark="!mission.isPowered('reactorGauges')"
      hand-controls
    >
      <div class="engine-pair">
        <div class="engine-valve">
          <CrankWheel label="Power valve" @turn="mission.turnPowerValve($event)" />
        </div>
        <AnalogDial
          :value="reading('reactorGauges', mission.reactor.power * 100)"
          :min="0"
          :max="100"
          label="Power"
          unit="%"
        />
      </div>
      <IndicatorLamp v-bind="reactorLamp" class="engine-lamp" />
    </SystemPanel>
    <SystemPanel
      :mission="mission"
      system="steamGauges"
      title="Steam"
      class="engine-steam"
      :dark="!mission.isPowered('steamGauges')"
      hand-controls
    >
      <div class="engine-pair">
        <div class="engine-valve">
          <ValveWheel label="Vent valve" @turn="mission.turnVentValve($event)" />
        </div>
        <AnalogDial
          :value="reading('steamGauges', mission.reactor.pressure)"
          :min="0"
          :max="100"
          label="Steam pressure"
          :danger-above="mission.balance.pressureWarning"
        />
      </div>
    </SystemPanel>
    <SystemPanel
      :mission="mission"
      system="fuelGauges"
      title="Fuel"
      class="engine-fuel"
      :dark="!mission.isPowered('fuelGauges')"
      hand-controls
    >
      <div class="engine-pair">
        <AnalogDial
          :value="reading('fuelGauges', mission.reactor.fuel)"
          :min="0"
          :max="mission.balance.fuelCapacity"
          label="Fuel"
          :danger-below="mission.balance.fuelWarning"
        />
        <div class="engine-burn">
          <HoldButton
            label="Burn methane"
            :disabled="mission.blocker(BURN) !== null"
            :lit="mission.isHolding(BURN)"
            @hold-start="mission.hold(BURN)"
            @hold-end="mission.release()"
          />
          <p v-if="mission.blocker(BURN) !== null" class="room-note">{{ mission.blocker(BURN) }}</p>
        </div>
      </div>
    </SystemPanel>
    <SystemPanel
      :mission="mission"
      system="batteryGauges"
      title="Battery"
      class="engine-battery"
      :dark="!mission.isPowered('batteryGauges')"
    >
      <div class="engine-pair">
        <AnalogDial
          :value="reading('batteryGauges', mission.grid.battery)"
          :min="0"
          :max="mission.balance.batteryCapacity"
          label="Charge"
          :danger-below="mission.balance.batteryWarning"
        />
        <AnalogDial
          :value="reading('batteryGauges', mission.grid.load)"
          :min="0"
          :max="Math.ceil(mission.balance.breakerLoadLimit / 4) * 4 + 4"
          label="Load"
          :danger-above="mission.balance.breakerLoadLimit"
          :divisions="4"
        />
      </div>
    </SystemPanel>
  </div>
</template>

<style scoped>
.engine-room {
  grid-template-areas:
    'hazards hazards'
    'reactor steam'
    'battery fuel';
  grid-template-columns: repeat(2, minmax(20rem, 1fr));
}

.engine-reactor {
  grid-area: reactor;
}

.engine-steam {
  grid-area: steam;
}

.engine-battery {
  grid-area: battery;
}

.engine-fuel {
  grid-area: fuel;
}

.engine-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 12rem));
  align-items: center;
  justify-content: center;
  gap: 1.25rem;
}

.engine-valve {
  width: 100%;
}

/* The burn button, with why it is dead under it */
.engine-burn {
  display: grid;
  gap: 0.25rem;
  width: 7rem;
  justify-self: center;
}

.engine-lamp {
  --lamp-size: 1.25rem;
}

/* Narrow screens: two panels a row, each control over its gauge */
@media (max-width: 64rem) {
  .engine-room {
    grid-template-areas:
      'hazards hazards'
      'reactor steam'
      'battery fuel';
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .engine-pair {
    grid-template-columns: minmax(0, 10rem);
    gap: 0.5rem;
  }
}

/* Phones and small tablets: half the width leaves a tripped breaker's wires too small to touch, so a row
   stacks while one of its two breakers is out */
@media (max-width: 40rem) {
  .engine-room.has-tripped-top-pair {
    grid-template-areas:
      'hazards hazards'
      'reactor reactor'
      'steam steam'
      'battery fuel';
  }

  .engine-room.has-tripped-bottom-pair {
    grid-template-areas:
      'hazards hazards'
      'reactor steam'
      'battery battery'
      'fuel fuel';
  }

  .engine-room.has-tripped-top-pair.has-tripped-bottom-pair {
    grid-template-areas:
      'hazards hazards'
      'reactor reactor'
      'steam steam'
      'battery battery'
      'fuel fuel';
  }
}

/* Phones: smaller gauges keep the room on one screen; the valves stay big enough to turn,
   and the battery and fuel pairs sit side by side */
@media (max-width: 30rem) {
  .engine-pair {
    grid-template-columns: minmax(0, 6.75rem);
  }

  .engine-battery .engine-pair,
  .engine-fuel .engine-pair {
    grid-template-columns: repeat(2, minmax(0, 4.5rem));
    align-items: start;
    gap: 0.375rem;
  }

  /* The burn button takes its column, and why it is dead runs under the gauge too, so the room stays on one screen */
  .engine-burn {
    display: contents;
  }

  .engine-burn .room-note {
    grid-column: 1 / -1;
  }
}
</style>
