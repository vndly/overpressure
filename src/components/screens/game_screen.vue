<!-- The mission: the room strip on top, the room the player stands in below, and the pause, leave and end overlays -->
<script setup lang="ts">
import {computed, defineAsyncComponent, markRaw, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, shallowRef, useTemplateRef, watch, type Component} from 'vue'
import {onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter} from 'vue-router'
import {SoundBoard} from '@/audio/sound_board'
import {SOUND_BOARD} from '@/audio/sound_board_key'
import type {PerformanceViewHandle} from '@/components/dev/performance_view.vue'
import LoadingScreen from '@/components/hud/loading_screen.vue'
import MissionReport from '@/components/hud/mission_report.vue'
import RoomStrip from '@/components/hud/room_strip.vue'
import Bulkhead from '@/components/rooms/bulkhead.vue'
import ControlRoom from '@/components/rooms/control_room.vue'
import DamageControl from '@/components/rooms/damage_control.vue'
import EngineRoom from '@/components/rooms/engine_room.vue'
import MaintenanceRoom from '@/components/rooms/maintenance_room.vue'
import MiningRoom from '@/components/rooms/mining_room.vue'
import {paintFaster} from '@/components/rooms/panel_paint'
import {vWorn} from '@/components/rooms/part_paint'
import {whenPaintingDone} from '@/components/rooms/picture_shelf'
import PilotStation from '@/components/rooms/pilot_station.vue'
import RoomSmoke from '@/components/rooms/room_smoke.vue'
import {ROOM_IN_SENTENCE, ROOMS_BOW_TO_STERN, type RoomId} from '@/game/catalog'
import {crewSizeFromQuery} from '@/game/crew_query'
import {FrameStats} from '@/game/frame_stats'
import {MAP_LAYOUTS, mapIdFromQuery} from '@/game/map_catalog'
import {Mission} from '@/game/mission'

const route = useRoute()
const router = useRouter()
const crewSize = crewSizeFromQuery(route.query.crew)
const pausable = crewSize === 1 // only a solo player can pause: a crew can't stop the boat for one of them
const layout = MAP_LAYOUTS[mapIdFromQuery(route.query.map)] // the map the address names, Kestrel trench by default

/** The screen of each room */
const ROOM_SCREENS: Record<RoomId, Component> = {
  pilot: PilotStation,
  control: ControlRoom,
  mining: MiningRoom,
  damage: DamageControl,
  maintenance: MaintenanceRoom,
  engine: EngineRoom,
}

const ALARM_GAP_MS = 1500 // the alarm sounds at most this often
const SHAKE_MS = 450 // how long the room shakes after a hit or a creak below the depth limit
const FAINTEST_SHUDDER = 0.2 // how hard a creak just below the depth limit shakes the room, where a hit's shake is 1
const DIP_MS = 300 // how long the lights dip when the draw rises near the breaker limit
const PULSE_MS = 350 // how long the room's blur and dark edges swell on a heartbeat

/** The dev drawer, loaded only on the dev server so the production build leaves it out */
const DevPanel = import.meta.env.DEV ? defineAsyncComponent(() => import('@/components/dev/dev_panel.vue')) : null

/** The frame loop's readout, loaded only on the dev server so the production build leaves it out */
const PerformanceView = import.meta.env.DEV ? defineAsyncComponent(() => import('@/components/dev/performance_view.vue')) : null
const frameStats = import.meta.env.DEV ? new FrameStats() : null // measures the frame loop for the readout; only on the dev server
const performanceView = useTemplateRef<PerformanceViewHandle>('performanceView')

/**
 * A new mission with a fresh seed, made reactive so the rooms follow it.
 */
function newMission(): Mission {
  const mission = new Mission({
    layout: layout,
    crewSize: crewSize,
    seed: Math.floor(Math.random() * 1_000_000_000),
  })
  markRaw(mission.map)
  return reactive(mission) as Mission
}

