<!-- The mission: the room strip on top, the room the player stands in below, and the pause and end overlays -->
<script setup lang="ts">
import {computed, markRaw, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch, type Component} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {SoundBoard} from '@/audio/sound_board'
import MissionReport from '@/components/hud/mission_report.vue'
import RoomStrip from '@/components/hud/room_strip.vue'
import ControlRoom from '@/components/rooms/control_room.vue'
import DamageControl from '@/components/rooms/damage_control.vue'
import EngineRoom from '@/components/rooms/engine_room.vue'
import MaintenanceRoom from '@/components/rooms/maintenance_room.vue'
import MiningRoom from '@/components/rooms/mining_room.vue'
import PilotStation from '@/components/rooms/pilot_station.vue'
import {ROOM_IN_SENTENCE, ROOMS_BOW_TO_STERN, type RoomId} from '@/game/catalog'
import {crewSizeFromQuery} from '@/game/crew_query'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission} from '@/game/mission'

const route = useRoute()
const router = useRouter()
const crewSize = crewSizeFromQuery(route.query.crew)

/** The screen of each room */
const ROOM_SCREENS: Record<RoomId, Component> = {
  pilot: PilotStation,
  control: ControlRoom,
  mining: MiningRoom,
  damage: DamageControl,
  maintenance: MaintenanceRoom,
  engine: EngineRoom,
}

/** Rooms in the order the strip numbers them: stern first */
const STRIP_ORDER = [...ROOMS_BOW_TO_STERN].reverse()

const ALARM_GAP_MS = 1500 // the alarm bell rings at most this often
const SHAKE_MS = 450 // how long the room shakes after a hit

/**
 * A new mission with a fresh seed, made reactive so the rooms follow it.
 */
function newMission(): Mission {
  const mission = new Mission({
    layout: KESTREL_TRENCH,
    crewSize: crewSize,
    seed: Math.floor(Math.random() * 1_000_000_000),
  })
  markRaw(mission.map)
  return reactive(mission) as Mission
}

const mission = shallowRef(newMission())
const missionNumber = ref(1) // counts restarts, so a new mission remounts the room and clears its plotted track
const paused = ref(false)
const muted = ref(false)
const shaking = ref(false)
const sound = new SoundBoard()
let frame = 0 // the pending animation frame
let lastFrameAt = 0 // when the last frame ran, in milliseconds
let unsimulated = 0 // seconds of real time not yet simulated
let shakeTimer = 0 // ends the current shake
let lastAlarmAt = -Infinity // when the alarm bell last rang
let knownEmergencies = new Set<string>() // emergency messages already announced

const resumeButton = ref<HTMLButtonElement | null>(null)

/** Whether a dialog covers the game, so nothing behind it can be reached */
const covered = computed(() => paused.value || mission.value.outcome !== null)

// Opening the Paused dialog moves the keyboard to its Resume button
watch(paused, async (isPaused) => {
  if (isPaused) {
    await nextTick()
    resumeButton.value?.focus()
  }
})

/** The screen of the room the player stands in, or null while walking */
const roomScreen = computed(() => {
  const here = mission.value.here
  return here === null ? null : ROOM_SCREENS[here]
})

/**
 * Advances the simulation by the real time passed, then turns its events into sound and shaking.
 * @param now The frame's timestamp in milliseconds.
 */
function tick(now: number): void {
  const elapsed = Math.min(0.25, (now - lastFrameAt) / 1000)
  lastFrameAt = now
  const current = mission.value
  if (!paused.value && current.outcome === null) {
    unsimulated += elapsed
    while (unsimulated >= Mission.STEP_SECONDS) {
      current.step(Mission.STEP_SECONDS)
      unsimulated -= Mission.STEP_SECONDS
    }
  }
  for (const event of current.takeEvents()) {
    sound.play(event)
    if (event.kind === 'collision' || event.kind === 'mine' || event.kind === 'burst') {
      shake()
    }
  }
  if (!paused.value && current.outcome === null) {
    sound.creak(current.depthState)
    announceEmergencies(current, now)
  }
  frame = requestAnimationFrame(tick)
}

/**
 * Rings the alarm bell when an emergency appears that wasn't there before. Depth is left to the hull's
 * creaking, which would otherwise ring the bell over and over while the boat hovers near its limit.
 * @param current The running mission.
 * @param now The frame's timestamp in milliseconds.
 */
function announceEmergencies(current: Mission, now: number): void {
  const messages = new Set(current.emergencies.filter((emergency) => emergency.kind !== 'depth').map((emergency) => emergency.message))
  const fresh = [...messages].some((message) => !knownEmergencies.has(message))
  knownEmergencies = messages
  if (fresh && now - lastAlarmAt >= ALARM_GAP_MS) {
    lastAlarmAt = now
    sound.alarm()
  }
}

/**
 * Shakes the room for a moment.
 */
function shake(): void {
  shaking.value = false
  window.clearTimeout(shakeTimer)
  requestAnimationFrame(() => {
    shaking.value = true
    shakeTimer = window.setTimeout(() => {
      shaking.value = false
    }, SHAKE_MS)
  })
}

/**
 * Pauses or resumes the mission.
 */
function togglePause(): void {
  if (mission.value.outcome === null) {
    mission.value.release()
    paused.value = !paused.value
  }
}

/**
 * Turns sound off or on.
 */
function toggleMute(): void {
  muted.value = !muted.value
  sound.muted = muted.value
}

/**
 * Starts the mission over.
 */
function playAgain(): void {
  mission.value = newMission()
  missionNumber.value += 1
  paused.value = false
  knownEmergencies = new Set()
}

/**
 * Leaves for the start screen.
 */
