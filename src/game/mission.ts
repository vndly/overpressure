/**
 * One mission from start to finish: every system aboard, the seabed, and the rules that tie them together.
 */
import {resolveBalance, RESOURCE_BALANCE, TOOL_WALK_FACTORS, type Balance} from '@/game/balance'
import {BreakerBox} from '@/game/breaker_box'
import {CargoHold} from '@/game/cargo_hold'
import {RESOURCE_NAMES,
  ROOM_IN_SENTENCE,
  ROOMS_BOW_TO_STERN,
  SYSTEM_NAMES,
  SYSTEM_ROOMS,
  SYSTEMS,
  type ResourceKind,
  type RoomId,
  type SystemId,
  type ToolId} from '@/game/catalog'
import {CrewMember} from '@/game/crew_member'
import {FireWatch} from '@/game/fire_watch'
import {Helm} from '@/game/helm'
import {Hull} from '@/game/hull'
import {Hydraulics} from '@/game/hydraulics'
import {MissionMap, type DepositLayout, type MapLayout, type MineLayout, type Point} from '@/game/mission_map'
import {OxygenSupply} from '@/game/oxygen_supply'
import {PowerGrid} from '@/game/power_grid'
import {Random} from '@/game/random'
import {Reactor} from '@/game/reactor'
import {Sonar} from '@/game/sonar'
import {SubmarineBody, type Collision} from '@/game/submarine_body'

/** Something the crew member keeps doing for as long as they hold a control */
export type HeldAction =
  | {kind: 'oxygen'}
  | {kind: 'hydraulics'}
  | {kind: 'burn'}
  | {kind: 'pump'}
  | {kind: 'weld',
    leakId: number}
  | {kind: 'extinguish',
    fireId: number}
  | {kind: 'extract',
    depositId: number}
  | {kind: 'dump',
    resource: ResourceKind}

/** Why a mission was lost */
export type LossCause = 'oxygen' | 'hull' | 'flooded' | 'stranded'

/** How a mission ended */
export type MissionOutcome = {kind: 'docked',
  money: number} | {kind: 'lost',
    cause: LossCause}

/** Something that happened during a step, for sounds and flashes */
export type MissionEvent =
  | {kind: 'ping'}
  | {kind: 'collision',
    speed: number,
    room: RoomId}
  | {kind: 'mine',
    room: RoomId}
  | {kind: 'burst'}
  | {kind: 'breaker',
    system: SystemId}
  | {kind: 'leak',
    room: RoomId}
  | {kind: 'fire',
    room: RoomId}
  | {kind: 'sealed'}
  | {kind: 'extinguished'}
  | {kind: 'extracted',
    resource: ResourceKind}
  | {kind: 'burnt'}
  | {kind: 'dumped',
    resource: ResourceKind} // one unit of cargo let out of the hold into the sea
  | {kind: 'pumped'}
  | {kind: 'vented',
    turn: number, // the part of the vent valve's turn that let steam out, in radians
    pressure: number} // the steam pressure left after it
  | {kind: 'footstep',
    foot: 'left' | 'right'} // a foot landing on the walk between rooms, on each stride of the room strip's figure
  | {kind: 'arrived',
    room: RoomId}
  | {kind: 'taken',
    tool: ToolId}
  | {kind: 'returned',
    tool: ToolId}
  | {kind: 'restored',
    system: SystemId}
  | {kind: 'ended',
    outcome: MissionOutcome}

/** What kind of trouble an emergency is */
export type EmergencyKind =
  | 'fire'
  | 'leak'
  | 'breaker'
  | 'shutdown'
  | 'pressure'
  | 'depth'
  | 'oxygen'
  | 'hydraulics'
  | 'flooding'
  | 'water'
  | 'fuel'
  | 'battery'

/** How bad an emergency is: a gauge in its warning zone, or something broken right now */
export type EmergencySeverity = 'warning' | 'critical'

/** A problem waiting for the crew */
export interface Emergency {
  kind: EmergencyKind // what kind of trouble
  severity: EmergencySeverity // how bad it is
  room: RoomId // where it is dealt with
  message: string // what the status panel says
}

/** A deposit and whether the arm has taken it */
export interface Deposit extends DepositLayout {
  extracted: boolean // true once it is in the hold
}

/** A mine and whether it has gone off */
export interface Mine extends MineLayout {
  detonated: boolean // true once it has hit the boat
}

/** What the boat weighs, part by part, against the water it displaces, in tonnes */
export interface BoatWeights {
  emptyBoat: number // the boat itself, crew and tools included, with dry tanks, an empty hold, no fuel and no flood water
  ballast: number // water in the ballast tanks
  fuel: number // fuel in the tanks
  cargo: number // everything in the hold
  cargoByResource: Record<ResourceKind, number> // each resource in the hold
  water: number // flood water in every room together
  waterByRoom: Record<RoomId, number> // flood water standing in each room
  total: number // everything aboard together
  displacement: number // the water the hull displaces: at this weight the boat neither sinks nor rises
  imbalance: number // the total less the displacement: positive while heavy (sinking), negative while light (rising)
  ballastCapacity: number // the most water the ballast tanks hold
  cargoCapacity: number // the most the hold carries
  fuelAtFull: number // what the fuel weighs in full tanks
  waterAtFull: number // the flood water at which the boat is lost
}

