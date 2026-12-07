# Summary

- The game is about a crew that needs to manage a submarine
- The goal is to start from point A, collect resources and go to point B
- Each mission has a map with zones where to get different resources to mine. The most expensive resources are harder to extract and get to. You need to have enough fuel to reach the destination.
- Reaching point B sells the cargo; for now the mission's result is the money it brings (no upgrades yet)
- Everything aboard has weight: the submarine itself, the water in its ballast tanks, its fuel, its cargo and any flood water. Heavier than the water it displaces, the submarine sinks and is slow to get going; lighter, it rises and moves more easily, up to a quarter faster ahead. Its weight never drives it up or down faster than 2.5 m/s. Different resources weigh differently (the more expensive the resource, the heavier)
- The hull is damaged if the submarine:
  - Goes below its allowed depth
  - Collides with the environment or a mine
- These events provoke emergencies (fires, leaks, tripped breakers) that are handled where they happen: a fire in the engine room is put out in the engine room
- There is a limited amount of fuel to use for the whole mission
- Only one cheap resource, methane ice, can be "converted" into fuel, by feeding it into the reactor in the engine room (a few seconds' hold per unit). Carrying it is insurance that costs weight to trim and cargo space you could fill with something worth more.
- Energy is generated in the reactor and stored in a battery with a maximum capacity. The reactor generates constant energy depending on the setting of a valve. Other systems in the submarine consume that energy.
  - Overfilling the battery just wastes the extra energy
  - Everything that uses energy has a circuit breaker. Breakers trip when too many systems draw power at the same moment (for example welding, pinging sonar and running the robotic arm all at once), and a tripped breaker is reset by matching its wires
  - Collisions and mine hits trip a few breakers in the room that got hit
  - If the battery runs flat, all systems shut down until it recharges a little
- The submarine is divided into rooms/sections
- Players can move between rooms/sections of the submarine so they can perform different tasks. But moving from room to room takes time.
- Clear ways to lose: oxygen reaches 0, hull reaches 0, the sub floods (the water in all rooms together reaches full), or both fuel and energy run out with no methane ice left to burn.
- Before anything else the game asks the player's name (at most 20 characters) and won't go on without one. The browser keeps it, and the home screen's settings change it

# Balance

- The game is balanced for the number of players: with one player it is easy and forgiving, and the more players, the more difficult it gets
- Every balancing value lives in one file, `src/game/balance.ts`. A value either stays the same for every crew or slides from its one-player value to its full-crew (4 players) value
- The prototype is single player: one player carries every task alone. Adding `?crew=2` to `?crew=4` to the address tries the harder balance of a bigger crew
- With one player, the room strip lights a lamp on every room that has an emergency. Bigger crews don't get the lamps
- Every player carries one tool at a time, whatever the size of the crew
- A breaker's wire puzzle has four wires more than the crew size: 5 for one player, 8 for a full crew
- Only a solo player can pause (the Pause button, P or Escape, and sending the tab into the background): a crew can't stop the boat for one of them
- Leaving a mission under way always asks first ("Leave the mission?"), whether from the Paused dialog, the browser's back button or closing the tab; a solo mission waits while it asks, a crew's runs on. A finished mission leaves at once
- No damage is beyond repair: damage can make things hard, but a player who sets off at once with the right tool can always seal any leak, put out any fire and pump any room dry before the boat is lost. Tests hold every crew size to it: the extinguisher always puts a fire out faster than it grows, the pump always gains on the largest breach, and the largest breaches a mine opens are sealed and pumped dry over the longest trip (damage in the bow room while the player stands there, the farthest from the tool cabinet) before the boat floods

# Rooms

From bow to stern: control room, pilot station, engine room, maintenance, mining room, damage control. Walking takes time for each room crossed. A mission starts in the control room.

Each panel of a powered system has its breaker lamp beside its name. A tripped breaker is reset by matching its wires on that panel: over its dead controls, or under controls that still work by hand without power (the helm's levers, the engine room's valves and burn button, the tool rack).

## Control room

- Navigator: sees the full map, the destination but not live obstacles. The chart shows charted rock, the resource zones, the depth limit and the dock; the submarine's plotted position and track need the chart's power. The submarine's mark holds steady, never blinking
- Sonar: sends a ping that shows obstacles, resources and mines. The ping button carries no word: the ring of 12 lamps round it glows green while a ping is ready, goes dark after a ping and relights one by one through the wait. Each ping costs about 5% of the battery, reaches a set distance around the submarine and can't be used again for 4 seconds. Results fade after about 4 seconds, so the navigator has to read them and call them out to the pilot fast
- Panel: sees indicators for all systems at once. Sees all the current emergencies that need to be handled. Uses constant energy
- Alarms: a panel of its own, on its own breaker, to the right of the panel. Each alarm has a lamp: green when all is well, amber for a gauge in its warning zone, flashing red when something is broken (fire, leak, tripped breaker, reactor shut down, below the depth limit, flat battery). Uses constant energy

## Pilot station

- Helm: two levers. Thrust drives the submarine ahead or astern. Ballast sets how full the ballast tanks are: flooding them makes the submarine heavier so it sinks, blowing them makes it lighter so it rises, straight up or down without going ahead. Movement has inertia. The levers stay where they are set, so the submarine keeps its course and its ballast while the pilot is elsewhere. Thrust uses energy while its lever is away from zero. Blowing the tanks uses energy while they empty and flooding them is free, so without power the tanks can be flooded but not blown
- Indicators: sees speed, buoyancy (how much heavier or lighter the submarine is than the water it displaces, in tonnes) and depth, with a warning lamp near and below the depth limit. Uses constant energy

## Engine room

- Reactor: it generates the energy in the submarine. More power means more steam pressure and more fuel used. Drag in circles to turn the power valve, a crank wheel (the vent valve is a handwheel)
- Steam: high power builds steam pressure (heat and steam are one gauge). Releasing pressure is done by hand by turning the vent valve (doesn't use energy). If nobody vents it, a pipe bursts: the reactor shuts down for a few seconds, and the engine room catches fire and starts leaking
- Fuel: feed methane ice from the hold into the reactor
- Battery: the charge and the load, with the load's red zone where breakers trip
- The gauges of each of the four panels (reactor, steam, fuel, battery) have their own breaker

## Maintenance room

- Oxygen generator: hold a button to increase oxygen supply, which runs out over time. The later you push, the more energy it uses. Uses energy only when used
- Hydraulics: keep the hydraulic pressure up so the submarine can be steered. Steering (the thrust or the ballast tanks moving) uses about 2% pressure per second and the system also leaks on its own (about 0.5% per second for a bigger crew, much less for one player). Below 30% the thrust and the tanks move slowly, at 0 they stop responding. Holding the pump refills it. Uses energy only when used

## Mining room

- Robotic arm: collect resources from the environment. It requires the submarine to be steady. The arm camera shows the seabed near the submarine and the deposits within reach; hold to extract. Uses energy only when used

## Damage control

- Damage board: shows the fires, leaks, tripped breakers and water level in every room; every lit lamp on it flashes red
- Tool rack: the welder, the extinguisher and the pump are kept here, each behind its own glass door in a cabinet (every door hinged on the same side), and carried to where they're needed; a taken tool leaves its door open. A player carries one tool at a time, so changing tools means a walk back to the cabinet. The room strip shows the tool in hand at its right, before its buttons: the tool's cabinet drawing in a small dark window, or an empty brass hook
- Flooding: each leak lets water into its own room. The water stays in that room (it doesn't spread to the rooms beside it) and stays after the leak is welded, until it is pumped out there. Each room shows its water level beside its fire and leak plates. Flood water counts as weight like cargo does, so a leak makes the sub sink and slows it until the ballast makes up for it or the water is pumped out. The flooding alarm follows the water in all rooms together, and the sub floods when that total reaches full
- Breach size: every leak is a breach of some size. The harder the hit, the larger the breach, the largest from 5 m/s up; a mine always opens the largest, a burst steam pipe a half-size one, and a seam opened by depth is larger the farther below the limit. A larger breach lets water in faster and takes longer to weld. The leak's plate shows its size on a red gauge that shrinks as it is welded, and it lets less water in as it shrinks
- Repair leaks by welding where the leak is. Uses energy only when used (hold to weld). Welding is never blocked, but it is slower the deeper the room's water (less so with one player)
- Pump water out of the room it is in, with the pump carried there from the rack. Doesn't use energy (hold to pump)
- With a full crew the largest breach needs two players at once: one person pumping only just gains on its water (faster on a smaller breach), so one player welds while another pumps. With one player, water comes in more slowly and pumping gains on an open leak, so a solo player welds first, then walks back to change the welder for the pump
- Put out fires where they burn. Active fires consume more oxygen (hold to put out fire)
- Reset breakers (wire matching) on the panel of the system that tripped, in its room

## Depth

- Below the depth limit the hull loses health every second, faster the deeper you go, with a warning (creaking, a red gauge) in the last 10% before the limit. Each second below the limit also has a chance to open a leak, a larger breach the farther below the limit