function leave(): void {
  void router.push({
    name: 'home',
    query: route.query,
  })
}

/**
 * Keyboard shortcuts: 1–6 walk to a room, P or Escape pauses, M mutes.
 * @param event The key press.
 */
function onKeydown(event: KeyboardEvent): void {
  sound.unlock()
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
    return
  }
  const room = STRIP_ORDER[Number(event.key) - 1]
  if (/^[1-6]$/.test(event.key) && room !== undefined && !paused.value) {
    mission.value.walkTo(room)
  } else if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') {
    togglePause()
  } else if (event.key === 'm' || event.key === 'M') {
    toggleMute()
  }
}

/**
 * Lets sound start on the first click or tap, as browsers require a gesture: a mouse counts on press,
 * a finger only on release.
 */
function onPointerGesture(): void {
  sound.unlock()
}

/**
 * Pauses when the tab goes into the background.
 */
function onVisibilityChange(): void {
  if (document.hidden && mission.value.outcome === null) {
    mission.value.release()
    paused.value = true
  }
}

onMounted(() => {
  lastFrameAt = performance.now()
  frame = requestAnimationFrame(tick)
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('pointerdown', onPointerGesture)
  window.addEventListener('pointerup', onPointerGesture)
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  window.clearTimeout(shakeTimer)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('pointerdown', onPointerGesture)
  window.removeEventListener('pointerup', onPointerGesture)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  sound.close()
})
</script>

<template>
  <div class="game-screen">
    <RoomStrip
      :mission="mission"
      :muted="muted"
      :inert="covered"
      @pause="togglePause"
      @toggle-mute="toggleMute"
    />
    <main class="game-room" :class="{'is-shaking': shaking}" :inert="covered">
      <component :is="roomScreen" v-if="roomScreen !== null" :key="`${missionNumber}-${mission.here}`" :mission="mission" />
      <div v-else class="game-corridor">
        <div class="game-corridor-hatch" aria-hidden="true"></div>
        <p class="label-plate game-corridor-plate">Walking to {{ ROOM_IN_SENTENCE[mission.crew.destination] }}</p>
      </div>
    </main>
    <div v-if="paused" class="game-overlay" role="dialog" aria-modal="true" aria-labelledby="game-paused-title">
      <div class="game-overlay-card">
        <h2 id="game-paused-title" class="game-overlay-title">Paused</h2>
        <div class="game-overlay-actions">
          <button ref="resumeButton" type="button" class="game-overlay-button" @click="togglePause">Resume</button>
          <button type="button" class="game-overlay-button is-quiet" @click="leave">Leave the mission</button>
        </div>
      </div>
    </div>
    <MissionReport
      v-if="mission.outcome !== null"
      :mission="mission"
      :outcome="mission.outcome"
      @play-again="playAgain"
      @leave="leave"
    />
  </div>
</template>

<style scoped>
.game-screen {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  height: 100%;
  height: 100dvh;
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
}

/* Taps on buttons act at once, without waiting to see if they are a double-tap zoom */
.game-screen button {
  touch-action: manipulation;
}

/* The bulkhead behind the consoles: steel plates with their seams showing */
.game-room {
  background:
    linear-gradient(90deg, var(--color-plate) 1px, transparent 1px) 0 0 / 16rem 100%,
    linear-gradient(var(--color-plate) 1px, transparent 1px) 0 0 / 100% 12rem,
    var(--color-background);
  overflow: auto;
}

/* A hit against the hull jolts the whole room */
.game-room.is-shaking {
  animation: game-shake 0.45s linear;
}

@keyframes game-shake {
  0%,
  100% {
    transform: translate(0, 0);
  }

  20% {
    transform: translate(-0.375rem, 0.25rem);
  }

  40% {
    transform: translate(0.375rem, -0.25rem);
  }

  60% {
    transform: translate(-0.25rem, -0.125rem);
  }

  80% {
    transform: translate(0.25rem, 0.125rem);
  }
}

/* Between rooms: the passageway and its watertight hatch, nothing to work */
.game-corridor {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 1.5rem;
  height: 100%;
}

/* A round hatch in the bulkhead, its locking wheel in the middle */
.game-corridor-hatch {
  width: min(14rem, 60vw);
  aspect-ratio: 1;
  border: 1.25rem solid var(--color-panel);
  border-radius: 50%;
  background:
    radial-gradient(circle, var(--color-brass) 0 1.25rem, transparent 1.3rem),
    radial-gradient(circle, transparent 0 3.25rem, var(--color-brass) 3.3rem 3.75rem, transparent 3.8rem),
    var(--color-panel-shadow);
  box-shadow: inset 0 0 0 0.25rem var(--color-plate), 0 0 0 0.25rem var(--color-plate);
}

.game-corridor-plate {
  font-size: 1.125rem;
}

.game-overlay {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: var(--color-scrim);
}

.game-overlay-card {
  display: grid;
  gap: 1.25rem;
  padding: 1.75rem 2rem;
  border-radius: 0.5rem;
  background: var(--color-dial);
  color: var(--color-ink);
}

.game-overlay-title {
  font-family: var(--font-display);
  font-size: 2.25rem;
  line-height: 1.1;
}

.game-overlay-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.game-overlay-button {
  padding: 0.625rem 1.25rem;
  border: 0.1875rem solid var(--color-brass);
  border-radius: 0.375rem;
  background: var(--color-bakelite);
  color: var(--color-engraving);
  font-family: var(--font-label);
  font-size: 1rem;
  cursor: pointer;
}

.game-overlay-button.is-quiet {
  border-color: var(--color-ink);
  background: transparent;
  color: var(--color-ink);
}
</style>
