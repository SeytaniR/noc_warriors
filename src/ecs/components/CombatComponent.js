/**
 * @file CombatComponent.js
 * @description Pure ECS data factory tracking attack swings, combo steps,
 * standardized skill cooldowns (dash, skill1..3), Fury gauge, shield parry,
 * status debuffs (stun/slow), and active hitboxes.
 */

/**
 * Create a Combat component.
 * @param {object} [opts={}] - Combat parameters.
 * @param {'player' | 'enemy'} [opts.team='enemy'] - Faction identifier.
 * @param {number} [opts.baseDamage=20] - Base melee damage.
 * @param {number} [opts.fury=0] - Current ultimate Fury charge (0..100).
 * @param {number} [opts.maxFury=100] - Fury gauge ceiling.
 * @returns {object} Plain Combat component object.
 */
export function createCombat({
  team = 'enemy',
  baseDamage = 20,
  fury = 0,
  maxFury = 100
} = {}) {
  return {
    team,
    baseDamage,
    fury,
    maxFury,
    furyActiveTimer: 0,
    parryTimer: 0,
    comboStep: 0,
    comboResetTimer: 0,
    attackTimer: 0,
    attackDuration: 0,
    attackKind: 'none',
    attackHitIds: [],
    activeHitbox: null,
    cooldowns: {
      dash: 0,
      skill1: 0,
      skill2: 0,
      skill3: 0
    },
    holdMusicTimer: 0,
    slowTimer: 0,
    stomachAcheTimer: 0,
    stunTimer: 0,
    grapplePullTimer: 0,
    curseTimer: 0,
    curseTickTimer: 0,
    curseOwnerId: null,
    versatileBuffTimer: 0,
    ashMarkTimer: 0,
    guardianTimer: 0,
    petDamageBuffTimer: 0,
    petDamageBuffMult: 1,
    comboCount: 0,
    comboDecayTimer: 0,
    bestCombo: 0
  };
}
