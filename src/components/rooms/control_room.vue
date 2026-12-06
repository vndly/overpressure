<!-- The control room: the navigator's chart, the sonar scope and the status panel with every gauge and alarm -->
<script setup lang="ts">
import {computed} from 'vue'
import AnalogDial from '@/components/controls/analog_dial.vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import ChartTable from '@/components/displays/chart_table.vue'
import SonarScope from '@/components/displays/sonar_scope.vue'
import BreakerPanel from '@/components/rooms/breaker_panel.vue'
import RoomHazards from '@/components/rooms/room_hazards.vue'
import StationPanel from '@/components/rooms/station_panel.vue'
import type {EmergencyKind, Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission aboard
}>()

/** Whether the status panel has power */
const panelLive = computed(() => props.mission.isPowered('controlPanel'))

/** The annunciator's windows, in the order they sit on the panel */
const ANNUNCIATOR: {kind: EmergencyKind,
  label: string}[] = [
  {
    kind: 'fire',
    label: 'Fire',
  },
  {
    kind: 'leak',
    label: 'Leak',
  },
  {
    kind: 'flooding',
    label: 'Flooding',
  },
  {
    kind: 'depth',
    label: 'Depth',
  },
  {
    kind: 'pressure',
    label: 'Steam',
  },
  {
    kind: 'shutdown',
    label: 'Reactor',
  },
  {
    kind: 'oxygen',
    label: 'Oxygen',
  },
  {
    kind: 'hydraulics',
    label: 'Hydraulics',
  },
  {
    kind: 'breaker',
    label: 'Breaker',
  },
  {
    kind: 'battery',
    label: 'Battery',
  },
  {
    kind: 'fuel',
    label: 'Fuel',
  },
]

/** Every current emergency, while the panel has power */
const emergencies = computed(() => panelLive.value ? props.mission.emergencies : [])

/** The kinds of emergency now lit */
const litKinds = computed(() => new Set(emergencies.value.map((emergency) => emergency.kind)))

/** The status gauges: what they read and where their red zone starts */
const gauges = computed(() => {
  const mission = props.mission
  const balance = mission.balance
  return [
    {
      label: 'Battery',
      value: mission.grid.battery,
      max: balance.batteryCapacity,
      dangerBelow: balance.batteryWarning,
    },
    {
      label: 'Fuel',
      value: mission.reactor.fuel,
      max: balance.fuelCapacity,
      dangerBelow: balance.fuelWarning,
    },
    {
      label: 'Steam pressure',
      value: mission.reactor.pressure,
      max: 100,
      dangerAbove: balance.pressureWarning,
    },
    {
      label: 'Oxygen',
      value: mission.oxygen.level,
      max: 100,
      dangerBelow: balance.oxygenWarning,
    },
    {
      label: 'Hull',
      value: mission.hull.strength,
      max: 100,
      dangerBelow: 30,
    },
    {
      label: 'Flooding',
      value: mission.hull.flood,
      max: 100,
      dangerAbove: balance.floodWarning,
    },
    {
      label: 'Hydraulics',
      value: mission.hydraulics.pressure,
      max: 100,
      dangerBelow: balance.hydraulicsSlowBelow,
    },
    {
      label: 'Cargo',
      value: mission.cargo.mass,
      max: balance.cargoCapacity,
      unit: 't',
    },
  ]
})

/** Whether the battery holds too little for a ping, though it isn't flat */
const lowCharge = computed(() => props.mission.grid.live && props.mission.grid.battery < props.mission.balance.sonarPingEnergy)

/** Whether a ping can go out now */
const canPing = computed(() => props.mission.isPowered('sonar') && props.mission.sonar.ready && !lowCharge.value)

/**
 * Sends a ping.
 */
function ping(): void {
  props.mission.ping()
}
</script>

