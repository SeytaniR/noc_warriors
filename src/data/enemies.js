/**
 * @file enemies.js
 * @description Pure gameplay data & balancing table for NOC incident enemy and boss pools.
 */

/**
 * @typedef {object} BossDefinition
 * @property {string} id - Unique boss archetype ID (e.g., `'firewall_titan'`).
 * @property {string} sheetKey - Registered sprite sheet asset key (`2x2` `512x512` RGBA PNG).
 * @property {true} isBoss - Marks entity as end-of-stage boss (`ai.isBoss = true`).
 * @property {number} minStage - Earliest procedural stage where this boss can be drafted.
 * @property {number} spawnWeight - Relative draft weight in the eligible boss pool.
 * @property {number} maxHp - Base max HP before `computeStageDifficulty` scaling.
 * @property {number} moveSpeed - Base horizontal chase speed (px/s).
 * @property {number} damage - Base attack damage before stage scaling.
 * @property {number} attackRange - Engagement range in world pixels.
 * @property {number} telegraphDuration - Attack telegraph windup in seconds.
 * @property {number} attackDuration - Active strike duration in seconds.
 * @property {number} recoverDuration - Post-attack vulnerability window in seconds.
 * @property {number} scoreValue - Base SLA points awarded on boss defeat (multiplied by `scoreMult` + combo).
 * @property {{ width: number, height: number }} collider - Physics/hurtbox dimensions.
 * @property {{ drawWidth: number, drawHeight: number }} sprite - Canvas draw dimensions.
 * @property {boolean} [ranged] - Optional ranged attack flag.
 * @property {number} [projectileSpeed] - Projectile speed if ranged.
 * @property {number} [projectileLife] - Projectile lifetime in seconds if ranged.
 * @property {Array<object>} [phases] - Optional HP-threshold boss phase overrides for future AiSystem behaviors.
 * @property {string} [calloutKey] - Optional localized comic callout key.
 * @property {string} [titleKey] - Optional localized boss nameplate key (`enemies.<id>`).
 * @property {Array<string>} [tauntKeys] - Localized comic speech-bubble taunt keys cycled periodically during battle.
 */

/**
 * Enemy pool definitions keyed by archetype ID.
 */
export const ENEMIES = {
  field_tech: {
    id: 'field_tech',
    sheetKey: 'field_tech_sheet',
    role: 'melee',
    spawnWeight: 1.15,
    minStage: 1,
    isBoss: false,
    maxHp: 96,
    moveSpeed: 168,
    damage: 16,
    attackRange: 112,
    telegraphDuration: 0.44,
    attackDuration: 0.26,
    recoverDuration: 0.72,
    scoreValue: 180,
    collider: { width: 64, height: 112 },
    sprite: { drawWidth: 148, drawHeight: 148 }
  },
  sales_rep: {
    id: 'sales_rep',
    sheetKey: 'sales_rep_sheet',
    role: 'ranged',
    spawnWeight: 0.95,
    minStage: 1,
    isBoss: false,
    maxHp: 68,
    moveSpeed: 185,
    damage: 12,
    attackRange: 270,
    ranged: true,
    projectileSpeed: 470,
    projectileLife: 0.68,
    telegraphDuration: 0.42,
    attackDuration: 0.24,
    recoverDuration: 0.95,
    scoreValue: 160,
    collider: { width: 54, height: 108 },
    sprite: { drawWidth: 142, drawHeight: 142 }
  },
  hr_analyst: {
    id: 'hr_analyst',
    sheetKey: 'hr_analyst_sheet',
    role: 'support',
    spawnWeight: 0.85,
    minStage: 1,
    isBoss: false,
    maxHp: 74,
    moveSpeed: 162,
    damage: 10,
    attackRange: 230,
    telegraphDuration: 0.48,
    attackDuration: 0.30,
    recoverDuration: 1.15,
    scoreValue: 190,
    collider: { width: 56, height: 108 },
    sprite: { drawWidth: 142, drawHeight: 142 }
  },
  gi_drone: {
    id: 'gi_drone',
    sheetKey: 'gi_drone_sheet',
    role: 'flying_ranged',
    flying: true,
    spawnWeight: 0.9,
    minStage: 2,
    isBoss: false,
    maxHp: 58,
    moveSpeed: 235,
    damage: 11,
    attackRange: 440,
    fleeRange: 230,
    ranged: true,
    projectileSpeed: 540,
    projectileLife: 1.05,
    telegraphDuration: 0.42,
    attackDuration: 0.22,
    recoverDuration: 0.95,
    scoreValue: 210,
    collider: { width: 44, height: 48 },
    sprite: { drawWidth: 92, drawHeight: 92 }
  }
};

