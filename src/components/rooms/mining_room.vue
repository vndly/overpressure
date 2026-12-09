<!-- The mining room: the arm camera, the deposits within the arm's reach, the fuel the hold's methane burns into,
     and the cargo hold with a gauge for each resource and a button that dumps it -->
<script setup lang="ts">
import {computed} from 'vue'
import AnalogDial from '@/components/controls/analog_dial.vue'
import HoldButton from '@/components/controls/hold_button.vue'
import IndicatorLamp from '@/components/controls/indicator_lamp.vue'
import MiningCamera from '@/components/displays/mining_camera.vue'
import RoomHazards from '@/components/rooms/room_hazards.vue'
import StationPanel from '@/components/rooms/station_panel.vue'
import SystemPanel from '@/components/rooms/system_panel.vue'
import {RESOURCE_NAMES, RESOURCES, type ResourceKind} from '@/game/catalog'
import type {Deposit, HeldAction, Mission} from '@/game/mission'

const props = defineProps<{
  mission: Mission // the mission aboard
}>()

const BURN: HeldAction = {
  kind: 'burn',
}

/** A deposit in reach and the job of pulling it free */
interface Target {
  deposit: Deposit // the deposit
  action: HeldAction // holding the extract button
}

/** A resource in the hold and the job of dumping it */
interface Stowage {
  resource: ResourceKind // the resource
  name: string // what it is called on screen
  action: HeldAction // holding the dump button
}

/** The deposits within reach, each with the job of pulling it free */
const targets = computed(() => props.mission.depositsInReach.map((deposit): Target => ({
  deposit: deposit,
  action: {
    kind: 'extract',
    depositId: deposit.id,
  },
})))

/** Every resource the hold carries, cheapest first, each with the job of dumping it */
const stowages: readonly Stowage[] = RESOURCES.map((resource): Stowage => ({
  resource: resource,
  name: RESOURCE_NAMES[resource],
  action: {
    kind: 'dump',
    resource: resource,
  },
}))

/**
 * Why a dump button is dead, to say under it, or null. An empty hold goes unsaid: the gauge above already reads 0.
 * @param stowage The resource and the job of dumping it.
 */
function dumpNote(stowage: Stowage): string | null {
  return props.mission.cargo.units[stowage.resource] > 0 ? props.mission.blocker(stowage.action) : null
}

/** Why the burn button is dead, to say under it, or null. An empty hold goes unsaid: the methane gauge already reads 0 */
const burnNote = computed(() => props.mission.cargo.units.methane > 0 ? props.mission.blocker(BURN) : null)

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
    <SystemPanel
      :mission="mission"
      system="miningArm"
      title="Robotic arm"
      class="mining-arm"
      :dark="!mission.isPowered('miningArm')"
    >
      <MiningCamera :mission="mission" />
      <div class="mining-status">
        <IndicatorLamp :state="mission.isPowered('miningArm') && mission.steady ? 'on' : 'off'" color="green" label="Steady" />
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
    </SystemPanel>
    <SystemPanel
      :mission="mission"
      system="holdFuelGauge"
      title="Fuel"
      class="mining-fuel"
      :dark="!mission.isPowered('holdFuelGauge')"
      hand-controls
    >
      <div class="mining-fuel-layout">
        <AnalogDial
          :value="mission.isPowered('holdFuelGauge') ? mission.reactor.fuel : 0"
          :min="0"
          :max="mission.balance.fuelCapacity"
          label="Fuel"
          :danger-below="mission.balance.fuelWarning"
        />
        <div class="mining-burn">
          <HoldButton
            label="Burn methane"
            :disabled="mission.blocker(BURN) !== null"
            :lit="mission.isHolding(BURN)"
            @hold-start="mission.hold(BURN)"
            @hold-end="mission.release()"
          />
          <p v-if="burnNote !== null" class="room-note">{{ burnNote }}</p>
        </div>
      </div>
    </SystemPanel>
    <StationPanel title="Cargo hold" class="mining-cargo">
      <div class="mining-cargo-layout">
        <AnalogDial
          class="mining-load"
          :value="mission.cargo.mass"
          :min="0"
          :max="mission.balance.cargoCapacity"
          label="Load"
          unit="t"
          :danger-above="mission.balance.cargoCapacity * (1 - mission.balance.cargoWarningShare)"
          :divisions="6"
        />
        <ul class="mining-stowages">
          <li v-for="stowage in stowages" :key="stowage.resource" class="mining-stowage">
            <AnalogDial
              class="mining-stowage-dial"
              :value="mission.cargo.massOf(stowage.resource)"
              :min="0"
              :max="mission.balance.cargoCapacity"
              :label="stowage.name"
              unit="t"
              :danger-above="mission.balance.cargoCapacity * (1 - mission.balance.cargoWarningShare)"
              :divisions="6"
            />
            <HoldButton
              :label="`Dump ${stowage.name.toLowerCase()}`"
              plate="Dump"
              :disabled="mission.blocker(stowage.action) !== null"
              :lit="mission.isHolding(stowage.action)"
              @hold-start="mission.hold(stowage.action)"
              @hold-end="mission.release()"
            />
            <p v-if="dumpNote(stowage) !== null" class="room-note">{{ dumpNote(stowage) }}</p>
          </li>
        </ul>
      </div>
    </StationPanel>
  </div>