/** How to set up a mission */
export interface MissionOptions {
  layout: MapLayout // the seabed
  crewSize: number // sets the balance; 1 is the most forgiving
  seed: number // drives every random event, so a mission can be replayed
}

/**
 * Runs one mission. The screens call its actions when the player works a control and `step` on every
 * tick; everything else follows from the rules here.
 */
export class Mission {
  static readonly STEP_SECONDS = 1 / 30 // the simulation's fixed step
  static readonly PUMP_STROKE_SECONDS = 1 // the pump sounds once per stroke, this often while it is held
  readonly balance: Balance // the values for this crew size
  readonly crewSize: number // how many players the balance is set for
  readonly map: MissionMap // the seabed
  time = 0 // seconds since the mission started
  crew: CrewMember // the one player aboard
  grid: PowerGrid // battery and load
  breakers = new BreakerBox() // tripped breakers
  reactor: Reactor // power, fuel and steam pressure
  oxygen: OxygenSupply // the air
  hydraulics: Hydraulics // pressure for the helm
  helm: Helm // the thrust and ballast levers, and the water in the tanks
  body: SubmarineBody // position and speed
  hull: Hull // strength, leaks and flooding
  fireWatch: FireWatch // fires aboard
  sonar: Sonar // pings and returns
  cargo: CargoHold // what has been mined
  deposits: Deposit[] // every deposit on the seabed
  mines: Mine[] // every mine in the water
  holding: HeldAction | null = null // what the player is holding down, if anything
  extractSeconds = 0 // work done on the deposit the arm is on
  extractDepositId: number | null = null // the deposit the arm is on
  dumpSeconds = 0 // time spent letting the current unit of cargo out of the hold
  dumpResource: ResourceKind | null = null // the resource being let out of the hold
  pumpSeconds = 0 // how long the pump has run since it was last pressed
  chartMark: Point // the player's pencil mark on the paper chart: where they think the boat is
  private footfalls = 0 // feet landed on the walk under way, so they alternate
  private lastStride = -1 // the figure's change of step the last foot landed on, so no stride lands twice
  outcome: MissionOutcome | null = null // set once the mission is over
  private events: MissionEvent[] = [] // what happened since the screens last asked
  private readonly random: Random // every random roll

  /**
   * Sets up a mission at the start of its map, the player in the control room.
   * @param options The map, crew size and seed.
   */
  constructor(options: MissionOptions) {
    this.crewSize = options.crewSize
    this.balance = resolveBalance(options.crewSize)
    this.map = new MissionMap(options.layout)
    this.random = new Random(options.seed)
    this.cargo = new CargoHold(this.balance.priceFactor)
    this.crew = new CrewMember('control')
    this.grid = new PowerGrid(this.balance)
    this.reactor = new Reactor(this.balance)
    this.oxygen = new OxygenSupply(this.balance)
    this.hydraulics = new Hydraulics(this.balance)
    this.helm = new Helm(this.balance.ballastStartFill)
    this.body = new SubmarineBody(this.map.start)
    this.hull = new Hull(this.balance)
    this.fireWatch = new FireWatch(this.balance)
    this.sonar = new Sonar(this.balance)
    this.chartMark = {
      x: this.map.start.x,
      y: this.map.start.y,
    }
    this.deposits = this.map.deposits.map((deposit) => ({
      ...deposit,
      extracted: false,
    }))
    this.mines = this.map.mines.map((mine) => ({
      ...mine,
      detonated: false,
    }))
  }

  // ==== Reading the state ====

  /** The room the player stands in, or null while walking */
  get here(): RoomId | null {
    return this.crew.room
  }

  /** What the boat weighs, part by part, against the water it displaces */
  get weights(): BoatWeights {
    const fuelPerLevel = this.balance.fuelMassAtFull / 100
    const ballast = this.helm.actualBallast * this.balance.ballastCapacity
    const fuel = this.reactor.fuel * fuelPerLevel
    const cargo = this.cargo.mass
    const water = this.hull.waterMass
    const total = this.balance.emptyMass + ballast + fuel + cargo + water
    // The hull is sized so the boat starts neutral: full fuel, the tanks at their starting fill and nothing else aboard
    const displacement = this.balance.emptyMass + this.balance.fuelStart * fuelPerLevel
      + this.balance.ballastStartFill * this.balance.ballastCapacity
    return {
      emptyBoat: this.balance.emptyMass,
      ballast: ballast,
      fuel: fuel,
      cargo: cargo,
      cargoByResource: this.cargo.masses,
      water: water,
      waterByRoom: this.hull.waterMasses,
      total: total,
      displacement: displacement,
      imbalance: total - displacement,
      ballastCapacity: this.balance.ballastCapacity,
      cargoCapacity: this.balance.cargoCapacity,
      fuelAtFull: this.balance.fuelCapacity * fuelPerLevel,
      waterAtFull: this.balance.waterMassAtFull,
    }
  }

  /** The boat's total weight in tonnes */
  get mass(): number {
    return this.weights.total
  }

  /** Whether the boat is slow enough for the arm to work */
  get steady(): boolean {
    return this.body.speed < this.balance.steadySpeed
  }

  /** How many tools the player can carry */
  get toolSlots(): number {
    return this.balance.toolSlots
  }