const mission = shallowRef(newMission())
const missionNumber = ref(1) // counts restarts, so a new mission remounts the room and starts its views afresh
const paused = ref(false)
const loading = ref(true) // whether the loading screen shows: every room's wear being painted, then its bar running out, before the mission starts
const roomsReady = ref<RoomId[]>([]) // the rooms whose wear is painted, while loading
const askingToLeave = ref(false) // whether the Leave the mission? dialog is open
const devOpen = ref(false) // whether the dev drawer is open; only the dev server has one
const shaking = ref(false)
const shakeStrength = ref(1) // how hard the room shakes, where a hit's shake is 1
const dipping = ref(false) // whether the room's lights are dipping
const pulsing = ref(false) // whether the room's blur and dark edges are swelling with a heartbeat
const sound = new SoundBoard()
provide(SOUND_BOARD, sound) // the controls play their own feel under the hand on it
let frame = 0 // the pending animation frame
let lastFrameAt = 0 // when the last frame ran, in milliseconds
let unsimulated = 0 // seconds of real time not yet simulated
let shakeTimer = 0 // ends the current shake
let shakeFrame = 0 // the frame that starts the shake asked for, 0 when none is waiting
let dipTimer = 0 // ends the current dip of the lights
let dipFrame = 0 // the frame that starts the dip asked for, 0 when none is waiting
let pulseTimer = 0 // ends the current pulse of the room's blur and dark edges
let pulseFrame = 0 // the frame that starts the pulse asked for, 0 when none is waiting
let wasNearOverload = false // whether the draw was near the breaker limit on the last frame the mission ran, so the lights dip only as it rises
let lastAlarmAt = -Infinity // when the alarm last sounded
let knownEmergencies = new Set<string>() // emergencies already announced, each by its room and message
let answerLeaving: ((leave: boolean) => void) | null = null // lets the navigation waiting on the Leave the mission? dialog go on, or stops it
let loadingRun = 0 // numbers each loading, so one overtaken by a new mission or the screen going stops
let barFull = false // whether the loading screen's bar has run out to the end, this loading
let onBarFull: (() => void) | null = null // lets the loading waiting for the bar go on once it is full

const resumeButton = ref<HTMLButtonElement | null>(null)
const stayButton = ref<HTMLButtonElement | null>(null)

/** Whether a dialog or the loading screen covers the game, so nothing behind it can be reached */
const covered = computed(() => loading.value || paused.value || askingToLeave.value || mission.value.outcome !== null)

/**
 * Whether the mission waits: while loading, while paused, and while a solo player is asked whether to leave (a crew
 * can't stop)
 */
const halted = computed(() => loading.value || paused.value || (askingToLeave.value && pausable))

// A mission that ends while paused (the dev drawer can end it), or while the player is asked whether to leave, closes
// that dialog, so the report is the only one; the player stays to read it
watch(() => mission.value.outcome, (outcome) => {
  if (outcome !== null) {
    paused.value = false
    answerLeaveQuestion(false)
  }
})

// Asking whether to leave moves the keyboard to Stay
watch(askingToLeave, async (asking) => {
  if (asking) {
    await nextTick()
    stayButton.value?.focus()
  }
})

/** Whether the Paused dialog shows: while paused, unless the player is asked whether to leave */
const pausedDialogOpen = computed(() => paused.value && !askingToLeave.value)