/**
 * Special random-event entities excluded from procedural wave rolls (`ENEMIES`/`BOSSES`).
 */
export const EVENT_ENEMIES = {
  lp_goblin: {
    id: 'lp_goblin',
    sheetKey: 'lp_goblin_sheet',
    role: 'thief',
    isBoss: false,
    isEventMob: true,
    maxHp: 220,
    moveSpeed: 295,
    damage: 0,
    attackRange: 60,
    telegraphDuration: 0.3,
    attackDuration: 0.2,
    recoverDuration: 0.4,
    scoreValue: 1200,
    collider: { width: 56, height: 92 },
    sprite: { drawWidth: 132, drawHeight: 132 },
    tauntKeys: [
      'enemies.lp_goblin_taunts.t0',
      'enemies.lp_goblin_taunts.t1',
      'enemies.lp_goblin_taunts.t2',
      'enemies.lp_goblin_taunts.t3',
      'enemies.lp_goblin_taunts.t4',
      'enemies.lp_goblin_taunts.t5'
    ]
  }
};

/**
 * End-of-stage Boss Pool keyed by boss ID.
 * `WaveSpawnerSystem` and `generateStagePlan` automatically draft & spawn
 * eligible bosses here at the end of a stage.
 * @type {Record<string, BossDefinition>}
 */