  /** Time to walk from one room to the next, longer with a heavy tool in hand and short of air */
  get walkSecondsPerRoom(): number {
    const factor = Math.max(1, ...this.crew.tools.map((tool) => TOOL_WALK_FACTORS[tool]))
    return this.balance.walkSecondsPerRoom * factor / this.lowOxygenShare(this.balance.lowOxygenWorkSpeed)
  }

  /** How much the crew feels the lack of air: 0 at or above the oxygen's red mark, rising in a straight line to 1 at 0% */
  get breathlessness(): number {
    return Math.min(1, Math.max(0, 1 - this.oxygen.level / this.balance.oxygenWarning))
  }

  /** How many wires a breaker's reset puzzle has */
  get wiresPerBreaker(): number {
    return Math.round(this.balance.wiresPerBreaker)
  }

  /** Whether the room strip lights the rooms that have an emergency */
  get stripShowsEmergencies(): boolean {
    return this.balance.emergencyLampsOnStrip >= 1
  }

  /** Where the boat is against its depth limit */
  get depthState(): 'safe' | 'near' | 'below' {
    const limit = this.balance.depthLimit
    if (this.body.depth > limit) {
      return 'below'
    }
    return this.body.depth > limit * (1 - this.balance.depthWarningShare) ? 'near' : 'safe'
  }

  /** Deposits still on the seabed within the arm's reach */
  get depositsInReach(): Deposit[] {
    return this.deposits.filter((deposit) => !deposit.extracted && this.distanceTo(deposit) <= this.balance.armReach)
  }

  /**
   * The deposit the arm's one Extract button works on: the one being extracted while it stays in reach, though another
   * comes nearer, else the nearest in reach, or null while none is
   */
  get armTarget(): Deposit | null {
    const inReach = this.depositsInReach
    const held = this.holding
    const worked = held?.kind === 'extract' ? inReach.find((deposit) => deposit.id === held.depositId) : undefined
    if (worked !== undefined) {
      return worked
    }
    let nearest: Deposit | null = null
    for (const deposit of inReach) {
      if (nearest === null || this.distanceTo(deposit) < this.distanceTo(nearest)) {
        nearest = deposit
      }
    }
    return nearest
  }

  /** Every problem waiting for the crew, the most urgent kinds first */
  get emergencies(): Emergency[] {
    const list: Emergency[] = []
    for (const fire of this.fireWatch.fires) {
      list.push({
        kind: 'fire',
        severity: 'critical',
        room: fire.room,
        message: `Fire in ${ROOM_IN_SENTENCE[fire.room]}`,
      })
    }
    for (const leak of this.hull.leaks) {
      list.push({
        kind: 'leak',
        severity: 'critical',
        room: leak.room,
        message: `Leak in ${ROOM_IN_SENTENCE[leak.room]}`,
      })
    }
    if (this.depthState === 'below') {
      list.push(this.emergency('depth', 'critical', 'pilot', 'Below the depth limit'))
    }
    if (this.reactor.shutdownSeconds > 0) {
      list.push(this.emergency('shutdown', 'critical', 'engine', 'Reactor shut down'))
    }
    if (this.reactor.pressure >= this.balance.pressureWarning) {
      list.push(this.emergency('pressure', 'warning', 'engine', 'Steam pressure high'))
    }
    if (this.oxygen.level < this.balance.oxygenWarning) {
      list.push(this.emergency('oxygen', 'warning', 'maintenance', 'Oxygen low'))
    }
    if (this.hull.flood >= this.balance.floodWarning) {
      list.push(this.emergency('flooding', 'warning', 'damage', 'Flooding'))
    }
    for (const room of ROOMS_BOW_TO_STERN) {
      if (this.hull.water[room] > 0) {
        list.push(this.emergency('water', 'warning', room, `Water in ${ROOM_IN_SENTENCE[room]}`))
      }
    }
    if (this.grid.blackout) {
      list.push(this.emergency('battery', 'critical', 'engine', 'Battery flat: every system is off'))
    } else if (this.grid.battery < this.balance.batteryWarning) {
      list.push(this.emergency('battery', 'warning', 'engine', 'Battery low'))
    }
    if (this.reactor.fuel < this.balance.fuelWarning) {
      list.push(this.emergency('fuel', 'warning', 'mining', 'Fuel low'))
    }
    if (this.hydraulics.pressure < this.balance.hydraulicsSlowBelow) {
      list.push(this.emergency('hydraulics', 'warning', 'maintenance', 'Hydraulic pressure low'))
    }
    if (this.depthState === 'near') {
      list.push(this.emergency('depth', 'warning', 'pilot', 'Near the depth limit'))
    }
    for (const breaker of this.breakers.tripped) {
      list.push({
        kind: 'breaker',
        severity: 'critical',
        room: SYSTEM_ROOMS[breaker.system],
        message: `${SYSTEM_NAMES[breaker.system]} breaker tripped`,
      })
    }
    return list
  }

  /** Rooms with at least one emergency */
  get roomsWithEmergencies(): Set<RoomId> {
    return new Set(this.emergencies.map((emergency) => emergency.room))
  }

  /**
   * Whether a system has power: its breaker is closed and the battery isn't flat.
   * @param system The system to check.
   */
  isPowered(system: SystemId): boolean {
    return this.grid.live && this.breakers.isOn(system)
  }