<template>
  <div class="room control-room">
    <RoomHazards :mission="mission" room="control" class="room-hazards-area" />
    <StationPanel title="Chart table" class="control-chart">
      <ChartTable :mission="mission" />
    </StationPanel>
    <StationPanel title="Sonar" class="control-sonar" :dark="!mission.isPowered('sonar')">
      <div class="control-sonar-layout">
        <div class="control-scope">
          <SonarScope :mission="mission" />
        </div>
        <div class="control-sonar-row">
          <button
            type="button"
            class="control-ping"
            :disabled="!canPing"
            @click="ping"
          >
            Ping
          </button>
          <IndicatorLamp :state="canPing ? 'on' : 'off'" color="green" label="Ready" />
        </div>
      </div>
      <p v-if="mission.isPowered('sonar') && lowCharge" class="room-note">Not enough charge to ping</p>
    </StationPanel>
    <StationPanel title="Status panel" class="control-status" :dark="!panelLive">
      <div class="control-gauges">
        <AnalogDial
          v-for="gauge in gauges"
          :key="gauge.label"
          :value="panelLive ? gauge.value : 0"
          :min="0"
          :max="gauge.max"
          :label="gauge.label"
          :unit="gauge.unit"
          :danger-below="gauge.dangerBelow"
          :danger-above="gauge.dangerAbove"
          :divisions="4"
        />
      </div>
      <ul class="control-annunciator" aria-label="Alarms">
        <li
          v-for="window in ANNUNCIATOR"
          :key="window.kind"
          class="control-annunciator-window"
          :class="{'is-lit': litKinds.has(window.kind)}"
        >
          {{ window.label }}
        </li>
      </ul>
      <ul class="control-emergencies" aria-live="polite">
        <li v-for="emergency in emergencies" :key="emergency.message">{{ emergency.message }}</li>
      </ul>
    </StationPanel>
    <BreakerPanel :mission="mission" room="control" class="room-breakers-area" />
  </div>
</template>

<style scoped>
.control-room {
  grid-template-areas:
    'hazards hazards'
    'chart sonar'
    'status breakers';
  grid-template-columns: minmax(36rem, 1fr) minmax(14rem, 17rem);
}

.control-chart {
  grid-area: chart;
}

.control-sonar {
  grid-area: sonar;
}

.control-status {
  grid-area: status;
}

.control-scope {
  padding: 0.5rem;
  border-radius: 50%;
  background: var(--color-panel-shadow);
  box-shadow: inset 0 0.125rem 0.375rem var(--color-shadow), 0 1px 0 var(--color-panel-highlight);
}

.control-sonar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  --lamp-size: 1.25rem;
}

/* A square bakelite push button */
.control-ping {
  padding: 0.5rem 1.5rem;
  border: 0.1875rem solid var(--color-brass);
  border-radius: 0.375rem;
  background: var(--color-bakelite);
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 1.125rem;
  cursor: pointer;
}

.control-ping:active:not(:disabled) {
  transform: translateY(0.125rem);
}

.control-ping:disabled {
  border-color: var(--color-panel-shadow);
  color: var(--color-panel-highlight);
  cursor: default;
}

.control-gauges {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 7.5rem));
  gap: 0.5rem 0.75rem;
}

/* Annunciator: frosted windows with their alarm's name, lit amber when it sounds */
.control-annunciator {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0.25rem;
  padding: 0.25rem;
  border-radius: 0.25rem;
  background: var(--color-plate);
}

.control-annunciator-window {
  padding: 0.25rem 0.125rem;
  border-radius: 0.125rem;
  background: var(--color-lamp-off);
  color: var(--color-panel-highlight);
  font-family: var(--font-label);
  font-size: 0.75rem;
  text-align: center;
}

.control-annunciator-window.is-lit {
  background: var(--color-lamp);
  box-shadow: 0 0 0.5rem var(--color-lamp);
  color: var(--color-ink);
}

.control-emergencies {
  display: grid;
  gap: 0.125rem;
  min-height: 1.25rem;
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 0.875rem;
}

.control-sonar-layout {
  display: grid;
  gap: 0.75rem;
}

/* Narrow screens: chart, then sonar with its scope beside the ping button, then the status panel */
@media (max-width: 64rem) {
  .control-room {
    grid-template-areas:
      'hazards'
      'chart'
      'sonar'
      'status'
      'breakers';
    grid-template-columns: minmax(0, 1fr);
  }

  .control-sonar-layout {
    grid-template-columns: minmax(0, 15rem) auto;
    align-items: center;
    justify-content: center;
    gap: 1.25rem;
  }

  .control-sonar-row {
    flex-direction: column;
    gap: 1rem;
  }

  .control-gauges {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .control-annunciator {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

/* Phones: a smaller scope still leaves the ping button beside it */
@media (max-width: 30rem) {
  .control-sonar-layout {
    grid-template-columns: minmax(0, 9.5rem) auto;
  }

  .control-gauges {
    gap: 0.25rem 0.5rem;
  }
}
</style>
