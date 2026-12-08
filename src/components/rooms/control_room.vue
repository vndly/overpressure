<!-- The control room: the navigator's chart, the sonar scope, the status panel with every gauge, and the alarm panel with a lamp for each alarm -->
<script setup lang="ts">
import {computed} from 'vue'
import AnalogDial from '@/components/controls/analog_dial.vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import PingButton from '@/components/controls/ping_button.vue'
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

/** Whether the alarm panel has power */
const alarmsLive = computed(() => props.mission.isPowered('alarmPanel'))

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

/** A line of the status panel's list of emergencies */
interface EmergencyLine {
  key: string // the line's own key: two leaks in one room share a message, so it counts which one this is
  message: string // what the line says
}

/** Every current emergency, one line each, while the panel has power */
const emergencyLines = computed<EmergencyLine[]>(() => {
  const seen = new Map<string, number>()
  return (panelLive.value ? props.mission.emergencies : []).map((emergency) => {
    const count = (seen.get(emergency.message) ?? 0) + 1
    seen.set(emergency.message, count)
    return {
      key: `${emergency.message} ${count}`,
      message: emergency.message,
    }
  })
})

/** The worst severity now sounding for each kind of emergency, while the alarm panel has power */
const worstByKind = computed(() => {
  const worst = new Map<EmergencyKind, EmergencySeverity>()
  for (const emergency of alarmsLive.value ? props.mission.emergencies : []) {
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
  if (!alarmsLive.value) {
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
      dangerBelow: balance.hullWarning,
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
      dangerAbove: balance.cargoCapacity * (1 - balance.cargoWarningShare),
      unit: 't',
    },
  ]
})

/** Whether the battery holds too little for a ping, though it isn't flat */
const lowCharge = computed(() => props.mission.grid.live && props.mission.grid.battery < props.mission.balance.sonarPingEnergy)

/** Whether a ping can go out now */
const canPing = computed(() => props.mission.isPowered('sonar') && props.mission.sonar.ready && !lowCharge.value)

/** The wait the ping button's lamps count through: none while no ping could follow it, so the lamps stay dark without power or charge */
const pingWait = computed(() => props.mission.isPowered('sonar') && !lowCharge.value ? props.mission.sonar.cooldown : 0)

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
      :dark="!mission.isPowered('chart')"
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
        <PingButton
          class="control-ping"
          :ready="canPing"
          :cooldown="pingWait"
          :cooldown-seconds="mission.balance.sonarCooldown"
          @press="ping"
        />
      </div>
      <p v-if="mission.isPowered('sonar') && lowCharge" class="room-note">Not enough charge to ping</p>
    </SystemPanel>
    <SystemPanel
      :mission="mission"
      system="controlPanel"
      title="Panel"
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
      <ul class="control-emergencies" aria-live="polite">
        <li v-for="line in emergencyLines" :key="line.key">{{ line.message }}</li>
      </ul>
    </SystemPanel>
    <SystemPanel
      :mission="mission"
      system="alarmPanel"
      title="Alarms"
      class="control-alarm-panel"
      :dark="!alarmsLive"
    >
      <ul class="control-alarms" aria-label="Alarms">
        <li v-for="alarm in ALARMS" :key="alarm.kind">
          <IndicatorLamp v-bind="alarmLamp(alarm.kind)" :label="alarm.label" />
        </li>
      </ul>
    </SystemPanel>
  </div>
</template>

<style scoped>
.control-room {
  grid-template-areas:
    'hazards hazards'
    'chart sonar'
    'status alarms';
  grid-template-columns: minmax(36rem, 1fr) minmax(14rem, 17rem);
}

.control-chart {
  grid-area: chart;
}

.control-sonar {
  grid-area: sonar;
}

/* The status panel's width decides how its gauges are laid out */
.control-status {
  grid-area: status;
  container-type: inline-size;
}

.control-alarm-panel {
  grid-area: alarms;
}

.control-scope {
  padding: 0.5rem;
  border-radius: 50%;
  background: var(--color-panel-shadow);
  box-shadow: inset 0 0.125rem 0.375rem var(--color-shadow), 0 1px 0 var(--color-panel-highlight);
}

/* The ping button, centred under the scope, or beside it on narrow screens */
.control-ping {
  justify-self: center;
}

.control-gauges {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 7.5rem));
  gap: 0.5rem 0.75rem;
}

/* A status panel too narrow for eight gauges with whole name plates sets them in two rows of four */
@container (max-width: 60rem) {
  .control-gauges {
    grid-template-columns: repeat(4, minmax(0, 7.5rem));
  }
}

/* The alarm lamps, each with its name plate, in two columns down the panel */
.control-alarms {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem 0.625rem;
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
  --ping-size: 6rem;
  display: grid;
  gap: 0.75rem;
}

/* Narrow screens: chart, then sonar with its scope beside the ping button, then the status and alarm panels */
@media (max-width: 64rem) {
  .control-room {
    grid-template-areas:
      'hazards'
      'chart'
      'sonar'
      'status'
      'alarms';
    grid-template-columns: minmax(0, 1fr);
  }

  .control-sonar-layout {
    --ping-size: 5.75rem;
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
    --ping-size: 5.25rem;
    grid-template-columns: minmax(0, 9.5rem) auto;
  }

  .control-gauges {
    gap: 0.25rem 0.5rem;
  }
}
</style>
