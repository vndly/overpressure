/**
 * The air aboard: breathed by the crew, burnt by fires, topped up by the oxygen generator.
 */
import type {Balance} from '@/game/balance'

/**
 * The oxygen level. It drains on its own and faster while fires burn; the generator refills it,
 * and costs more energy the lower the level has fallen.
 */
export class OxygenSupply {
  level = 100 // from 0 (the crew suffocates) to 100
  private readonly balance: Balance // the mission's balance values

  /**
   * Starts with a full supply.
   * @param balance The mission's balance values.
   */
  constructor(balance: Balance) {
    this.balance = balance
  }

  /** Energy per second the generator draws now: the later it runs, the more it costs */
  get generatorDraw(): number {
    return this.balance.oxygenDraw * (1 + (100 - this.level) * this.balance.oxygenLateCostPerPercent)
  }

  /**
   * Drains the supply for one step.
   * @param seconds The length of the step.
   * @param fireSize The sizes of every burning fire added up, where 1 is one fully grown fire.
   */
  step(seconds: number, fireSize: number): void {
    const drain = this.balance.oxygenDrainPerSecond + fireSize * this.balance.oxygenPerFirePerSecond
    this.level = Math.max(0, this.level - drain * seconds)
  }

  /**
   * Runs the generator for one step.
   * @param seconds The length of the step.
   */
  generate(seconds: number): void {
    this.level = Math.min(100, this.level + this.balance.oxygenFillPerSecond * seconds)
  }
}
