/**
 * The cargo hold: what the arm has brought aboard, what it weighs and what it will sell for.
 */
import {RESOURCE_BALANCE} from '@/game/balance'
import {RESOURCES, type ResourceKind} from '@/game/catalog'

/**
 * Counts the units of each resource aboard. Cargo adds weight, which slows the boat.
 */
export class CargoHold {
  units: Record<ResourceKind, number> = {
    methane: 0,
    manganese: 0,
    cobalt: 0,
    gold: 0,
  } // units of each resource aboard

  /** Tonnes of cargo aboard */
  get mass(): number {
    return RESOURCES.reduce((sum, resource) => sum + this.units[resource] * RESOURCE_BALANCE[resource].mass, 0)
  }

  /** What the cargo sells for at the destination */
  get value(): number {
    return RESOURCES.reduce((sum, resource) => sum + this.units[resource] * RESOURCE_BALANCE[resource].value, 0)
  }

  /**
   * Whether one more unit fits under a weight limit.
   * @param resource The resource to load.
   * @param capacity The most tonnes the hold carries.
   */
  fits(resource: ResourceKind, capacity: number): boolean {
    return this.mass + RESOURCE_BALANCE[resource].mass <= capacity
  }

  /**
   * Loads one unit.
   * @param resource The resource loaded.
   */
  add(resource: ResourceKind): void {
    this.units[resource] += 1
  }

  /**
   * Unloads one unit. Returns false when there was none.
   * @param resource The resource taken out.
   */
  remove(resource: ResourceKind): boolean {
    if (this.units[resource] <= 0) {
      return false
    }
    this.units[resource] -= 1
    return true
  }
}
