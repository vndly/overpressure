<!-- The pilot station in the bow: the helm's levers and the speed, heading and depth gauges. No view of the chart. -->
<script setup lang="ts">
import {computed} from 'vue'
import AnalogDial from '@/components/controls/analog_dial.vue'
import ControlLever from '@/components/controls/control_lever.vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import BreakerPanel from '@/components/rooms/breaker_panel.vue'
import RoomHazards from '@/components/rooms/room_hazards.vue'
import StationPanel from '@/components/rooms/station_panel.vue'
import type {Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission aboard
}>()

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

/** Dive lever marks: pushing the lever down dives */
const DIVE_MARKS = [
  {
    value: 1,
    label: 'Rise',
  },
  {
    value: 0,
    label: 'Level',
  },
  {
    value: -1,
    label: 'Dive',
  },
]
</script>

<template>
  <div class="room pilot-station">
    <RoomHazards :mission="mission" room="pilot" class="room-hazards-area" />
    <StationPanel title="Helm" class="pilot-helm" :dark="!mission.isPowered('helm')">
      <div class="pilot-levers">
        <div class="pilot-lever">
          <ControlLever
            :model-value="mission.helm.thrust"
            label="Thrust"
            :marks="THRUST_MARKS"
            :actual="mission.helm.actualThrust"
            @update:model-value="mission.setThrust($event)"
          />
        </div>
        <div class="pilot-lever">
          <ControlLever
            :model-value="-mission.helm.dive"
            label="Dive planes"
            :marks="DIVE_MARKS"
            :actual="-mission.helm.actualDive"
            @update:model-value="mission.setDive(-$event)"
          />
        </div>
      </div>
      <p v-if="mission.hydraulics.leverRate < 1" class="room-note">
        {{ mission.hydraulics.leverRate === 0 ? 'No hydraulic pressure: the levers are stuck' : 'Low hydraulic pressure: the levers are slow' }}
      </p>
    </StationPanel>
    <StationPanel title="Pilot gauges" class="pilot-gauges-panel" :dark="!gaugesLive">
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
          :value="gaugesLive ? mission.body.heading : 0"
          :min="-90"
          :max="90"
          label="Heading"
          unit="° down"
          :divisions="6"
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
    </StationPanel>
    <BreakerPanel :mission="mission" room="pilot" class="room-breakers-area" />
  </div>
</template>

<style scoped>
.pilot-station {
  grid-template-areas:
    'hazards hazards hazards'
    'helm gauges breakers';
  grid-template-columns: minmax(16rem, 1fr) minmax(26rem, 2fr) minmax(12rem, 16rem);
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

.pilot-depth-lamp {
  align-self: center;
}

/* Narrow screens: helm over gauges over breakers */
@media (max-width: 64rem) {
  .pilot-station {
    grid-template-areas:
      'hazards'
      'helm'
      'gauges'
      'breakers';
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