  /**
   * Why a held action can't work right now, or null when it can.
   * @param action The action to check.
   */
  blocker(action: HeldAction): string | null {
    if (this.outcome !== null) {
      return 'The mission is over'
    }
    switch (action.kind) {
      case 'oxygen':
        return this.roomBlocker('maintenance') ?? this.powerBlocker('oxygenGenerator')
          ?? (this.oxygen.level >= 100 ? 'The supply is full' : null)
      case 'hydraulics':
        return this.roomBlocker('maintenance') ?? this.powerBlocker('hydraulicPump')
          ?? (this.hydraulics.pressure >= 100 ? 'The pressure is full' : null)
      case 'pump': {
        const room = this.here
        if (room === null) {
          return 'Walking between rooms'
        }
        return this.toolBlocker('pump') ?? (this.hull.water[room] <= 0 ? 'The room is dry' : null)
      }
      case 'burn':
        if (this.cargo.units.methane <= 0) {
          return 'No methane in the hold'
        }
        return this.roomBlocker('mining') ?? (this.reactor.fuel >= this.balance.fuelCapacity ? 'The tanks are full' : null)
      case 'dump':
        if (this.cargo.units[action.resource] <= 0) {
          return `No ${RESOURCE_NAMES[action.resource].toLowerCase()} in the hold`
        }
        return this.roomBlocker('mining')
      case 'weld': {
        const leak = this.hull.leaks.find((candidate) => candidate.id === action.leakId)
        if (leak === undefined) {
          return 'Sealed'
        }
        return this.roomBlocker(leak.room) ?? this.toolBlocker('welder') ?? this.powerBlocker('welder')
      }
      case 'extinguish': {
        const fire = this.fireWatch.fires.find((candidate) => candidate.id === action.fireId)
        if (fire === undefined) {
          return 'Out'
        }
        return this.roomBlocker(fire.room) ?? this.toolBlocker('extinguisher')
      }
      case 'extract': {
        const deposit = this.deposits.find((candidate) => candidate.id === action.depositId)
        if (deposit === undefined || deposit.extracted) {
          return 'Already taken'
        }
        return this.roomBlocker('mining') ?? this.powerBlocker('miningArm')
          ?? (this.distanceTo(deposit) > this.balance.armReach ? 'Out of reach' : null)
          ?? (this.steady ? null : 'Too fast to mine')
          ?? (this.cargo.fits(deposit.resource, this.balance.cargoCapacity) ? null : 'The hold is full')
      }
    }
  }

  /** The held action, while nothing blocks it so it gets its work done; null otherwise */
  get working(): HeldAction | null {
    const held = this.holding
    return held !== null && this.blocker(held) === null ? held : null
  }

  /**
   * Whether the player is holding down a given action.
   * @param action The action to compare with the one held.
   */
  isHolding(action: HeldAction): boolean {
    const held = this.holding
    if (held === null || held.kind !== action.kind) {
      return false
    }
    switch (action.kind) {
      case 'weld':
        return held.kind === 'weld' && held.leakId === action.leakId
      case 'extinguish':
        return held.kind === 'extinguish' && held.fireId === action.fireId
      case 'extract':
        return held.kind === 'extract' && held.depositId === action.depositId
      case 'dump':
        return held.kind === 'dump' && held.resource === action.resource
      default:
        return true
    }
  }

  /**
   * Hands over everything that happened since the last call.
   */
  takeEvents(): MissionEvent[] {
    const taken = this.events
    this.events = []
    return taken
  }

  // ==== Player actions ====

  /**
   * Walks to a room, letting go of whatever was held.
   * @param room Where to go.
   */
  walkTo(room: RoomId): void {
    if (this.outcome !== null) {
      return
    }
    this.holding = null
    this.crew.walkTo(room)
  }

  /**
   * Stands the player in a room at once, letting go of whatever was held, with no walk and no arrival. For the
   * loading screen, which stands them in every room in turn before the mission starts, so each room's wear is painted.
   * @param room Where to stand.
   */
  standIn(room: RoomId): void {
    if (this.outcome !== null) {
      return
    }
    this.holding = null
    this.crew.destination = room
    this.crew.position = ROOMS_BOW_TO_STERN.indexOf(room)
  }

  /**
   * Starts holding a control down; it works on every step until released, whenever nothing blocks it.
   * @param action What the control does.
   */
  hold(action: HeldAction): void {
    if (this.outcome === null) {
      this.holding = action
      this.pumpSeconds = 0
    }
  }

  /**
   * Lets go of the held control.
   */
  release(): void {
    this.holding = null
  }

  /**
   * Turns the power valve in the engine room.
   * @param radians The turn, positive clockwise (more power).
   */
  turnPowerValve(radians: number): void {
    if (this.canActIn('engine')) {
      this.reactor.turnPowerValve(radians)
    }
  }

  /**
   * Turns the vent valve in the engine room, releasing steam pressure.
   * @param radians The turn.
   */
  turnVentValve(radians: number): void {
    if (!this.canActIn('engine')) {
      return
    }
    const released = this.reactor.vent(radians)
    if (released > 0) {
      this.events.push({
        kind: 'vented',
        turn: (released / this.balance.ventPerTurn) * Math.PI * 2,
        pressure: this.reactor.pressure,
      })
    }
  }

  /**
   * Sets the thrust lever at the helm.
   * @param value From -1 (full astern) to 1 (full ahead).
   */
  setThrust(value: number): void {
    if (this.canActIn('pilot')) {
      this.helm.setThrust(value)
    }
  }