export const BOSSES = {
  field_supervisor: {
    id: 'field_supervisor',
    sheetKey: 'field_supervisor_sheet',
    isBoss: true,
    minStage: 1,
    spawnWeight: 1,
    maxHp: 340,
    moveSpeed: 155,
    damage: 24,
    attackRange: 340,
    ranged: true,
    telegraphDuration: 0.56,
    attackDuration: 0.34,
    recoverDuration: 0.92,
    scoreValue: 850,
    collider: { width: 88, height: 148 },
    sprite: { drawWidth: 214, drawHeight: 214 },
    phases: [{ hpRatio: 0.5, speedMult: 1.18, telegraphMult: 0.85, label: 'enraged' }],
    calloutKey: 'callouts.supervisorCharge',
    titleKey: 'enemies.field_supervisor',
    tauntKeys: [
      'bossTaunts.field_supervisor.q0',
      'bossTaunts.field_supervisor.q1',
      'bossTaunts.field_supervisor.q2'
    ]
  },
  sales_supervisor: {
    id: 'sales_supervisor',
    sheetKey: 'sales_supervisor_sheet',
    isBoss: true,
    minStage: 1,
    spawnWeight: 1,
    maxHp: 310,
    moveSpeed: 178,
    damage: 20,
    attackRange: 440,
    ranged: true,
    projectileSpeed: 540,
    projectileLife: 1.05,
    telegraphDuration: 0.52,
    attackDuration: 0.34,
    recoverDuration: 0.88,
    scoreValue: 880,
    collider: { width: 82, height: 144 },
    sprite: { drawWidth: 208, drawHeight: 208 },
    phases: [{ hpRatio: 0.5, speedMult: 1.2, telegraphMult: 0.84, label: 'enraged' }],
    calloutKey: 'callouts.salesBossFan',
    titleKey: 'enemies.sales_supervisor',
    tauntKeys: [
      'bossTaunts.sales_supervisor.q0',
      'bossTaunts.sales_supervisor.q1',
      'bossTaunts.sales_supervisor.q2',
      'bossTaunts.sales_supervisor.q3'
    ]
  },
  hr_manager: {
    id: 'hr_manager',
    sheetKey: 'hr_manager_sheet',
    isBoss: true,
    minStage: 1,
    spawnWeight: 1,
    maxHp: 330,
    moveSpeed: 165,
    damage: 22,
    attackRange: 380,
    ranged: true,
    telegraphDuration: 0.54,
    attackDuration: 0.34,
    recoverDuration: 0.90,
    scoreValue: 900,
    collider: { width: 86, height: 146 },
    sprite: { drawWidth: 210, drawHeight: 210 },
    phases: [{ hpRatio: 0.5, speedMult: 1.18, telegraphMult: 0.85, label: 'enraged' }],
    calloutKey: 'callouts.hrBossStamp',
    titleKey: 'enemies.hr_manager',
    tauntKeys: [
      'bossTaunts.hr_manager.q0',
      'bossTaunts.hr_manager.q1',
      'bossTaunts.hr_manager.q2',
      'bossTaunts.hr_manager.q3'
    ]
  },
  gi_boss: {
    id: 'gi_boss',
    sheetKey: 'gi_boss_sheet',
    isBoss: true,
    minStage: 1,
    spawnWeight: 1.1,
    maxHp: 390,
    moveSpeed: 162,
    damage: 25,
    attackRange: 480,
    ranged: true,
    telegraphDuration: 0.50,
    attackDuration: 0.36,
    recoverDuration: 0.82,
    scoreValue: 1050,
    collider: { width: 92, height: 158 },
    sprite: { drawWidth: 224, drawHeight: 224 },
    phases: [{ hpRatio: 0.5, speedMult: 1.22, telegraphMult: 0.82, label: 'enraged' }],
    calloutKey: 'callouts.giBossLaser',
    titleKey: 'enemies.gi_boss',
    secondStageSheetKey: 'gi_boss_tatiane_sheet',
    secondStageTitleKey: 'enemies.gi_boss_tatiane',
    secondStageHpMult: 1.15,
    secondStageDamageMult: 1.2,
    secondStageTauntKeys: [
      'bossTaunts.gi_boss_tatiane.q0',
      'bossTaunts.gi_boss_tatiane.q1',
      'bossTaunts.gi_boss_tatiane.q2',
      'bossTaunts.gi_boss_tatiane.q3',
      'bossTaunts.gi_boss_tatiane.q4',
      'bossTaunts.gi_boss_tatiane.q5'
    ],
    tauntKeys: [
      'bossTaunts.gi_boss.q0',
      'bossTaunts.gi_boss.q1',
      'bossTaunts.gi_boss.q2',
      'bossTaunts.gi_boss.q3',
      'bossTaunts.gi_boss.q4',
      'bossTaunts.gi_boss.q5'
    ]
  }
};

/**
 * Return all non-boss enemies unlocked for `stageNumber`.
 * @param {number} [stageNumber=1] - Current procedural stage number.
 * @param {Record<string, object>} [registry=ENEMIES] - Enemy definition map.
 * @returns {Array<object>} Eligible enemy definitions.
 */
export function getEligibleEnemyPool(stageNumber = 1, registry = ENEMIES) {
  return Object.values(registry).filter(
    (entry) => !entry.isBoss && (entry.minStage ?? 1) <= stageNumber
  );
}

/**
 * Return all end-of-stage bosses unlocked for `stageNumber`.
 * @param {number} [stageNumber=1] - Current procedural stage number.
 * @param {Record<string, BossDefinition>} [registry=BOSSES] - Boss definition map.
 * @returns {Array<BossDefinition>} Eligible boss definitions.
 */
export function getEligibleBossPool(stageNumber = 1, registry = BOSSES) {
  return Object.values(registry).filter(
    (entry) => (entry.minStage ?? 1) <= stageNumber
  );
}