// The Paused dialog moves the keyboard to its Resume button whenever it shows, opening again after the question too
watch(pausedDialogOpen, async (open) => {
  if (open) {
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
 * Advances the simulation by the real time passed, then turns its events into sound and shaking, and keeps the sound
 * of the held job going while it gets done.
 * @param now The frame's timestamp in milliseconds.
 */
function tick(now: number): void {
  frameStats?.recordFrame(now)
  const elapsed = Math.min(0.25, (now - lastFrameAt) / 1000)
  lastFrameAt = now
  const current = mission.value
  if (!halted.value && current.outcome === null) {
    unsimulated += elapsed
    while (unsimulated >= Mission.STEP_SECONDS) {
      const stepStart = frameStats === null ? 0 : performance.now()
      current.step(Mission.STEP_SECONDS)
      frameStats?.recordStep(performance.now() - stepStart)
      unsimulated -= Mission.STEP_SECONDS
    }
  }
  for (const event of current.takeEvents()) {
    sound.play(event)
    if (event.kind === 'collision' || event.kind === 'mine' || event.kind === 'burst') {
      shake(1)
    }
  }
  const running = !halted.value && current.outcome === null
  sound.work(running ? current.working?.kind ?? null : null, current.hydraulics.pressure / 100)
  // Short of air every sound is muffled, paused or not; the heart beats only while the mission runs
  const breathlessness = current.breathlessness
  sound.breathe(breathlessness)
  if (running) {
    if (sound.heartbeat(breathlessness)) {
      pulse()
    }
    // Below the depth limit the hull's every creak shudders the room
    if (sound.creak(current.depthState) && current.depthState === 'below') {
      shake(shudderStrength(current))
    }
    announceEmergencies(current, now)
    // The lights dip as the draw rises near the breaker limit, not on every frame it stays there
    const nearOverload = current.grid.nearOverload
    if (nearOverload && !wasNearOverload) {
      dip()
    }
    wasNearOverload = nearOverload
  }
  frame = requestAnimationFrame(tick)
}

/**
 * Sounds the alarm when an emergency appears that wasn't there before. Depth is left to the hull's
 * creaking, which would otherwise sound the alarm over and over while the boat hovers near its limit.
 * @param current The running mission.
 * @param now The frame's timestamp in milliseconds.
 */
function announceEmergencies(current: Mission, now: number): void {
  // Two rooms' systems can share a name, so their breakers' messages too: the room tells them apart
  const emergencies = new Set(current.emergencies.filter((emergency) => emergency.kind !== 'depth').map((emergency) => `${emergency.room}: ${emergency.message}`))
  const fresh = [...emergencies].some((emergency) => !knownEmergencies.has(emergency))
  knownEmergencies = emergencies
  if (fresh && now - lastAlarmAt >= ALARM_GAP_MS) {
    lastAlarmAt = now
    sound.alarm()
  }
}

/**
 * How hard a creak shakes the room below the depth limit: faintly just below it, as hard as a hit where depth opens
 * the largest seams.
 * @param current The running mission.
 */
function shudderStrength(current: Mission): number {
  const balance = current.balance
  const share = Math.min(1, Math.max(0, (current.body.depth - balance.depthLimit) / balance.depthLeakFullSizeBelow))
  return FAINTEST_SHUDDER + (1 - FAINTEST_SHUDDER) * share
}

/**
 * Shakes the room for a moment, unless a harder shake is still going.
 * @param strength How hard, where a hit's shake is 1.
 */
function shake(strength: number): void {
  // A shake asked for earlier in this frame counts as going, so a creak can't weaken a hit in the same frame
  if ((shaking.value || shakeFrame !== 0) && strength < shakeStrength.value) {
    return
  }
  shakeStrength.value = strength
  shaking.value = false
  window.clearTimeout(shakeTimer)
  cancelAnimationFrame(shakeFrame)
  shakeFrame = requestAnimationFrame(() => {
    shakeFrame = 0
    shaking.value = true
    shakeTimer = window.setTimeout(() => {
      shaking.value = false
    }, SHAKE_MS)
  })
}

/**
 * Dips the room's lights for a moment, starting the dip again if one is still going.
 */
function dip(): void {
  dipping.value = false
  window.clearTimeout(dipTimer)
  cancelAnimationFrame(dipFrame)
  dipFrame = requestAnimationFrame(() => {
    dipFrame = 0
    dipping.value = true
    dipTimer = window.setTimeout(() => {
      dipping.value = false
    }, DIP_MS)
  })
}

/**
 * Swells the room's blur and dark edges for a moment with a heartbeat, starting the swell again if one is still going.
 */
function pulse(): void {
  pulsing.value = false
  window.clearTimeout(pulseTimer)
  cancelAnimationFrame(pulseFrame)
  pulseFrame = requestAnimationFrame(() => {
    pulseFrame = 0
    pulsing.value = true
    pulseTimer = window.setTimeout(() => {
      pulsing.value = false
    }, PULSE_MS)
  })
}

/**
 * Pauses or resumes the mission; does nothing for a crew bigger than one.
 */
function togglePause(): void {
  if (pausable && mission.value.outcome === null) {
    mission.value.release()
    paused.value = !paused.value
  }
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
 * Waits for the next frame.
 */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve()
    })
  })
}

/**
 * Paints every room's wear before the mission starts, behind the loading screen: stands the crew in each room bow to
 * stern, counting it ready once its wear is painted, then in the control room, where the mission starts once the
 * loading screen's bar is full. The painting takes more of each frame meanwhile, as nothing is played.
 */
async function load(): Promise<void> {
  const run = ++loadingRun
  loading.value = true
  roomsReady.value = []
  barFull = false
  onBarFull = null
  paintFaster(true)
  // Every room, then back to the control room, whose kept pictures show at once
  const rooms: RoomId[] = [
    ...ROOMS_BOW_TO_STERN,
    'control',
  ]
  for (const room of rooms) {
    mission.value.standIn(room)
    // The room's parts ask for their wear on the frame after they are laid out, so the wait starts once they have
    await nextTick()
    await nextFrame()
    await nextFrame()
    await whenPaintingDone()
    if (run !== loadingRun) {
      return
    }
    if (!roomsReady.value.includes(room)) {
      roomsReady.value = [
        ...roomsReady.value,
        room,
      ]
    }
  }
  paintFaster(false)
  // The mission waits for the bar to run out to the end, so the player sees it full
  if (!barFull) {
    await new Promise<void>((resolve) => {
      onBarFull = resolve
    })
  }
  if (run !== loadingRun) {
    return
  }
  loading.value = false
}

