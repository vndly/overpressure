<!-- The mission: the room strip on top, the room the player stands in below, and the pause and end overlays -->
<script setup lang="ts">
import {computed, defineAsyncComponent, markRaw, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch, type Component} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {SoundBoard} from '@/audio/sound_board'
import MissionReport from '@/components/hud/mission_report.vue'
import RoomStrip from '@/components/hud/room_strip.vue'
import Bulkhead from '@/components/rooms/bulkhead.vue'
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

const ALARM_GAP_MS = 1500 // the alarm bell rings at most this often
const SHAKE_MS = 450 // how long the room shakes after a hit

/** The dev drawer, loaded only on the dev server so the production build leaves it out */
const DevPanel = import.meta.env.DEV ? defineAsyncComponent(() => import('@/components/dev/dev_panel.vue')) : null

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
const devOpen = ref(false) // whether the dev drawer is open; only the dev server has one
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

// A mission that ends while paused (the dev drawer can end it) closes the Paused dialog, so the report is the only one
watch(() => mission.value.outcome, (outcome) => {
  if (outcome !== null) {
    paused.value = false
  }
})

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
 * Opens or shuts the dev drawer; does nothing outside the dev server.
 */
function toggleDev(): void {
  if (DevPanel !== null) {
    devOpen.value = !devOpen.value
  }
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
 * Keyboard shortcuts: 1–6 walk to a room, P or Escape pauses, M mutes, and on the dev server ` (backtick)
 * opens or shuts the dev drawer.
 * @param event The key press.
 */
function onKeydown(event: KeyboardEvent): void {
  sound.unlock()
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
    return
  }
  const room = ROOMS_BOW_TO_STERN[Number(event.key) - 1]
  if (/^[1-6]$/.test(event.key) && room !== undefined && !paused.value) {
    mission.value.walkTo(room)
  } else if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') {
    togglePause()
  } else if (event.key === 'm' || event.key === 'M') {
    toggleMute()
  } else if (event.key === '`') {
    toggleDev()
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
 * Pauses when the tab goes into the background, except on the dev server, which opens no Paused dialog: the
 * browser stops the frames while the tab is hidden, so the mission waits there and goes on when the tab is back.
 */
function onVisibilityChange(): void {
  if (document.hidden && mission.value.outcome === null && !import.meta.env.DEV) {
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
      @toggle-dev="toggleDev"
    />
    <main class="game-room" :class="{'is-shaking': shaking}" :inert="covered">
      <Bulkhead class="game-room-bulkhead" />
      <div class="game-room-view">
        <component :is="roomScreen" v-if="roomScreen !== null" :key="`${missionNumber}-${mission.here}`" :mission="mission" />
        <div v-else class="game-corridor">
          <p class="label-plate game-corridor-plate">Walking to {{ ROOM_IN_SENTENCE[mission.crew.destination] }}</p>
        </div>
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
    <component :is="DevPanel" v-if="DevPanel !== null && devOpen" :mission="mission" @close="devOpen = false" />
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

/* The room in front of its bulkhead; the bulkhead stays put while the room scrolls, and jolts with it */
.game-room {
  position: relative;
  overflow: hidden;
  background: var(--color-background);
}

.game-room-bulkhead {
  position: absolute;
  inset: 0;
}

/* Comes after the bulkhead in the page, so it is drawn over it */
.game-room-view {
  position: relative;
  height: 100%;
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

/* Between rooms: the passageway, nothing to work */
.game-corridor {
  display: grid;
  place-content: center;
  height: 100%;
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
  font-weight: 400; /* the stencil face has one weight; a bold would be faked */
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