</template>

<style scoped>
.mining-room {
  grid-template-areas:
    'hazards hazards'
    'arm cargo'
    'fuel cargo';
  grid-template-columns: minmax(28rem, 52rem) minmax(22rem, 28rem);
  justify-content: center;
}

.mining-arm {
  grid-area: arm;
}

.mining-fuel {
  grid-area: fuel;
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

/* The fuel gauge beside the burn button */
.mining-fuel-layout {
  display: grid;
  grid-template-columns: minmax(0, 9rem) 7rem;
  align-items: center;
  justify-content: center;
  gap: 2rem;
}

/* The burn button, with why it is dead under it */
.mining-burn {
  display: grid;
  gap: 0.25rem;
}

/* The load over a gauge for each resource, each over the button that dumps it */
.mining-cargo-layout {
  display: grid;
  justify-items: center;
  gap: 1.25rem;
}

.mining-load {
  width: 9rem;
}

/* Three gauges to a row, a shorter last row centred under the ones above */
.mining-stowages {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1rem 0.75rem;
  width: 100%;
}

.mining-stowage {
  display: grid;
  flex: 0 0 calc((100% - 1.5rem) / 3);
  min-width: 0;
  justify-items: center;
  align-content: start;
  gap: 0.5rem;
  --hold-button-size: 3rem;
}

.mining-stowage-dial {
  width: 6.5rem;
}

.mining-stowage .room-note {
  text-align: center;
}

/* Narrow screens: camera, fuel, then the hold, its gauges as many to a row as fit */
@media (max-width: 64rem) {
  .mining-room {
    grid-template-areas:
      'hazards'
      'arm'
      'fuel'
      'cargo';
    grid-template-columns: minmax(0, 1fr);
  }

  .mining-stowage {
    flex-basis: 6.5rem;
  }
}

/* Phones: smaller gauges, three to a row */
@media (max-width: 30rem) {
  .mining-target {
    width: 6rem;
  }

  .mining-fuel-layout {
    grid-template-columns: minmax(0, 8rem) 6.5rem;
    gap: 1rem;
  }

  .mining-load {
    width: 8rem;
  }

  .mining-stowages {
    gap: 0.75rem 0.375rem;
  }

  .mining-stowage {
    flex-basis: calc((100% - 0.75rem) / 3);
  }

  .mining-stowage-dial {
    width: 5.5rem;
  }

  .mining-stowage {
    --hold-button-size: 2.75rem;
  }
}
</style>
