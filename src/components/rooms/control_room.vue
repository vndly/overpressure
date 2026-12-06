<!-- The control room: the navigator's chart, the sonar scope and the status panel with every gauge and alarm lamp -->
<script setup lang="ts">
import {computed} from 'vue'
import AnalogDial from '@/components/controls/analog_dial.vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import ChartTable from '@/components/displays/chart_table.vue'
import SonarScope from '@/components/displays/sonar_scope.vue'
import RoomHazards from '@/components/rooms/room_hazards.vue'
import SystemPanel from '@/components/rooms/system_panel.vue'
import type {EmergencyKind, EmergencySeverity, Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission aboard
}>()

/** Whether the status panel has power */
const panelLive = computed(() => props.mission.isPowered('controlPanel'))

/** The alarm lamps, in the order they sit on the panel */
const ALARMS: {kind: EmergencyKind,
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

/** The worst severity now sounding for each kind of emergency */
const worstByKind = computed(() => {
  const worst = new Map<EmergencyKind, EmergencySeverity>()
  for (const emergency of emergencies.value) {
    if (worst.get(emergency.kind) !== 'critical') {
      worst.set(emergency.kind, emergency.severity)
    }
  }
  return worst
})

/**
 * How an alarm lamp shows: dark without power, green when all is well, steady amber for a warning
 * and flashing red when something is broken.
 * @param kind The kind of emergency the lamp watches.
 */
function alarmLamp(kind: EmergencyKind) {
  if (!panelLive.value) {
    return {
      state: 'off',
      color: 'green',
      reading: 'off',
    } as const
  }
  switch (worstByKind.value.get(kind)) {
    case 'critical':
      return {
        state: 'blink',
        color: 'red',
        reading: 'alarm',
      } as const
    case 'warning':
      return {
        state: 'on',
        color: 'amber',
        reading: 'warning',
      } as const
    default:
      return {
        state: 'on',
        color: 'green',
        reading: 'clear',
      } as const
  }
}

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
    <SystemPanel
      :mission="mission"
      system="chart"
      title="Chart table"
      class="control-chart"
    >
      <ChartTable :mission="mission" />
    </SystemPanel>
    <SystemPanel
      :mission="mission"
      system="sonar"
      title="Sonar"
      class="control-sonar"
      :dark="!mission.isPowered('sonar')"
    >
      <div class="control-sonar-layout">
        <div class="control-scope">
          <SonarScope :mission="mission" />
        </div>
        <button
          type="button"
          class="control-ping"
          :class="{'is-ready': canPing}"
          :disabled="!canPing"
          @click="ping"
        >
          Ping
        </button>
      </div>
      <p v-if="mission.isPowered('sonar') && lowCharge" class="room-note">Not enough charge to ping</p>
    </SystemPanel>
    <SystemPanel
      :mission="mission"
      system="controlPanel"
      title="Status panel"
      class="control-status"
      :dark="!panelLive"
    >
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
      <ul class="control-alarms" aria-label="Alarms">
        <li v-for="alarm in ALARMS" :key="alarm.kind">
          <IndicatorLamp v-bind="alarmLamp(alarm.kind)" :label="alarm.label" />
        </li>
      </ul>
      <ul class="control-emergencies" aria-live="polite">
        <li v-for="emergency in emergencies" :key="emergency.message">{{ emergency.message }}</li>
      </ul>
    </SystemPanel>
  </div>
</template>

<style scoped>
.control-room {
  grid-template-areas:
    'hazards hazards'
    'chart sonar'
    'status status';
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

/* A bakelite push button in a ring of lamp glass: the ring glows green while a ping is ready */
.control-ping {
  justify-self: center;
  width: 100%;
  max-width: 12rem;
  padding: 0.625rem 1rem;
  border: 0.25rem solid var(--color-lamp-off);
  border-radius: 0.5rem;
  background: var(--color-bakelite);
  box-shadow:
    0 0 0 0.125rem var(--color-plate),
    0 0.25rem 0 var(--color-plate);
  color: var(--color-panel-highlight);
  font-family: var(--font-label);
  font-size: 1.25rem;
  letter-spacing: 0.04em;
  transition: border-color 0.15s, box-shadow 0.15s, color 0.15s;
}

.control-ping.is-ready {
  border-color: var(--color-ok);
  box-shadow:
    0 0 0 0.125rem var(--color-plate),
    0 0.25rem 0 var(--color-plate),
    0 0 0.875rem var(--color-ok),
    inset 0 0 0.5rem var(--color-ok);
  color: var(--color-engraving);
  cursor: pointer;
}

/* Pressed: the button sinks into its ring */
.control-ping.is-ready:active {
  transform: translateY(0.1875rem);
  box-shadow:
    0 0 0 0.125rem var(--color-plate),
    0 0.0625rem 0 var(--color-plate),
    0 0 0.875rem var(--color-ok),
    inset 0 0 0.5rem var(--color-ok);
}

.control-gauges {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 7.5rem));
  gap: 0.5rem 0.75rem;
}

/* The alarm lamps, each with its name plate, in rows across the panel */
.control-alarms {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
  gap: 0.5rem 0.75rem;
  --lamp-size: 1.25rem;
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
      'status';
    grid-template-columns: minmax(0, 1fr);
  }

  .control-sonar-layout {
    grid-template-columns: minmax(0, 15rem) auto;
    align-items: center;
    justify-content: center;
    gap: 1.25rem;
  }

  .control-gauges {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .control-alarms {
    grid-template-columns: repeat(auto-fill, minmax(7rem, 1fr));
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
