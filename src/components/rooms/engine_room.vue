<!-- The engine room in the stern: the reactor's power valve, the steam vent, fuel, and the battery and load gauges -->
<script setup lang="ts">
import {computed} from 'vue'
import AnalogDial from '@/components/controls/analog_dial.vue'
import HoldButton from '@/components/controls/hold_button.vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import ValveWheel from '@/components/controls/valve_wheel.vue'
import BreakerPanel from '@/components/rooms/breaker_panel.vue'
import RoomHazards from '@/components/rooms/room_hazards.vue'
import StationPanel from '@/components/rooms/station_panel.vue'
import type {HeldAction, Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission aboard
}>()

const BURN: HeldAction = {
  kind: 'burn',
}

/** Whether the engine room's gauges have power */
const gaugesLive = computed(() => props.mission.isPowered('engineGauges'))

/** The reactor's state lamp: green running, red flashing after a burst, off without fuel */
const reactorLamp = computed(() => {
  const reactor = props.mission.reactor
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

/**
 * A gauge reading, or zero while the gauges have no power.
 * @param value The real reading.
 */
function reading(value: number): number {
  return gaugesLive.value ? value : 0
}
</script>

<template>
  <div class="room engine-room">
    <RoomHazards :mission="mission" room="engine" class="room-hazards-area" />
    <StationPanel title="Reactor" class="engine-reactor">
      <div class="engine-pair">
        <div class="engine-valve">
          <ValveWheel label="Power valve" @turn="mission.turnPowerValve($event)" />
        </div>
        <AnalogDial
          :value="reading(mission.reactor.power * 100)"
          :min="0"
          :max="100"
          label="Power"
          unit="%"
        />
      </div>
      <IndicatorLamp v-bind="reactorLamp" class="engine-lamp" />
    </StationPanel>
    <StationPanel title="Steam" class="engine-steam">
      <div class="engine-pair">
        <div class="engine-valve">
          <ValveWheel label="Vent valve" @turn="mission.turnVentValve($event)" />
        </div>
        <AnalogDial
          :value="reading(mission.reactor.pressure)"
          :min="0"
          :max="100"
          label="Steam pressure"
          :danger-above="mission.balance.pressureWarning"
        />
      </div>
    </StationPanel>
    <StationPanel title="Fuel" class="engine-fuel">
      <div class="engine-pair">
        <AnalogDial
          :value="reading(mission.reactor.fuel)"
          :min="0"
          :max="mission.balance.fuelCapacity"
          label="Fuel"
          :danger-below="mission.balance.fuelWarning"
        />
        <div class="engine-burn">
          <HoldButton
            label="Burn methane ice"
            :disabled="mission.blocker(BURN) !== null"
            :lit="mission.isHolding(BURN)"
            @hold-start="mission.hold(BURN)"
            @hold-end="mission.release()"
          />
        </div>
      </div>
      <p class="room-note engine-hint">
        {{ mission.cargo.units.methane }} methane ice in the hold<template v-if="mission.isHolding(BURN)">, feeding…</template>
      </p>
    </StationPanel>
    <StationPanel title="Battery" class="engine-battery">
      <div class="engine-pair">
        <AnalogDial
          :value="reading(mission.grid.battery)"
          :min="0"
          :max="mission.balance.batteryCapacity"
          label="Charge"
          :danger-below="mission.balance.batteryWarning"
        />
        <AnalogDial
          :value="reading(mission.grid.load)"
          :min="0"
          :max="Math.ceil(mission.balance.breakerLoadLimit / 4) * 4 + 4"
          label="Load"
          :danger-above="mission.balance.breakerLoadLimit"
          :divisions="4"
        />
      </div>
    </StationPanel>
    <BreakerPanel :mission="mission" room="engine" class="room-breakers-area" />
  </div>
</template>

<style scoped>
.engine-room {
  grid-template-areas:
    'hazards hazards hazards'
    'reactor steam breakers'
    'battery fuel breakers';
  grid-template-columns: repeat(2, minmax(20rem, 1fr)) minmax(12rem, 15rem);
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

.engine-burn {
  width: 7rem;
  justify-self: center;
}

.engine-hint {
  color: var(--color-engraving);
  opacity: 0.8;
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
      'battery fuel'
      'breakers breakers';
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .engine-pair {
    grid-template-columns: minmax(0, 10rem);
    gap: 0.5rem;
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

  .engine-burn {
    width: 100%;
  }
}
</style>
