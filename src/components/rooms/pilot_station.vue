<!-- The pilot station: the helm's thrust and ballast levers and the speed, buoyancy and depth gauges. No view of the chart. -->
<script setup lang="ts">
import {computed} from 'vue'
import AnalogDial from '@/components/controls/analog_dial.vue'
import ControlLever from '@/components/controls/control_lever.vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import CrewPin from '@/components/crew/crew_pin.vue'
import {useCrewmates} from '@/components/crew/crewmates'
import RoomHazards from '@/components/rooms/room_hazards.vue'
import SystemPanel from '@/components/rooms/system_panel.vue'
import type {Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission aboard
}>()

const {
  toucher,
} = useCrewmates(() => props.mission) // whose hand last worked each lever, wheel and switch, shown on it a moment

/** Whether the gauges have power */
const gaugesLive = computed(() => props.mission.isPowered('pilotPanel'))

/** The depth gauge's warning lamp */
const depthLamp = computed(() => {
  switch (props.mission.depthState) {
    case 'below':
      return 'blink'
    case 'near':
      return 'on'
    default:
      return 'off'
  }
})

/** The helm's Hydraulics lamp: dark at full pressure, amber while low pressure slows the levers, flashing red while
 * none sticks them; out while the helm has no power */
const hydraulicsLamp = computed(() => {
  const rate = props.mission.hydraulics.leverRate
  if (!props.mission.isPowered('helm') || rate >= 1) {
    return {
      state: 'off',
      color: 'amber',
    } as const
  }
  return rate === 0
    ? {
      state: 'blink',
      color: 'red',
    } as const
    : {
      state: 'on',
      color: 'amber',
    } as const
})

/** Thrust lever marks */
const THRUST_MARKS = [
  {
    value: 1,
    label: 'Ahead',
  },
  {
    value: 0,
    label: 'Stop',
  },
  {
    value: -1,
    label: 'Astern',
  },
]

/** Ballast lever marks: the lever reads how empty the tanks are, so pushing it down floods them */
const BALLAST_MARKS = [
  {
    value: 1,
    label: 'Empty',
  },
  {
    value: 0,
    label: 'Full',
  },
]

// One arrow-key press moves the ballast lever by this share of the tanks: fine enough to trim the boat
const BALLAST_STEP = 0.02
</script>

<template>
  <div class="room pilot-station">
    <RoomHazards :mission="mission" room="pilot" class="room-hazards-area" />
    <SystemPanel
      :mission="mission"
      system="helm"
      title="Helm"
      class="pilot-helm"
      :dark="!mission.isPowered('helm')"
      hand-controls
    >
      <div class="pilot-levers">
        <div class="pilot-lever crew-pin-host">
          <ControlLever
            :model-value="mission.helm.thrust"
            label="Thrust"
            :marks="THRUST_MARKS"
            :actual="mission.helm.actualThrust"
            @update:model-value="mission.setThrust($event)"
          />
          <CrewPin :crewmate="toucher('thrust')" />
        </div>
        <div class="pilot-lever crew-pin-host">
          <ControlLever
            :model-value="1 - mission.helm.ballast"
            label="Ballast"
            :min="0"
            :max="1"
            :step="BALLAST_STEP"
            :marks="BALLAST_MARKS"
            :actual="1 - mission.helm.actualBallast"
            @update:model-value="mission.setBallast(1 - $event)"
          />
          <CrewPin :crewmate="toucher('ballast')" />
        </div>
      </div>
      <IndicatorLamp class="pilot-hydraulics-lamp" v-bind="hydraulicsLamp" label="Hydraulics" />
    </SystemPanel>
    <SystemPanel
      :mission="mission"
      system="pilotPanel"
      title="Indicators"
      class="pilot-gauges-panel"
      :dark="!gaugesLive"
    >
      <div class="pilot-gauges">
        <AnalogDial
          :value="gaugesLive ? mission.body.speed : 0"
          :min="0"
          :max="8"
          label="Speed"
          unit="m/s"
          :divisions="4"
        />
        <AnalogDial
          :value="gaugesLive ? mission.weights.imbalance : 0"
          :min="-40"
          :max="40"
          label="Buoyancy"
          unit="t"
          :divisions="4"
        />
        <AnalogDial
          :value="gaugesLive ? mission.body.depth : 0"
          :min="0"
          :max="600"
          label="Depth"
          unit="m"
          :danger-above="mission.balance.depthLimit"
          :divisions="6"
        />
      </div>
      <IndicatorLamp class="pilot-depth-lamp" :state="gaugesLive ? depthLamp : 'off'" color="red" label="Depth limit" />
    </SystemPanel>
  </div>
</template>

<style scoped>
.pilot-station {
  grid-template-areas:
    'hazards hazards'
    'helm gauges';
  grid-template-columns: minmax(16rem, 1fr) minmax(26rem, 2fr);
}

.pilot-helm {
  grid-area: helm;
}

.pilot-gauges-panel {
  grid-area: gauges;
}

.pilot-levers {
  display: flex;
  justify-content: center;
  gap: 2rem;
}

.pilot-lever {
  width: 11rem;
}

.pilot-gauges {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 15rem));
  justify-content: center;
  gap: 1.25rem;
}

.pilot-hydraulics-lamp {
  align-self: center;
}

.pilot-depth-lamp {
  align-self: center;
}

/* Narrow screens: helm over gauges */
@media (max-width: 64rem) {
  .pilot-station {
    grid-template-areas:
      'hazards'
      'helm'
      'gauges';
    grid-template-columns: minmax(0, 1fr);
  }

  .pilot-gauges {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem;
  }
}

/* Phones: slimmer levers so both fit side by side with room to grip */
@media (max-width: 30rem) {
  .pilot-levers {
    gap: 1rem;
  }

  .pilot-lever {
    width: 6.25rem;
  }
}
</style>
