import {describe, it, expect, vi, afterEach} from 'vitest'
import {ROOMS_BOW_TO_STERN, type RoomId} from '@/game/catalog'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {Mission, type MissionEvent, type MissionOptions} from '@/game/mission'
import type {HostPayload, InputMessage} from '@/net/crew_message'
import {HostRelay} from '@/net/host_relay'
import {SnapshotFollower} from '@/net/snapshot_follower'

const PUBLISH_SECONDS = 0.2 // how often the host publishes its state

/** A host and one crewmate on another computer, joined by a link that delivers everything a while after it is sent */
interface CrewPair {
  host: Mission // the host's mission, crew member 0
  client: Mission // the crewmate's mission, crew member 1
  played: MissionEvent[] // every event the crewmate's computer played, in order
  tick: () => void // steps both computers once and delivers what is due
}

/**
 * Sets up a host and a crewmate over a delayed link: the host applies the crewmate's actions as they arrive and
 * publishes its state 5 times a second, and the crewmate follows it.
 * @param delaySeconds How long anything takes to cross the link.
 */
function crewPair(delaySeconds = 0.15): CrewPair {
  const options: MissionOptions = {
    layout: KESTREL_TRENCH,
    crewSize: 2,
    seed: 1,
    crewMembers: 2,
  }
  const host = new Mission(options)
  const client = new Mission({
    ...options,
    localMember: 1,
    authority: false,
  })
  const relay = new HostRelay(host)
  const follower = new SnapshotFollower(client)
  const toHost: {due: number,
    message: InputMessage}[] = []
  const toClient: {due: number,
    payload: HostPayload}[] = []
  const played: MissionEvent[] = []
  let clock = 0
  let sincePublished = 0
  client.onLocalInput = (input) => {
    toHost.push({
      due: clock + delaySeconds,
      message: follower.record(input),
    })
  }
  const tick = (): void => {
    clock += Mission.STEP_SECONDS
    while (toHost[0] !== undefined && toHost[0].due <= clock) {
      relay.receive(1, toHost[0].message)
      toHost.shift()
    }
    relay.applyQueued()
    host.step(Mission.STEP_SECONDS)
    relay.takeEvents()
    sincePublished += Mission.STEP_SECONDS
    if (sincePublished >= PUBLISH_SECONDS - 1e-9) {
      sincePublished = 0
      // Through JSON, as through the database
      toClient.push({
        due: clock + delaySeconds,
        payload: JSON.parse(JSON.stringify(relay.payload)) as HostPayload,
      })
    }
    while (toClient[0] !== undefined && toClient[0].due <= clock) {
      played.push(...follower.receive(toClient[0].payload))
      toClient.shift()
    }
    client.step(Mission.STEP_SECONDS)
    played.push(...follower.takeEvents())
  }
  return {
    host: host,
    client: client,
    played: played,
    tick: tick,
  }
}

/**
 * Runs a crew pair for a while.
 * @param pair The host and crewmate.
 * @param seconds How long.
 */
function run(pair: CrewPair, seconds: number): void {
  for (let time = 0; time < seconds; time += Mission.STEP_SECONDS) {
    pair.tick()
  }
}

/**
 * Stands a crew member in a room at once, on both computers.
 * @param pair The host and crewmate.
 * @param index The crew member.
 * @param room Where to stand.
 */
function place(pair: CrewPair, index: number, room: RoomId): void {
  for (const mission of [
    pair.host,
    pair.client,
  ]) {
    const member = mission.crewMembers[index]
    if (member === undefined) {
      throw new Error(`The test expects crew member ${index}`)
    }
    member.destination = room
    member.position = ROOMS_BOW_TO_STERN.indexOf(room)
  }
}