/**
 * Notes that the loading screen's bar is full, so the loading waiting for it starts the mission.
 */
function fillBar(): void {
  barFull = true
  onBarFull?.()
  onBarFull = null
}

/**
 * Starts the mission over, after loading again.
 */
function playAgain(): void {
  mission.value = newMission()
  missionNumber.value += 1
  paused.value = false
  knownEmergencies = new Set()
  wasNearOverload = false
  void load()
}

/**
 * Leaves for the start screen; a mission still under way asks first.
 */
function leave(): void {
  void router.push({
    name: 'home',
    query: route.query,
  })
}

/**
 * Closes the Leave the mission? dialog and lets the navigation waiting on it go on, or stops it.
 * @param leave Whether the player chose to leave.
 */
function answerLeaveQuestion(leave: boolean): void {
  const answer = answerLeaving
  answerLeaving = null
  askingToLeave.value = false
  answer?.(leave)
}

/**
 * Stays in the mission; asked from the Paused dialog, that dialog opens again.
 */
function stay(): void {
  answerLeaveQuestion(false)
}

// Leaving a mission still under way, by any route (the Paused dialog's button, the browser's back button, a link),
// waits for the player to confirm it; a finished mission leaves at once. A solo player's mission that runs pauses
// instead, staying on the mission: going back opens the Paused dialog, and asks only once it is open
onBeforeRouteLeave(() => {
  if (mission.value.outcome !== null) {
    return true
  }
  if (pausable && !paused.value && !loading.value && !askingToLeave.value) {
    togglePause()
    return false
  }
  // A newer navigation takes the place of one still waiting. Letting the old one go on has the router drop it as
  // superseded; stopping it would also wind the tab's history back, away from the screen shown
  answerLeaving?.(true)
  mission.value.release()
  askingToLeave.value = true
  return new Promise<boolean>((resolve) => {
    answerLeaving = resolve
  })
})

// Going back or forward onto the mission again while the question waits (a newer navigation that stays in the
// mission, so no leave guard runs) supersedes the navigation the question holds: the question closes, as above
onBeforeRouteUpdate(() => {
  answerLeaveQuestion(true)
})

/**
 * Keyboard shortcuts: 1–6 walk to a room, P or Escape pauses (a solo player only), and on the dev
 * server ` (backtick) opens or shuts the dev drawer. While loading, and while the player is asked whether to leave,
 * rooms and pausing wait; while asked, Escape stays.
 * @param event The key press.
 */
