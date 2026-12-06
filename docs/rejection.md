# Rejected ideas

Design ideas the user turned down or passed over, so they aren't proposed again. An idea here comes back only when something new defeats the reason it was cut; whoever brings it back names the entry and the new fact. Ideas that are only postponed live in the "Future" section of `docs/specs.md`, not here.

Each entry: the idea, the date, why it was cut, and what was chosen instead. Grouped by area, newest last.

## Scope

### Prototype only a small slice first

- **Date:** 2026-12-05
- **Why cut:** the user wants every idea in the spec, except "Future", in the prototype.
- **Instead:** the full prototype: every room, station and rule.

### A cargo quota per mission

- **Date:** 2026-12-05
- **Why cut:** the user wants missions to collect money only, for now.
- **Instead:** the money a mission makes is the value of the cargo sold at the dock; there is no minimum.

## Learning

### Hints on each station

- **Date:** 2026-12-05
- **Why cut:** the user wants no learning or teaching in the prototype "for the moment".
- **Instead:** controls carry only their names and status readouts.

### A guided first mission

- **Date:** 2026-12-05
- **Why cut:** no learning or teaching in the prototype "for the moment".
- **Instead:** the mission starts straight away.

### A how-to-play page

- **Date:** 2026-12-05
- **Why cut:** no learning or teaching in the prototype "for the moment".
- **Instead:** the home screen has only the title, the mission name and "Start mission".

## Screens and look

### A side cutaway of the whole boat with a walking crew figure

- **Date:** 2026-12-05
- **Why cut:** much more work and smaller controls than one room per screen.
- **Instead:** one room fills the screen, with a strip of the boat to walk between rooms.

### The "modern naval glass" and "industrial diesel" looks

- **Date:** 2026-12-05
- **Why cut:** the user chose the 1960s analog look.
- **Instead:** painted steel panels, cream dials, brass valve wheels, bakelite knobs, phosphor sonar.

### Designing for phones held sideways

- **Date:** 2026-12-05
- **Why cut:** the user chose portrait for phones (and desktop first for the prototype).
- **Instead:** desktop, plus phones held upright down to 360 px wide.

### A hatch drawing on the walking screen

- **Date:** 2026-12-06
- **Why cut:** the user wanted only the "Walking to…" plate between rooms.
- **Instead:** the plate alone, centred.

### A breaker box panel in each room

- **Date:** 2026-12-06
- **Why cut:** the user wanted each system's breaker lamp on that system's own panel, and panels in a row the same height.
- **Instead:** the lamp sits beside each panel's name plate, and the wires appear on the tripped panel.

### Wires shown in a pop-up opened from the breaker lamp, or under every panel's controls

- **Date:** 2026-12-06
- **Why cut:** a pop-up costs an extra tap; the user chose to fix the panel they look at.
- **Instead:** the wires lie over the dead controls, and go under them only where the controls still work by hand (helm levers, engine room valves and burn button, tool rack).

### One engine gauges breaker, shown on all four engine panels or in a breaker box of its own

- **Date:** 2026-12-06
- **Why cut:** the user wanted the engine room to work like every other room.
- **Instead:** each engine panel's gauges (reactor, steam, fuel, battery) have their own breaker.

### Annunciator windows, and two levels of threshold per alarm

- **Date:** 2026-12-06
- **Why cut:** the user wanted a lamp and a label per alarm; new red thresholds for every gauge would add about six balance values.
- **Instead:** green when clear, amber for a gauge in its warning zone, flashing red when something is broken.

### A separate Ready lamp beside the Ping button

- **Date:** 2026-12-06
- **Why cut:** the user wanted Ping to feel like a real button that shows it is ready.
- **Instead:** the button's rim lights green while a ping is ready.

### Money in the cargo manifest

- **Date:** 2026-12-06
- **Why cut:** the user wanted the manifest to match the load gauge.
- **Instead:** each resource's weight in tonnes; no worth column or total.

### Reordering only the room strip, not the boat

- **Date:** 2026-12-06
- **Why cut:** the crew marker and walking times would no longer match the strip.
- **Instead:** the new order (control, pilot, engine, maintenance, mining, damage) is the boat's layout from bow to stern, with the bow on the left of the strip.

## Controls

### A helm that moves the boat only while held

- **Date:** 2026-12-05
- **Why cut:** a solo player can't stay at the helm; the boat would stop whenever they left.
- **Instead:** the levers stay where they are set, and the boat keeps going with inertia.

### A bilge pump handle dragged up and down

- **Date:** 2026-12-06
- **Why cut:** the user wanted a button that pumps like a pump: press, let go, press again.
- **Instead:** each press pumps for about a second, then the button must be let go and pressed again.

## Rules

### Heat and steam pressure as two gauges

- **Date:** 2026-12-05
- **Why cut:** the same chore twice on one lever: a gauge that climbs with power and someone brings down.
- **Instead:** one steam pressure gauge, vented by hand.

### All repairs done in the damage control room

- **Date:** 2026-12-05
- **Why cut:** it cancels the pressure of walking to where the damage is.
- **Instead:** fires, leaks and breakers are dealt with in the room where they happen; damage control keeps the tool rack, the bilge pump and the damage board.

### Overfilling the battery trips breakers

- **Date:** 2026-12-05
- **Why cut:** a full battery tripping unrelated systems feels arbitrary to players.
- **Instead:** overfilling wastes energy; breakers trip when too many systems draw power at the same moment, and collisions and mine hits trip breakers in the room that got hit.

## Map

### A new generated map each run

- **Date:** 2026-12-05
- **Why cut:** harder to keep fair; some runs would be too easy or too hard.
- **Instead:** one hand-built map, Kestrel trench.

## Project

### Moving `docs/` to a `specs/` folder

- **Date:** 2026-12-06
- **Why cut:** the user prefers to keep files where they are.
- **Instead:** `docs/` holds the design (`specs.md`) and both logs.
