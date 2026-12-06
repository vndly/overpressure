<!-- The mining room: the arm camera, the deposits within the arm's reach, and the cargo hold -->
<script setup lang="ts">
import {computed} from 'vue'
import AnalogDial from '@/components/controls/analog_dial.vue'
import HoldButton from '@/components/controls/hold_button.vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import MiningCamera from '@/components/displays/mining_camera.vue'
import BreakerPanel from '@/components/rooms/breaker_panel.vue'
import RoomHazards from '@/components/rooms/room_hazards.vue'
import StationPanel from '@/components/rooms/station_panel.vue'
import {RESOURCE_BALANCE} from '@/game/balance'
import {RESOURCE_NAMES, RESOURCES} from '@/game/catalog'
import type {Deposit, HeldAction, Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission aboard
}>()

/** A deposit in reach and the job of pulling it free */
interface Target {
  deposit: Deposit // the deposit
  action: HeldAction // holding the extract button
}

/** The deposits within reach, each with the job of pulling it free */
const targets = computed(() => props.mission.depositsInReach.map((deposit): Target => ({
  deposit: deposit,
  action: {
    kind: 'extract',
    depositId: deposit.id,
  },
})))

/** Why the arm can't work at all right now, before any deposit is picked */
const armBlocker = computed(() => {
  const mission = props.mission
  if (!mission.isPowered('miningArm')) {
    return mission.breakers.isOn('miningArm') ? 'No power: the battery is flat' : 'Robotic arm breaker tripped'
  }
  if (targets.value.length === 0) {
    return 'Nothing within reach of the arm'
  }
  return null
})
</script>

<template>
  <div class="room mining-room">
    <RoomHazards :mission="mission" room="mining" class="room-hazards-area" />
    <StationPanel title="Robotic arm" class="mining-arm" :dark="!mission.isPowered('miningArm')">
      <MiningCamera :mission="mission" />
      <div class="mining-status">
        <IndicatorLamp :state="mission.steady ? 'on' : 'off'" color="green" label="Steady" />
        <p v-if="armBlocker !== null" class="room-note">{{ armBlocker }}</p>
      </div>
      <ul v-if="targets.length > 0" class="mining-targets">
        <li v-for="target in targets" :key="target.deposit.id" class="mining-target">
          <HoldButton
            :label="`Extract ${RESOURCE_NAMES[target.deposit.resource].toLowerCase()}`"
            :disabled="mission.blocker(target.action) !== null"
            :lit="mission.isHolding(target.action)"
            @hold-start="mission.hold(target.action)"
            @hold-end="mission.release()"
          />
          <p v-if="mission.blocker(target.action) !== null" class="room-note">{{ mission.blocker(target.action) }}</p>
        </li>
      </ul>
    </StationPanel>
    <StationPanel title="Cargo hold" class="mining-cargo">
      <div class="mining-cargo-layout">
        <AnalogDial
          class="mining-dial"
          :value="mission.cargo.mass"
          :min="0"
          :max="mission.balance.cargoCapacity"
          label="Load"
          unit="t"
          :danger-above="mission.balance.cargoCapacity * 0.9"
          :divisions="6"
        />
        <table class="mining-manifest">
          <thead>
            <tr>
              <th scope="col">Resource</th>
              <th scope="col">Units</th>
              <th scope="col">Worth</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="resource in RESOURCES" :key="resource">
              <th scope="row">{{ RESOURCE_NAMES[resource] }}</th>
              <td>{{ mission.cargo.units[resource] }}</td>
              <td>${{ mission.cargo.units[resource] * RESOURCE_BALANCE[resource].value }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td></td>
              <td>${{ mission.cargo.value }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </StationPanel>
    <BreakerPanel :mission="mission" room="mining" class="room-breakers-area" />
  </div>
</template>

<style scoped>
.mining-room {
  grid-template-areas:
    'hazards hazards hazards'
    'arm cargo breakers';
  grid-template-columns: minmax(28rem, 52rem) minmax(14rem, 18rem) minmax(12rem, 15rem);
}

.mining-arm {
  grid-area: arm;
}

.mining-cargo {
  grid-area: cargo;
}

.mining-status {
  display: flex;
  align-items: center;
  gap: 1rem;
  --lamp-size: 1.25rem;
}

.mining-targets {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}

.mining-target {
  display: grid;
  gap: 0.25rem;
  width: 7.5rem;
}

.mining-dial {
  width: 11rem;
  justify-self: center;
}

/* The manifest, typed on a card under the dial */
.mining-manifest {
  border-collapse: collapse;
  background: var(--color-dial);
  color: var(--color-ink);
  font-family: var(--font-label);
  font-size: 0.9375rem;
}

.mining-manifest th,
.mining-manifest td {
  padding: 0.25rem 0.5rem;
  text-align: left;
}

.mining-manifest td {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.mining-manifest thead th {
  border-bottom: 1px solid var(--color-ink);
  font-weight: 400;
}

.mining-manifest thead th + th {
  text-align: right;
}

.mining-manifest tfoot th,
.mining-manifest tfoot td {
  border-top: 1px solid var(--color-ink);
  font-weight: 700;
}

.mining-cargo-layout {
  display: grid;
  gap: 0.75rem;
}

/* Narrow screens: camera, then the hold with its dial beside the manifest */
@media (max-width: 64rem) {
  .mining-room {
    grid-template-areas:
      'hazards'
      'arm'
      'cargo'
      'breakers';
    grid-template-columns: minmax(0, 1fr);
  }

  .mining-cargo-layout {
    grid-template-columns: minmax(0, 11rem) minmax(0, 1fr);
    align-items: center;
  }

  .mining-dial {
    width: 100%;
  }
}

/* Phones: a smaller dial leaves the manifest its width */
@media (max-width: 30rem) {
  .mining-cargo-layout {
    grid-template-columns: minmax(0, 7rem) minmax(0, 1fr);
  }

  .mining-manifest {
    font-size: 0.875rem;
  }

  .mining-manifest th,
  .mining-manifest td {
    padding: 0.1875rem 0.375rem;
  }

  .mining-target {
    width: 6rem;
  }
}
</style>