function onKeydown(event: KeyboardEvent): void {
  sound.unlock()
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
    return
  }
  const room = ROOMS_BOW_TO_STERN[Number(event.key) - 1]
  if (/^[1-6]$/.test(event.key) && room !== undefined && !loading.value && !paused.value && !askingToLeave.value) {
    mission.value.walkTo(room)
  } else if (event.key === 'Escape' && askingToLeave.value) {
    stay()
  } else if ((event.key === 'p' || event.key === 'P' || event.key === 'Escape') && !loading.value && !askingToLeave.value) {
    togglePause()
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
 * Pauses when the tab goes into the background, except for a crew bigger than one, which can't pause, on the dev
 * server, and while loading, when the mission waits anyway. None of these opens the Paused dialog: the browser stops the frames while the tab is hidden, so the
 * mission waits there and goes on when the tab is back. Either way the held job's sound stops, and the frames start
 * it again when the tab is back.
 */
function onVisibilityChange(): void {
  // Sound plays on in a hidden tab with no frames to stop it, so the held job's sound stops here
  if (document.hidden) {
    sound.work(null)
  }
  if (pausable && document.hidden && !loading.value && mission.value.outcome === null && !import.meta.env.DEV) {
    mission.value.release()
    paused.value = true
  }
}

/**
 * Has the browser check with the player before the tab is closed or reloaded while the mission is under way. The
 * browser asks in its own words, as a page can't show its own dialog then. Not on the dev server, so its reloads go
 * through at once.
 * @param event The browser's warning that the page is about to go.
 */
function onBeforeUnload(event: BeforeUnloadEvent): void {
  if (mission.value.outcome === null && !import.meta.env.DEV) {
    event.preventDefault()
    event.returnValue = '' // browsers older than Chrome 119 ask only when this is set
  }
}

onMounted(() => {
  if (frameStats !== null) {
    frameStats.onSample = (sample) => {
      performanceView.value?.show(sample)
    }
  }
  lastFrameAt = performance.now()
  frame = requestAnimationFrame(tick)
  void load()
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('pointerdown', onPointerGesture)
  window.addEventListener('pointerup', onPointerGesture)
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('beforeunload', onBeforeUnload)
})

onBeforeUnmount(() => {
  loadingRun++
  paintFaster(false)
  cancelAnimationFrame(frame)
  window.clearTimeout(shakeTimer)
  window.clearTimeout(dipTimer)
  cancelAnimationFrame(dipFrame)
  window.clearTimeout(pulseTimer)
  cancelAnimationFrame(pulseFrame)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('pointerdown', onPointerGesture)
  window.removeEventListener('pointerup', onPointerGesture)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  window.removeEventListener('beforeunload', onBeforeUnload)
  answerLeaving?.(false) // a navigation still waiting on the dialog would otherwise never end
  sound.close()
})
</script>

<template>
  <div class="game-screen">
    <RoomStrip :mission="mission" :inert="covered" />
    <main class="game-room" :class="{'is-shaking': shaking}" :style="{'--shake-strength': shakeStrength, '--breathlessness': mission.breathlessness}" :inert="covered">
      <!-- The wall of the room the crew is in or walking to, so the next room's wall is painted during the walk -->
      <Bulkhead class="game-room-bulkhead" :room="mission.crew.destination" />
      <div class="game-room-view">
        <component :is="roomScreen" v-if="roomScreen !== null" :key="`${missionNumber}-${mission.here}`" :mission="mission" />
        <div v-else class="game-corridor">
          <!-- How far the walk has got: a brass rule along the plate's foot that grows from the left, hidden from
               assistive technology, which the words already tell where the player is going -->
          <p v-worn class="label-plate game-corridor-plate">
            Walking to {{ ROOM_IN_SENTENCE[mission.crew.destination] }}
            <span class="game-corridor-rule" :style="{'--walk-progress': mission.crew.walkProgress}" aria-hidden="true" />
          </p>
        </div>
      </div>
      <!-- A burning room's smoke, over the room and under the blur and dark edges by page order -->
      <RoomSmoke :mission="mission" />
      <!-- Short of air the room blurs and darkens at its edges, under the room's light by page order -->
      <div
        class="game-room-breath"
        :class="{'is-breathless': mission.breathlessness > 0, 'is-pulsing': pulsing}"
        aria-hidden="true"
      />
    </main>
    <!-- The room's light, laid over the strip and the room by page order: red on a low battery, dark in a blackout; the
         loading screen and the dialogs come after it, so it never lights them -->
    <div
      class="game-room-light"
      :class="{'is-emergency': mission.grid.emergencyLit, 'is-blackout': mission.grid.blackout, 'is-dipping': dipping}"
      aria-hidden="true"
    />
    <LoadingScreen v-if="loading" :ready="roomsReady" @full="fillBar" />
    <div v-if="pausedDialogOpen" class="dialog" role="dialog" aria-modal="true" aria-labelledby="game-paused-title">
      <div v-worn="'paused'" class="dialog-card">
        <h2 id="game-paused-title" class="dialog-title">Paused</h2>
        <div class="dialog-actions">
          <button ref="resumeButton" v-worn type="button" class="push-button" @click="togglePause">Resume</button>
          <button v-worn type="button" class="push-button is-danger" @click="leave">Leave mission</button>
        </div>
      </div>
    </div>
    <div v-if="askingToLeave" class="dialog" role="dialog" aria-modal="true" aria-labelledby="game-leave-title">
      <div v-worn="'leave'" class="dialog-card">
        <h2 id="game-leave-title" class="dialog-title">Leave the mission?</h2>
        <!-- Stay comes last, where the Paused dialog's Leave mission was, so a double click there stays -->
        <div class="dialog-actions">
          <button v-worn type="button" class="push-button is-danger" @click="answerLeaveQuestion(true)">Leave</button>
          <button ref="stayButton" v-worn type="button" class="push-button" @click="stay">Stay</button>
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
    <component :is="PerformanceView" v-if="PerformanceView !== null" ref="performanceView" @toggle-dev="toggleDev" />
  </div>
</template>

<style scoped>
.game-screen {
  /* The room's light is laid over the whole screen, the strip and the room */
  position: relative;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  height: 100%;
  height: 100dvh;
  /* A shaking room moves past the screen's edges; clip it so the page never grows scroll bars */
  overflow: hidden;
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

/* Lets the heartbeat's swell be animated as a number the blur and the dark edges both follow */
@property --breath-pulse {
  syntax: '<number>';
  inherits: false;
  initial-value: 0;
}

/* Short of air, the room blurs and darkens at its edges: stays put while the room scrolls, lets every click through,
   and swells by --breath-pulse on each heartbeat */
.game-room-breath {
  --breath-level: calc(var(--breathlessness, 0) * (1 + var(--breath-pulse)));

  position: absolute;
  inset: 0;
  pointer-events: none;
}

/* The blur, only while short of air, capped so panel text still reads at its worst */
.game-room-breath.is-breathless {
  backdrop-filter: blur(calc(var(--breath-level) * 0.08rem));
}

/* The dark closing in from the edges, deeper the less air is left */
.game-room-breath::before {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at center, transparent 45%, var(--color-breathless-shade) 100%);
  opacity: min(1, var(--breath-level));
  content: '';
}

.game-room-breath.is-pulsing {
  animation: game-breath-pulse 0.35s ease-out;
}

@keyframes game-breath-pulse {
  from {
    --breath-pulse: 0.4;
  }

  to {
    --breath-pulse: 0;
  }
}

/* The room's light over the strip and the room: stays put while the room scrolls or shakes, as the lamps are fixed to
   the hull, and lets every click through to the controls under it */
.game-room-light {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

/* The emergency lamps' red while the battery is low, multiplied into the colours under it: cream and steel turn red,
   shadows stay black. The blend is set only here, as it costs compositing every frame even over a see-through layer;
   the blackout and the dip look the same without it */
.game-room-light.is-emergency {
  background: var(--color-emergency-light);
  mix-blend-mode: multiply;
}

/* The screen's edges fall into shadow, out of the emergency lamps' reach */
.game-room-light.is-emergency::before {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 42%, transparent 38%, var(--color-emergency-shade) 100%);
  content: '';
}

/* A blackout puts the emergency lamps out too */
.game-room-light.is-blackout {
  background: var(--color-blackout);
}

/* The lights flicker down for a moment as the draw nears the breaker limit; at rest the dip shows nothing, so reduced
   motion, which cuts the animation short, leaves no flash */
.game-room-light::after {
  position: absolute;
  inset: 0;
  background: var(--color-light-dip);
  opacity: 0;
  content: '';
}

.game-room-light.is-dipping::after {
  animation: game-light-dip 0.3s linear;
}

@keyframes game-light-dip {
  0%,
  100% {
    opacity: 0;
  }

  15% {
    opacity: 1;
  }

  35% {
    opacity: 0.35;
  }

  55% {
    opacity: 0.8;
  }
}

/* A hit against the hull jolts the whole room, and below the depth limit each creak shudders it, harder the deeper */
.game-room.is-shaking {
  animation: game-shake 0.45s linear;
}

@keyframes game-shake {
  0%,
  100% {
    transform: translate(0, 0);
  }

  20% {
    transform: translate(calc(-0.375rem * var(--shake-strength)), calc(0.25rem * var(--shake-strength)));
  }

  40% {
    transform: translate(calc(0.375rem * var(--shake-strength)), calc(-0.25rem * var(--shake-strength)));
  }

  60% {
    transform: translate(calc(-0.25rem * var(--shake-strength)), calc(-0.125rem * var(--shake-strength)));
  }

  80% {
    transform: translate(calc(0.25rem * var(--shake-strength)), calc(0.125rem * var(--shake-strength)));
  }
}

/* Between rooms: the passageway, nothing to work */
.game-corridor {
  display: grid;
  place-content: center;
  height: 100%;
}

/* Roomier than a control's plate, as it stands alone on the wall, with the rule under the words */
.game-corridor-plate {
  position: relative;
  padding: 0.4375rem 1rem 0.625rem;
  font-size: 1.125rem;
}

.game-corridor-rule {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 0.1875rem;
  background: var(--color-brass);
  transform: scaleX(var(--walk-progress));
  transform-origin: left;
}
</style>
