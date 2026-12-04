/**
 * @file EventBus.js
 * @description Lightweight synchronous publish/subscribe event bus.
 * Decouples ECS systems from audio synthesizers, HUD updates, and modals
 * without introducing global state or circular dependencies.
 */

/**
 * Central event dispatcher for decoupled cross-module communication.
 */
export class EventBus {
  constructor() {
    /** @type {Map<string, Set<Function>>} */
    this.listeners = new Map();
  }

  /**
   * Subscribe a callback to a named event.
   * @param {string} event - Event channel name (e.g., 'combat:hit').
   * @param {Function} fn - Handler invoked with event payload.
   * @returns {Function} Unsubscribe helper for cleanup.
   */
  on(event, fn) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(fn);
    return () => this.off(event, fn);
  }

  /**
   * Remove a specific listener from an event channel.
   * @param {string} event - Event channel name.
   * @param {Function} fn - Previously registered callback.
   */
  off(event, fn) {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(fn);
    if (set.size === 0) {
      this.listeners.delete(event);
    }
  }

  /**
   * Emit an event synchronously to all registered listeners.
   * Iterates over a shallow copy so listeners can safely unsubscribe mid-emit.
   * @param {string} event - Event channel name.
   * @param {unknown} [payload] - Optional event data payload.
   */
  emit(event, payload) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of [...set]) {
      fn(payload);
    }
  }

  /**
   * Remove all listeners across all channels.
   */
  clear() {
    this.listeners.clear();
  }
}