  /**
   * Sets the ballast lever at the helm.
   * @param value How full the tanks should be, from 0 (empty) to 1 (full).
   */
  setBallast(value: number): void {
    if (this.canActIn('pilot')) {
      this.helm.setBallast(value)
    }
  }

  /**
   * Sends a sonar ping from the control room. Returns false when it couldn't go out.
   */
  ping(): boolean {
    if (!this.canActIn('control') || !this.isPowered('sonar') || !this.sonar.ready) {
      return false
    }
    if (!this.grid.spend(this.balance.sonarPingEnergy)) {
      return false
    }
    this.sonar.ping(
      this.time,
      this.body,
      this.mines.filter((mine) => !mine.detonated),
      this.deposits.filter((deposit) => !deposit.extracted),
    )
    this.events.push({
      kind: 'ping',
    })
    return true
  }

  /**
   * Throws the sonar's Auto switch, in the control room.
   * @param on Up, so the sonar pings again the moment it can; down, so it waits for the ping button.
   */
  setSonarAuto(on: boolean): void {
    if (this.canActIn('control')) {
      this.sonar.auto = on
    }
  }

  /**
   * Moves the pencil mark on the paper chart, in the control room; the paper ends at the map's edges.
   * @param point Where the player puts it, in metres.
   */
  moveChartMark(point: Point): void {
    if (!this.canActIn('control')) {
      return
    }
    this.chartMark = {
      x: Math.min(this.map.width, Math.max(0, point.x)),
      y: Math.min(this.map.height, Math.max(0, point.y)),
    }
  }

  /**
   * Resets a tripped breaker once its wires are matched; the player must be in the breaker's room.
   * @param system The system to restore.
   */
  resetBreaker(system: SystemId): void {
    if (!this.canActIn(SYSTEM_ROOMS[system]) || this.breakers.isOn(system)) {
      return
    }
    this.breakers.reset(system)
    this.events.push({
      kind: 'restored',
      system: system,
    })
  }

  /**
   * Takes a tool from the rack in damage control. Returns false when it couldn't be taken.
   * @param tool The tool.
   */
  takeTool(tool: ToolId): boolean {
    if (!this.canActIn('damage') || !this.crew.takeTool(tool, this.toolSlots)) {
      return false
    }
    this.events.push({
      kind: 'taken',
      tool: tool,
    })
    return true
  }

  /**
   * Puts a tool back on the rack in damage control.
   * @param tool The tool.
   */
  returnTool(tool: ToolId): void {
    if (!this.canActIn('damage') || !this.crew.tools.includes(tool)) {
      return
    }
    this.crew.returnTool(tool)
    this.events.push({
      kind: 'returned',
      tool: tool,
    })
  }

  // ==== Simulation ====

  /**
   * Advances the mission by one step.
   * @param seconds The length of the step; Mission.STEP_SECONDS keeps it deterministic.
   */
  step(seconds: number): void {
    if (this.outcome !== null) {
      return
    }
    const timeBefore = this.time
    this.time += seconds
    const wasWalking = this.crew.walking
    if (wasWalking) {
      this.landFeet(timeBefore)
    } else {
      this.footfalls = 0
    }
    this.crew.step(seconds, this.walkSecondsPerRoom)
    if (this.crew.walking) {
      this.holding = null
    } else if (wasWalking) {
      this.events.push({
        kind: 'arrived',
        room: this.crew.destination,
      })
    }

    // Steady draws, and the systems drawing beyond their idle needs, which a breaker trip can hit
    const working = this.working
    const helmPowered = this.isPowered('helm')
    const leverRate = this.hydraulics.leverRate
    const tanksBefore = this.helm.actualBallast
    const steering = this.helm.step(
      seconds,
      this.balance.leverSpeed * leverRate,
      this.balance.ballastFillPerSecond * leverRate,
      helmPowered,
    )
    // Blowing the tanks takes power; flooding them only opens their vents
    const blowing = this.helm.actualBallast < tanksBefore
    const thrust = helmPowered ? this.helm.actualThrust : 0
    let draw = Math.abs(thrust) * this.balance.thrustDraw + (blowing ? this.balance.blowDraw : 0)
    const busy: SystemId[] = thrust !== 0 || blowing ? ['helm'] : []
    for (const [
      system,
      idleDraw,
    ] of this.idleDraws) {
      if (this.isPowered(system)) {
        draw += idleDraw
      }
    }
    if (working !== null) {
      draw += this.actionDraw(working)
      const system = Mission.actionSystem(working)
      if (system !== null) {
        busy.push(system)
      }
    }
    let burst = 0
    if (this.sonar.burstSeconds > 0) {
      burst += this.balance.sonarPingEnergy / this.balance.sonarPingSeconds
      busy.push('sonar')
    }

    if (this.reactor.step(seconds)) {
      this.events.push({
        kind: 'burst',
      })
      this.startFire('engine')
      this.openLeak('engine', this.balance.burstLeakSize)
    }
    if (this.grid.step(seconds, this.reactor.output, draw, burst)) {
      const system = this.random.pick(busy.filter((candidate) => this.breakers.isOn(candidate)))
        ?? this.random.pick(SYSTEMS.filter((candidate) => this.breakers.isOn(candidate)))
      if (system !== undefined) {
        this.tripBreaker(system)
      }
    }
    // Jobs done by hand go on through a blackout; anything on a breaker needs the battery
    if (working !== null && (Mission.actionSystem(working) === null || this.grid.live)) {
      this.work(working, seconds)
    }

    const weights = this.weights
    const collision = this.body.step(seconds, thrust, weights.total, weights.displacement, this.map, this.balance)
    if (collision !== null && collision.speed >= this.balance.collisionMinimumSpeed) {
      this.collide(collision)
    }
    this.checkMines()

    const seam = this.hull.step(seconds, this.body.depth, this.random.next())
    if (seam !== null) {
      const room = this.random.pick(ROOMS_BOW_TO_STERN)
      if (room !== undefined) {
        this.openLeak(room, seam)
      }
    }
    for (const room of this.fireWatch.step(seconds, this.random, this.lowOxygenShare(this.balance.lowOxygenFireGrowth))) {
      this.events.push({
        kind: 'fire',
        room: room,
      })
    }
    this.oxygen.step(seconds, this.fireWatch.totalSize)
    this.hydraulics.step(seconds, steering)
    this.sonar.step(seconds, this.time)
    // Thrown up, the Auto switch pings the moment a ping can go out: from the control room only, as by hand
    if (this.sonar.auto) {
      this.ping()
    }
    this.checkOutcome()
  }

