# Summary

- The game is about a crew that needs to manage a submarine
- The goal is to start from point A, collect resources and go to point B
- Each mission has a map with zones where to get different resources to mine. The most expensive resources are harder to extract and get to. You need to have enough fuel to reach the destination.
- The submarine goes slower the more cargo is in it. Different resources have different densities (the more expensive the resource, the heavier)
- The hull is damaged if the submarine:
  - Goes below its allowed depth
  - Collides with the environment or a mine
- These events provoke emergencies that require handling in the damage control room
- There is a limited amount of fuel to use for the whole mission
- Some types of resources in the cargo can be "converted" into fuel for the submarine
- Energy is generated in the reactor. The submarine has a maximum energy capacity. The reactor generates constant energy depending on the setting of a lever. Other systems in the submarine consume that energy. If you go over the limit, random circuit breakers of some systems will trip, which need to be fixed. Going over the limit removes energy generated (to avoid constantly being over the limit). Everything that uses energy has a circuit breaker associated. If there is no energy collected to be used, all systems shutdown.
- The submarine is divided into rooms/sections
- Players can move between rooms/sections of the submarine so they can perform different tasks. But moving from room to room takes time.
- Clear ways to lose: oxygen reaches 0, hull reaches 0, the sub floods, or both fuel and energy run out.

# Rooms

## Control room

- Navigator: sees the full map, the destination but not live obstacles.
- Sonar: sends a ping that shows obstacles, resources and mines. Ping results should fade after a few seconds. Uses energy only when used
- Panel: sees indicators for all systems at once. Sees all the current emergencies that need to be handled. Uses constant energy

## Pilot station

- Helm: controls the direction in which the submarine is going (forward/backward, up/down). Movement has inertia. Uses energy only when used
- Panel: sees speed, heading and depth. Uses constant energy

## Engine room

- Reactor: it generates the energy in the submarine. More power means more heat and more fuel used. Drag in circles to turn a valve
- Cooling: removes heat from the reactor, otherwise it overheats. In which case it shuts down for a few seconds and causes a fire in the engine room. Uses energy only when used
- Pipes and valves: release pressure in the steam or air lines. High energy output builds steam pressure, and if nobody vents it a pipe bursts and causes a leak that needs to be repaired. Releasing pressure is done by hand (doesn't use energy). Drag in circles to turn a valve

## Maintenance room

- Oxygen generator: hold a button to increase oxygen supply, which runs out over time. The later you push, the more energy it uses. Uses energy only when used
- Hydraulics: keep the hydraulic pressure up so the submarine can be steered. Uses energy only when used

## Mining room

- Robotic arm: collect resources from the environment. It requires the submarine to be steady. Uses energy only when used

## Damage control

- Repair leaks by welding. Uses energy only when used (hold to weld)
- Pump water out. Uses energy only when used (drag up and down to pump)
- Put out fires. Active fires consume more oxygen (hold to put out fire)
- Reset breakers (wire matching)

# Future

- Add more complexity to the maps:
  - Animals that patrol and can damage the submarine
  - Currents that move the submarine away from its path
- The player creating the game is the captain. It's the one that selects the missions, spends money, etc
- If lost, the submarine can surface and get a GPS position to know where you are
- The more tasks players are assigned to, the more money they get when selling the cargo
- Another alternative for energy: overfilling wastes energy but it doesn't trip any circuit breakers.
- If a mission is completed, the cargo can be sold. The money can be used to:
  - Increase size of cargo
  - Improve hull to allow to go deeper
  - Improve fuel tanks (to go longer)
  - Improve batteries (max energy capacity)
  - Improve sonar (uses less energy)
  - Faster travel between rooms
  - Use less energy in some systems
  - Automation (auto-pump, auto-oxygen)
  - Better cooling
  - Faster mining
