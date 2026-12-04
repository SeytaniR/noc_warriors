/**
 * @file World.js
 * @description Pure Entity-Component-System (ECS) World container.
 * Entities are numeric IDs; Components are plain data objects stored in
 * per-type Maps; Systems are ordered modules querying entity signatures.
 */

/**
 * Coordinates entity lifecycles, component storage, queries, and system execution.
 */
export class World {
  /**
   * @param {import('../core/EventBus.js').EventBus} eventBus - Shared event bus.
   * @param {Record<string, unknown>} [resources={}] - Shared immutable/service references (assets, input, viewport, arena).
   */
  constructor(eventBus, resources = {}) {
    this.eventBus = eventBus;
    this.resources = resources;

    /** @type {number} Auto-incrementing entity ID counter */
    this.nextEntityId = 1;
    /** @type {Set<number>} Currently alive entity IDs */
    this.entities = new Set();
    /** @type {Map<string, Map<number, object>>} Component name -> (Entity ID -> Component data) */
    this.components = new Map();
    /** @type {Set<number>} Entities queued for safe end-of-step removal */
    this.pendingDestroy = new Set();
    /** @type {Array<{ update?: Function, render?: Function }>} */
    this.updateSystems = [];
    /** @type {Array<{ render: Function }>} */
    this.renderSystems = [];
  }

  /**
   * Allocate and register a new entity ID.
   * @returns {number} Newly created entity ID.
   */
  createEntity() {
    const id = this.nextEntityId++;
    this.entities.add(id);
    return id;
  }

  /**
   * Attach a plain component data object to an entity.
   * @param {number} entityId - Target entity ID.
   * @param {string} name - Component key (e.g., 'transform').
   * @param {object} data - Pure JSON-like component data.
   * @returns {number} Entity ID for fluent chaining.
   */
  addComponent(entityId, name, data) {
    if (!this.entities.has(entityId)) return entityId;
    if (!this.components.has(name)) {
      this.components.set(name, new Map());
    }
    this.components.get(name).set(entityId, data);
    return entityId;
  }

  /**
   * Retrieve an entity's component data by name.
   * @template T
   * @param {number} entityId - Entity ID.
   * @param {string} name - Component name.
   * @returns {T | undefined} Component data or undefined.
   */
  getComponent(entityId, name) {
    return this.components.get(name)?.get(entityId);
  }

  /**
   * Check if an entity currently holds a component.
   * @param {number} entityId - Entity ID.
   * @param {string} name - Component name.
   * @returns {boolean} True if attached.
   */
  hasComponent(entityId, name) {
    return Boolean(this.components.get(name)?.has(entityId));
  }

  /**
   * Detach a component from an entity.
   * @param {number} entityId - Entity ID.
   * @param {string} name - Component name.
   */
  removeComponent(entityId, name) {
    this.components.get(name)?.delete(entityId);
  }

  /**
   * Mark an entity for destruction at the end of the current update cycle
   * so iterating systems never observe mutated sets mid-loop.
   * @param {number} entityId - Entity ID to destroy.
   */
  destroyEntity(entityId) {
    this.pendingDestroy.add(entityId);
  }

  /**
   * Immediately purge queued destroyed entities and all their components.
   */
  flushDestroyed() {
    if (this.pendingDestroy.size === 0) return;
    for (const id of this.pendingDestroy) {
      this.entities.delete(id);
      for (const store of this.components.values()) {
        store.delete(id);
      }
    }
    this.pendingDestroy.clear();
  }

  /**
   * Query all living entities possessing every listed component name.
   * Iterates over the smallest component store first for minimal overhead.
   * @param {...string} names - Required component keys.
   * @returns {number[]} Matching entity IDs.
   */
  query(...names) {
    if (names.length === 0) return [...this.entities];

    const stores = [];
    for (const name of names) {
      const store = this.components.get(name);
      if (!store || store.size === 0) return [];
      stores.push(store);
    }

    // Sort smallest store first to minimize membership checks
    stores.sort((a, b) => a.size - b.size);
    const [smallest, ...others] = stores;
    const result = [];

    for (const entityId of smallest.keys()) {
      if (this.pendingDestroy.has(entityId)) continue;
      let match = true;
      for (let i = 0; i < others.length; i++) {
        if (!others[i].has(entityId)) {
          match = false;
          break;
        }
      }
      if (match) result.push(entityId);
    }

    return result;
  }

  /**
   * Register an update and/or render system in execution order.
   * @param {{ update?: Function, render?: Function }} system - System instance.
   * @returns {World} Self for chaining.
   */
  addSystem(system) {
    if (typeof system.update === 'function') {
      this.updateSystems.push(system);
    }
    if (typeof system.render === 'function') {
      this.renderSystems.push(system);
    }
    return this;
  }

  /**
   * Advance all registered update systems by fixed timestep `dt`.
   * @param {number} dt - Simulation step in seconds.
   */
  update(dt) {
    for (const system of this.updateSystems) {
      system.update(this, dt);
    }
    this.flushDestroyed();
  }

  /**
   * Execute all registered render systems onto the 2D canvas context.
   * @param {CanvasRenderingContext2D} ctx - Target 2D drawing context.
   */
  render(ctx) {
    for (const system of this.renderSystems) {
      system.render(this, ctx);
    }
  }

  /**
   * Clear all entities and components while preserving registered systems.
   */
  clearEntities() {
    this.entities.clear();
    this.pendingDestroy.clear();
    this.components.clear();
    this.nextEntityId = 1;
  }
}
