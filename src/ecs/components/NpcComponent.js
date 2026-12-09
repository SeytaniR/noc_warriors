/**
 * @file NpcComponent.js
 * @description Pure ECS data component representing an interactive in-map NPC
 * mentor (such as Mestre Fernando) with proximity and vanish-transition state.
 */

/**
 * Create an NPC state component.
 * @param {Partial<{
 *   npcId: string,
 *   state: 'idle' | 'talking' | 'vanishing',
 *   interactRadius: number,
 *   playerInRange: boolean,
 *   animTimer: number,
 *   vanishTimer: number,
 *   waveCleared: number
 * }>} [overrides={}] - Initial property overrides.
 * @returns {object} NPC component data.
 */
export function createNpc(overrides = {}) {
  return {
    npcId: 'fernando',
    state: 'idle',
    interactRadius: 135,
    playerInRange: false,
    animTimer: 0,
    vanishTimer: 0,
    waveCleared: 1,
    ...overrides
  };
}
