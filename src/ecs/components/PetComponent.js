/**
 * @file PetComponent.js
 * @description Pure ECS data factory for NOC Intern Pet companions.
 * Tracks off-screen energy-drink errand states without methods or logic.
 */

/**
 * Create a Pet component.
 * @param {object} [opts={}] - Initial pet state options.
 * @param {string} [opts.petId='gilbert'] - Pet definition key from `PETS`.
 * @param {number | null} [opts.ownerId=null] - Hero entity ID owned by player.
 * @param {'leaving' | 'away' | 'returning' | 'delivering' | 'following'} [opts.state='leaving']
 * @param {number} [opts.exitDir=1] - Horizontal direction used to exit the arena.
 * @param {number} [opts.timer=0] - Remaining duration in the active state.
 * @returns {object} Plain Pet component object.
 */
export function createPet({
  petId = 'gilbert',
  ownerId = null,
  state = 'leaving',
  exitDir = 1,
  timer = 0
} = {}) {
  return {
    petId,
    ownerId,
    state,
    exitDir,
    timer,
    animTimer: 0,
    attackCooldownTimer: 0,
    attackAnimTimer: 0,
    announcedLeave: false,
    deliveredCount: 0
  };
}