  /** What each always-on system draws per second */
  private get idleDraws(): [SystemId, number][] {
    return [
      [
        'controlPanel',
        this.balance.controlPanelDraw,
      ],
      [
        'alarmPanel',
        this.balance.alarmPanelDraw,
      ],
      [
        'pilotPanel',
        this.balance.pilotPanelDraw,
      ],
      [
        'holdFuelGauge',
        this.balance.holdFuelGaugeDraw,
      ],
      [
        'damageBoard',
        this.balance.damageBoardDraw,
      ],
      [
        'reactorGauges',
        this.balance.engineGaugeDraw,
      ],
      [
        'steamGauges',
        this.balance.engineGaugeDraw,
      ],
      [
        'fuelGauges',
        this.balance.engineGaugeDraw,
      ],
      [
        'batteryGauges',
        this.balance.engineGaugeDraw,
      ],
    ]
  }

  /**
   * Energy per second a held action draws while it works.
   * @param action The action.
   */
  private actionDraw(action: HeldAction): number {
    switch (action.kind) {
      case 'oxygen':
        return this.oxygen.generatorDraw
      case 'hydraulics':
        return this.balance.hydraulicPumpDraw
      case 'weld':
        return this.balance.welderDraw
      case 'extract':
        return this.balance.armDraw
      case 'burn':
      case 'dump':
      case 'extinguish':
      case 'pump':
        return 0
    }
  }

  /**
   * The system a held action runs on, or null for one done by hand.
   * @param action The action.
   */
  private static actionSystem(action: HeldAction): SystemId | null {
    switch (action.kind) {
      case 'oxygen':
        return 'oxygenGenerator'
      case 'hydraulics':
        return 'hydraulicPump'
      case 'weld':
        return 'welder'
      case 'extract':
        return 'miningArm'
      case 'burn':
      case 'dump':
      case 'extinguish':
      case 'pump':
        return null
    }
  }

  /**
   * The share of its normal speed something runs at for how breathless the crew is: all of it above the oxygen's red
   * mark, down to its share at 0% oxygen.
   * @param shareAtZero Its share of normal speed at 0% oxygen.
   */
  private lowOxygenShare(shareAtZero: number): number {
    return 1 - this.breathlessness * (1 - shareAtZero)
  }

  /**
   * Does one step of a held action's work.
   * @param action The action, already checked to be unblocked.
   * @param seconds The length of the step.
   */
  private work(action: HeldAction, seconds: number): void {
    switch (action.kind) {
      case 'oxygen':
        this.oxygen.generate(seconds)
        return
      case 'hydraulics':
        this.hydraulics.pump(seconds)
        return
      case 'pump':
        this.pump(seconds * this.lowOxygenShare(this.balance.lowOxygenPumpSpeed))
        return
      case 'burn':
        if (this.reactor.feed(seconds)) {
          this.cargo.remove('methane')
          this.events.push({
            kind: 'burnt',
          })
        }
        return
      case 'dump':
        this.dump(action.resource, seconds)
        return
      case 'weld':
        if (this.hull.weld(action.leakId, seconds * this.lowOxygenShare(this.balance.lowOxygenWorkSpeed))) {
          this.holding = null
          this.events.push({
            kind: 'sealed',
          })
        }
        return
      case 'extinguish':
        if (this.fireWatch.extinguish(action.fireId, seconds * this.lowOxygenShare(this.balance.lowOxygenWorkSpeed))) {
          this.holding = null
          this.events.push({
            kind: 'extinguished',
          })
        }
        return
      case 'extract':
        this.extract(action.depositId, seconds)
    }
  }

  /**
   * Lands a foot on each stride the room strip's walking figure takes during this step: the figure changes step on
   * the mission clock and strides on every other change, so the feet fall in time with it, the first one as soon as
   * a walk sets off on a stride.
   * @param timeBefore The mission clock at the start of the step.
   */
  private landFeet(timeBefore: number): void {
    const last = Math.floor(this.time * CrewMember.STEPS_PER_SECOND)
    for (let change = Math.floor(timeBefore * CrewMember.STEPS_PER_SECOND); change <= last; change++) {
      if (change % 2 === 0 && change > this.lastStride) {
        this.lastStride = change
        this.events.push({
          kind: 'footstep',
          foot: this.footfalls % 2 === 0 ? 'left' : 'right',
        })
        this.footfalls++
      }
    }
  }

