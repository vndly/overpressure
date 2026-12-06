/**
 * The helm's two levers: thrust (ahead and astern) and dive (down and up).
 */

/**
 * The levers the pilot sets and the positions the hydraulics have actually moved them to.
 * Levers stay where they are set, so the boat keeps its course while the pilot is elsewhere.
 */
export class Helm {
  thrust = 0 // where the thrust lever is set, from -1 (full astern) to 1 (full ahead)
  dive = 0 // where the dive lever is set, from -1 (full rise) to 1 (full dive)
  actualThrust = 0 // where the hydraulics have got the thrust to
  actualDive = 0 // where the hydraulics have got the dive planes to

  /**
   * Sets the thrust lever.
   * @param value From -1 (full astern) to 1 (full ahead); clamped.
   */
  setThrust(value: number): void {
    this.thrust = Math.min(1, Math.max(-1, value))
  }

  /**
   * Sets the dive lever.
   * @param value From -1 (full rise) to 1 (full dive); clamped.
   */
  setDive(value: number): void {
    this.dive = Math.min(1, Math.max(-1, value))
  }

  /**
   * Moves the actual positions towards the levers for one step. Returns true while either moved,
   * which is when the hydraulics are being used.
   * @param seconds The length of the step.
   * @param speed How far a lever's position can move in one second.
   */
  step(seconds: number, speed: number): boolean {
    const reach = speed * seconds
    const thrustBefore = this.actualThrust
    const diveBefore = this.actualDive
    this.actualThrust = Helm.approach(this.actualThrust, this.thrust, reach)
    this.actualDive = Helm.approach(this.actualDive, this.dive, reach)
    return this.actualThrust !== thrustBefore || this.actualDive !== diveBefore
  }

  /**
   * Moves a value towards a target by at most a given amount.
   * @param value Where it is.
   * @param target Where it should get to.
   * @param reach The most it may move.
   */
  private static approach(value: number, target: number, reach: number): number {
    if (Math.abs(target - value) <= reach) {
      return target
    }
    return value + Math.sign(target - value) * reach
  }
}