describe('SnapshotFollower', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should number a returning player\'s actions above every number of their earlier visit, which the host still confirms', () => {
    const now = vi.spyOn(Date, 'now')
    now.mockReturnValue(1_000_000)
    const earlier = new SnapshotFollower(crewPair().client)
    let last = 0
    for (let i = 0; i < 300; i++) {
      last = earlier.record({
        kind: 'thrust',
        value: i / 300,
      }).seq
    }

    // Back a second later, in a fresh game
    now.mockReturnValue(1_001_000)
    const returning = new SnapshotFollower(crewPair().client)

    expect(returning.record({
      kind: 'thrust',
      value: 0.5,
    }).seq).toBeGreaterThan(last)
  })

  it('should not snap back a lever being dragged while the host\'s states arrive', () => {
    const pair = crewPair()
    place(pair, 1, 'pilot')

    for (let i = 1; i <= 60; i++) {
      const value = i / 60
      pair.client.setThrust(value)
      pair.tick()
      expect(pair.client.helm.thrust).toBe(value)
    }

    run(pair, 1)
    expect(pair.host.helm.thrust).toBe(1)
    expect(pair.client.helm.thrust).toBe(1)
  })

  it('should add up a wheel turned while the host\'s states arrive, each turn once', () => {
    const pair = crewPair()
    place(pair, 1, 'engine')
    const start = pair.host.reactor.power
    const turn = -0.02
    const expected = start + ((60 * turn) / (Math.PI * 2)) * pair.host.balance.powerPerValveTurn
    expect(expected).toBeGreaterThan(0)

    for (let i = 0; i < 60; i++) {
      pair.client.turnPowerValve(turn)
      pair.tick()
    }
    run(pair, 1)

    expect(pair.host.reactor.power).toBeCloseTo(expected, 10)
    expect(pair.client.reactor.power).toBeCloseTo(expected, 10)
  })

  it('should end on the crewmate\'s computer a hold the host refused', () => {
    const pair = crewPair()
    place(pair, 0, 'maintenance')
    place(pair, 1, 'maintenance')
    pair.host.oxygen.level = 50
    pair.client.oxygen.level = 50
    // Both grab the oxygen generator at once: the host's hand is there first
    pair.host.hold({
      kind: 'oxygen',
    })
    pair.client.hold({
      kind: 'oxygen',
    })
    expect(pair.client.holding).toEqual({
      kind: 'oxygen',
    })

    run(pair, 1)

    expect(pair.client.holding).toBeNull()
    expect(pair.client.holderOf({
      kind: 'oxygen',
    })).toBe(0)
    expect(pair.host.crewMembers[1]?.holding).toBeNull()
  })

  it('should play every event once, the player\'s own from its own mission and the crewmate\'s from the host\'s', () => {
    const pair = crewPair()
    place(pair, 0, 'damage')
    place(pair, 1, 'damage')

    pair.client.takeTool('welder')
    pair.host.takeTool('pump')
    run(pair, 1)
    pair.client.walkTo('engine')
    pair.host.walkTo('mining')
    run(pair, 4)

    const told = pair.played.filter((event) => event.kind === 'taken' || event.kind === 'arrived')
    expect(told).toEqual([
      {
        kind: 'taken',
        tool: 'welder',
        member: 1,
      },
      {
        kind: 'taken',
        tool: 'pump',
        member: 0,
      },
      {
        kind: 'arrived',
        room: 'mining',
        member: 0,
      },
      {
        kind: 'arrived',
        room: 'engine',
        member: 1,
      },
    ])
  })

  it('should keep a tool taken and a lever set just before walking off, while the host hasn\'t confirmed them', () => {
    // A slow link, so states the host published before hearing of them arrive while the player walks
    const pair = crewPair(0.5)
    place(pair, 1, 'damage')
    pair.client.takeTool('welder')
    pair.client.walkTo('engine')

    for (let time = 0; time < 2; time += Mission.STEP_SECONDS) {
      pair.tick()
      expect(pair.client.crew.tools).toEqual(['welder'])
    }

    // Set at once on arriving, while the host still sees the player on the way
    const lever = crewPair(0.5)
    lever.client.walkTo('pilot')
    while (lever.client.here !== 'pilot') {
      lever.tick()
    }
    lever.client.setThrust(0.8)
    lever.client.walkTo('control')
    for (let time = 0; time < 2; time += Mission.STEP_SECONDS) {
      lever.tick()
      expect(lever.client.helm.thrust).toBe(0.8)
    }
    expect(lever.host.helm.thrust).toBe(0.8)
  })

  it('should let go of the job held on walking off, though the host hasn\'t heard of the walk by the time the player arrives', () => {
    const pair = crewPair(0.8)
    place(pair, 1, 'maintenance')
    pair.host.oxygen.level = 50
    pair.client.oxygen.level = 50
    pair.client.hold({
      kind: 'oxygen',
    })
    run(pair, 3)
    expect(pair.host.crewMembers[1]?.holding).toEqual({
      kind: 'oxygen',
    })

    pair.client.walkTo('engine')
    let arrived = false
    for (let time = 0; time < 2.5; time += Mission.STEP_SECONDS) {
      pair.tick()
      arrived ||= pair.client.here === 'engine'
      expect(pair.client.holding).toBeNull()
    }
    expect(arrived).toBe(true)
  })

  it.each([
    0.05,
    0.15,
    0.3,
  ])('should sound each stroke of the player\'s pump once, over a link of %s s', (delaySeconds) => {
    const pair = crewPair(delaySeconds)
    place(pair, 1, 'damage')
    pair.client.takeTool('pump')
    run(pair, 1)
    pair.host.hull.water.damage = 30
    pair.client.hull.water.damage = 30
    pair.played.length = 0

    pair.client.hold({
      kind: 'pump',
    })
    run(pair, 3.5)

    const strokes = pair.played.filter((event) => event.kind === 'pumped' && event.member === 1)
    expect(pair.client.crew.pumpSeconds).toBeGreaterThan(3)
    expect(strokes).toHaveLength(Math.ceil(pair.client.crew.pumpSeconds / Mission.PUMP_STROKE_SECONDS))
  })

  it('should keep the player\'s walk under way going, though the host still sees them behind', () => {
    const pair = crewPair()
    pair.client.walkTo('damage')
    let last = pair.client.crew.position

    for (let time = 0; pair.client.here !== 'damage'; time += Mission.STEP_SECONDS) {
      if (time > 10) {
        throw new Error('The walk never ended')
      }
      pair.tick()
      expect(pair.client.crew.position).toBeGreaterThanOrEqual(last)
      last = pair.client.crew.position
    }

    run(pair, 1)
    expect(pair.host.crewMembers[1]?.room).toBe('damage')
  })
})
