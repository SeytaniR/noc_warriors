/**
 * @file AiComponent.js
 * @description Pure ECS data factory for enemy AI behavior state machines.
 */

/**
 * Create an Ai component.
 * @param {object} [opts={}] - Enemy archetype AI settings.
 * @param {string} [opts.archetype='field_tech'] - Archetype key ('field_tech' | 'sales_rep' | future boss ID).
 * @param {boolean} [opts.isBoss=false] - True when spawned from the end-of-stage BOSSES pool.
 * @param {number} [opts.moveSpeed=170] - Patrol/chase speed (px/s).
 * @param {number} [opts.attackRange=75] - Horizontal range to trigger attack telegraph.
 * @param {number} [opts.telegraphDuration=0.35] - Windup time before strike.
 * @param {number} [opts.attackDuration=0.22] - Active strike window.
 * @param {number} [opts.recoverDuration=0.6] - Post-attack cooldown.
 * @param {number} [opts.scoreValue=100] - SLA points awarded when defeated.
 * @param {Array<string>} [opts.tauntKeys=[]] - Localized comic speech-bubble keys shown periodically by bosses.
 * @returns {object} Plain Ai component object.
 */
export function createAi({
  archetype = 'field_tech',
  isBoss = false,
  moveSpeed = 170,
  attackRange = 75,
  telegraphDuration = 0.35,
  attackDuration = 0.22,
  recoverDuration = 0.6,
  scoreValue = 100,
  tauntKeys = []
} = {}) {
  return {
    archetype,
    isBoss,
    moveSpeed,
    attackRange,
    telegraphDuration,
    attackDuration,
    recoverDuration,
    scoreValue,
    state: 'chase',
    stateTimer: 0,
    attackPattern: 'default',
    patternIndex: 0,
    bossPhase: 1,
    enragedAnnounced: false,
    slamPending: false,
    secondStageTriggered: false,
    transformFxTimer: 0,
    rangedSnipeCooldown: 0.7,
    tauntKeys: Array.isArray(tauntKeys) ? [...tauntKeys] : [],
    tauntTimer: 2.0,
    activeTauntText: '',
    activeTauntTimer: 0,
    lastTauntIdx: -1
  };
}