  /**
   * Pumps water out of the room the player stands in for one step, sounding at the start of each stroke. Lets go
   * once the room is dry with no leak left to refill it, as its water plate then leaves the screen under the
   * player's finger, so water coming back later isn't pumped without a new press.
   * @param seconds The length of the step.
   */
  private pump(seconds: number): void {
    const room = this.here
    if (room === null) {
      return
    }
    const strokesBefore = Math.ceil(this.pumpSeconds / Mission.PUMP_STROKE_SECONDS)
    this.pumpSeconds += seconds
    if (Math.ceil(this.pumpSeconds / Mission.PUMP_STROKE_SECONDS) > strokesBefore) {
      this.events.push({
        kind: 'pumped',
      })
    }
    this.hull.pump(room, seconds)
    if (this.hull.water[room] <= 0 && !this.hull.leaks.some((leak) => leak.room === room)) {
      this.holding = null
    }
  }

  /**
   * Works the arm on a deposit for one step, loading it into the hold once it comes free.
   * @param depositId The deposit, already checked to be in reach.
   * @param seconds The length of the step.
   */
  private extract(depositId: number, seconds: number): void {
    const deposit = this.deposits.find((candidate) => candidate.id === depositId)
    if (deposit === undefined) {
      return
    }
    if (this.extractDepositId !== depositId) {
      this.extractDepositId = depositId
      this.extractSeconds = 0
    }
    this.extractSeconds += seconds
    if (this.extractSeconds < this.extractTime(deposit.resource)) {
      return
    }
    deposit.extracted = true
    this.cargo.add(deposit.resource)
    this.extractDepositId = null
    this.extractSeconds = 0
    this.holding = null
    this.events.push({
      kind: 'extracted',
      resource: deposit.resource,
    })
  }

  /**
   * Lets cargo out of the hold for one step, one unit each time the dump's time per unit has passed. Work on a unit
   * carries over between presses of the same resource's button.
   * @param resource The resource let out, already checked to be aboard.
   * @param seconds The length of the step.
   */
  private dump(resource: ResourceKind, seconds: number): void {
    if (this.dumpResource !== resource) {
      this.dumpResource = resource
      this.dumpSeconds = 0
    }
    this.dumpSeconds += seconds
    if (this.dumpSeconds < this.balance.dumpSecondsPerUnit) {
      return
    }
    this.dumpSeconds = 0
    this.cargo.remove(resource)
    this.events.push({
      kind: 'dumped',
      resource: resource,
    })
  }

  /**
   * Seconds the arm needs to pull a resource free.
   * @param resource The resource.
   */
  extractTime(resource: ResourceKind): number {
    return RESOURCE_BALANCE[resource].extractSeconds * this.balance.extractTimeMultiplier
  }

  /**
   * Applies a hit against rock: hull damage, maybe a leak as large as the hit is hard, maybe a fire, and tripped
   * breakers in the room that hit.
   * @param collision The hit.
   */
  private collide(collision: Collision): void {
    const room = Mission.roomAt(collision.offset)
    const speed = collision.speed
    this.hull.damage(speed * this.balance.collisionDamagePerSpeed)
    this.events.push({
      kind: 'collision',
      speed: speed,
      room: room,
    })
    if (this.random.chance(speed * this.balance.collisionLeakChancePerSpeed)) {
      this.openLeak(room, speed / this.balance.collisionLeakFullSizeSpeed)
    }
    if (speed >= this.balance.collisionFireSpeed) {
      this.startFire(room)
    }
    this.tripBreakersIn(room, Math.round(speed * this.balance.collisionBreakersPerSpeed))
  }

  /**
   * Sets off every mine the hull has touched.
   */
  private checkMines(): void {
    const reachX = SubmarineBody.HALF_LENGTH + this.balance.mineRadius
    const reachY = SubmarineBody.HALF_HEIGHT + this.balance.mineRadius
    for (const mine of this.mines) {
      if (mine.detonated) {
        continue
      }
      const dx = mine.x - this.body.x
      const dy = mine.y - this.body.y
      if ((dx / reachX) ** 2 + (dy / reachY) ** 2 > 1) {
        continue
      }
      mine.detonated = true
      this.mineBlast(Mission.roomAt(Math.max(-SubmarineBody.HALF_LENGTH, Math.min(SubmarineBody.HALF_LENGTH, dx))))
      // The blast shoves the boat away from the mine
      const distance = Math.hypot(dx, dy) || 1
      this.body.velocityX -= (dx / distance) * this.balance.mineShoveSpeed
      this.body.velocityY -= (dy / distance) * this.balance.mineShoveSpeed
    }
  }

  /**
   * Applies a mine's blast against one room: hull damage, leaks (each the largest breach), a fire and tripped
   * breakers there.
   * @param room The room nearest the mine.
   */
  mineBlast(room: RoomId): void {
    this.hull.damage(this.balance.mineHullDamage)
    this.events.push({
      kind: 'mine',
      room: room,
    })
    for (let i = 0; i < Math.round(this.balance.mineLeaks); i++) {
      this.openLeak(room, 1)
    }
    this.startFire(room)
    this.tripBreakersIn(room, Math.round(this.balance.mineBreakers))
  }

