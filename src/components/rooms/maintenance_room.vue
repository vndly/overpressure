<!-- Maintenance: the oxygen generator and the hydraulic pump -->
<script setup lang="ts">
import AnalogDial from '@/components/controls/analog_dial.vue'
import HoldButton from '@/components/controls/hold_button.vue'
import BreakerPanel from '@/components/rooms/breaker_panel.vue'
import RoomHazards from '@/components/rooms/room_hazards.vue'
import StationPanel from '@/components/rooms/station_panel.vue'
import type {HeldAction, Mission} from '@/game/mission'

defineProps<{
  mission: Mission // the mission aboard
}>()

const OXYGEN: HeldAction = {
  kind: 'oxygen',
}
const HYDRAULICS: HeldAction = {
  kind: 'hydraulics',
}
</script>

<template>
  <div class="room maintenance-room">
    <RoomHazards :mission="mission" room="maintenance" class="room-hazards-area" />
    <StationPanel title="Oxygen generator" class="maintenance-oxygen" :dark="!mission.isPowered('oxygenGenerator')">
      <div class="maintenance-pair">
        <AnalogDial
          :value="mission.oxygen.level"
          :min="0"
          :max="100"
          label="Oxygen"
          unit="%"
          :danger-below="mission.balance.oxygenWarning"
        />
        <div class="maintenance-button">
          <HoldButton
            label="Hold to make oxygen"
            :disabled="mission.blocker(OXYGEN) !== null"
            :lit="mission.isHolding(OXYGEN)"
            @hold-start="mission.hold(OXYGEN)"
            @hold-end="mission.release()"
          />
        </div>
      </div>
      <p class="room-note">
        Draw {{ mission.oxygen.generatorDraw.toFixed(1) }} a second
      </p>
    </StationPanel>
    <StationPanel title="Hydraulic pump" class="maintenance-hydraulics" :dark="!mission.isPowered('hydraulicPump')">
      <div class="maintenance-pair">
        <AnalogDial
          :value="mission.hydraulics.pressure"
          :min="0"
          :max="100"
          label="Hydraulic pressure"
          unit="%"
          :danger-below="mission.balance.hydraulicsSlowBelow"
        />
        <div class="maintenance-button">
          <HoldButton
            label="Hold to pump"
            :disabled="mission.blocker(HYDRAULICS) !== null"
            :lit="mission.isHolding(HYDRAULICS)"
            @hold-start="mission.hold(HYDRAULICS)"
            @hold-end="mission.release()"
          />
        </div>
      </div>
    </StationPanel>
    <BreakerPanel :mission="mission" room="maintenance" class="room-breakers-area" />
  </div>
</template>

<style scoped>
.maintenance-room {
  grid-template-areas:
    'hazards hazards hazards'
    'oxygen hydraulics breakers';
  grid-template-columns: repeat(2, minmax(20rem, 1fr)) minmax(12rem, 15rem);
}

.maintenance-oxygen {
  grid-area: oxygen;
}

.maintenance-hydraulics {
  grid-area: hydraulics;
}

.maintenance-pair {
  display: grid;
  grid-template-columns: minmax(0, 15rem) 9rem;
  align-items: center;
  justify-content: center;
  gap: 1.5rem;
}

.maintenance-room .room-note {
  color: var(--color-engraving);
  opacity: 0.8;
}

/* Narrow screens: the generator over the pump */
@media (max-width: 64rem) {
  .maintenance-room {
    grid-template-areas:
      'hazards'
      'oxygen'
      'hydraulics'
      'breakers';
    grid-template-columns: minmax(0, 1fr);
  }
}

/* Phones: dial and button share the width */
@media (max-width: 30rem) {
  .maintenance-pair {
    grid-template-columns: minmax(0, 9rem) 8.5rem;
    gap: 0.75rem;
  }
}
</style>