  /**
   * Ends the mission once the boat is lost or has reached its destination.
   */
  private checkOutcome(): void {
    let outcome: MissionOutcome | null = null
    if (this.hull.strength <= 0) {
      outcome = Mission.loss('hull')
    } else if (this.hull.flood >= 100) {
      outcome = Mission.loss('flooded')
    } else if (this.oxygen.level <= 0) {
      outcome = Mission.loss('oxygen')
    } else if (this.reactor.fuel <= 0 && this.grid.battery <= 0 && this.cargo.units.methane <= 0) {
      outcome = Mission.loss('stranded')
    } else if (MissionMap.contains(this.body, this.map.destination)) {
      outcome = {
        kind: 'docked',
        money: this.cargo.value,
      }
    }
    if (outcome !== null) {
      this.end(outcome)
    }
  }

  /**
   * Ends the mission with an outcome and reports it; a mission already over keeps its outcome.
   * @param outcome How it ended.
   */
  end(outcome: MissionOutcome): void {
    if (this.outcome !== null) {
      return
    }
    this.outcome = outcome
    this.holding = null
    this.events.push({
      kind: 'ended',
      outcome: outcome,
    })
  }

  /**
   * Trips a breaker and reports it.
   * @param system The system cut off.
   */
  tripBreaker(system: SystemId): void {
    if (this.breakers.trip(system, this.random)) {
      this.events.push({
        kind: 'breaker',
        system: system,
      })
    }
  }

  /**
   * Trips some of the closed breakers in a room, picked at random.
   * @param room The room that was hit.
   * @param count How many breakers to trip.
   */
  private tripBreakersIn(room: RoomId, count: number): void {
    for (let i = 0; i < count; i++) {
      const system = this.random.pick(SYSTEMS.filter((candidate) => SYSTEM_ROOMS[candidate] === room && this.breakers.isOn(candidate)))
      if (system === undefined) {
        return
      }
      this.tripBreaker(system)
    }
  }

  /**
   * Opens a leak and reports it.
   * @param room Where the water comes in.
   * @param size How wide the breach is, where 1 is the largest; the largest unless told.
   */
  openLeak(room: RoomId, size = 1): void {
    this.hull.openLeak(room, size)
    this.events.push({
      kind: 'leak',
      room: room,
    })
  }

  /**
   * Starts or feeds a fire and reports it.
   * @param room Where it burns.
   */
  startFire(room: RoomId): void {
    this.fireWatch.ignite(room)
    this.events.push({
      kind: 'fire',
      room: room,
    })
  }

  /**
   * Whether the player stands in a room and the mission is still on.
   * @param room The room an action belongs to.
   */
  private canActIn(room: RoomId): boolean {
    return this.outcome === null && this.here === room
  }

  /**
   * Why an action can't be done from where the player is, or null when they are in its room.
   * @param room The room the action belongs to.
   */
  private roomBlocker(room: RoomId): string | null {
    return this.here === room ? null : `Only from ${ROOM_IN_SENTENCE[room]}`
  }

  /**
   * Why a system can't run, or null when it has power.
   * @param system The system.
   */
  private powerBlocker(system: SystemId): string | null {
    if (!this.breakers.isOn(system)) {
      return `${SYSTEM_NAMES[system]} breaker tripped`
    }
    return this.grid.live ? null : 'No power: the battery is flat'
  }

  /**
   * Why a tool job can't start, or null when the tool is in hand.
   * @param tool The tool the job needs.
   */
  private toolBlocker(tool: ToolId): string | null {
    return this.crew.tools.includes(tool) ? null : `No ${tool} in hand`
  }

  /**
   * An emergency that isn't tied to one leak, fire or breaker.
   * @param kind The kind of trouble.
   * @param severity How bad it is.
   * @param room Where it is dealt with.
   * @param message What the status panel says.
   */
  private emergency(kind: EmergencyKind, severity: EmergencySeverity, room: RoomId, message: string): Emergency {
    return {
      kind: kind,
      severity: severity,
      room: room,
      message: message,
    }
  }

  /**
   * Distance from the boat's centre to a point.
   * @param point The point.
   * @param point.x Metres from the left edge.
   * @param point.y Metres below the surface.
   */
  private distanceTo(point: {x: number,
    y: number}): number {
    return Math.hypot(point.x - this.body.x, point.y - this.body.y)
  }

  /**
   * The room at a point along the hull.
   * @param offset Metres from the boat's centre, positive towards the bow.
   */
  static roomAt(offset: number): RoomId {
    const share = (SubmarineBody.HALF_LENGTH - offset) / (SubmarineBody.HALF_LENGTH * 2)
    const index = Math.min(ROOMS_BOW_TO_STERN.length - 1, Math.max(0, Math.floor(share * ROOMS_BOW_TO_STERN.length)))
    return ROOMS_BOW_TO_STERN[index] ?? 'control'
  }

  /**
   * A lost mission's outcome.
   * @param cause Why it was lost.
   */
  private static loss(cause: LossCause): MissionOutcome {
    return {
      kind: 'lost',
      cause: cause,
    }
  }
}
