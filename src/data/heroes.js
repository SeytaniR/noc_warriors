/**
 * @file heroes.js
 * @description Pure gameplay data & balancing table for playable NOC Warriors heroes.
 * Each hero defines stats, combo steps, 4 skill definitions, and i18n label keys.
 */

/**
 * Playable hero definitions keyed by hero ID.
 */
export const HEROES = {
  cledenir: {
    id: 'cledenir',
    furyLabelKey: 'heroes.cledenir.furyLabel',
    sheetKey: 'cledenir_sheet',
    portraitKey: 'cledenir_portrait',
    hasCables: true,
    hasNavi: false,
    maxHp: 175,
    moveSpeed: 435,
    jumpVelocity: 750,
    baseDamage: 30,
    collider: { width: 58, height: 108 },
    sprite: { drawWidth: 142, drawHeight: 142 },
    combo: [
      { duration: 0.19, reach: 108, height: 88, damageMult: 1.05, knockbackX: 200, knockbackY: -115, heavy: false },
      { duration: 0.19, reach: 120, height: 92, damageMult: 1.2, knockbackX: 240, knockbackY: -145, heavy: false },
      { duration: 0.27, reach: 142, height: 106, damageMult: 1.8, knockbackX: 440, knockbackY: -265, heavy: true }
    ],
    skills: {
      dash: { cooldown: 0.72, duration: 0.18, speed: 910 },
      skill1: { cooldown: 2.8, range: 490, pullDuration: 0.22, damage: 28 },
      skill2: { cooldown: 4.5, radius: 210, damage: 62, knockbackX: 460, knockbackY: -310 },
      skill3: { cooldown: 6.5, duration: 4.2, radius: 300, slowFactor: 0.35, stunSeconds: 1.5 },
      ultimate: { duration: 8.0, speedMult: 1.5, damageMult: 2.0 }
    },
    skillKeys: {
      attack: 'heroes.cledenir.skills.attack',
      dash: 'heroes.cledenir.skills.dash',
      skill1: 'heroes.cledenir.skills.skill1',
      skill2: 'heroes.cledenir.skills.skill2',
      skill3: 'heroes.cledenir.skills.skill3',
      ultimate: 'heroes.cledenir.skills.ultimate'
    },
    touchKeys: {
      attack: 'heroes.cledenir.touch.attack',
      dash: 'heroes.cledenir.touch.dash',
      skill1: 'heroes.cledenir.touch.skill1',
      skill2: 'heroes.cledenir.touch.skill2',
      skill3: 'heroes.cledenir.touch.skill3',
      ultimate: 'heroes.cledenir.touch.ultimate'
    }
  },
  thiago: {
    id: 'thiago',
    furyLabelKey: 'heroes.thiago.furyLabel',
    sheetKey: 'thiago_sheet',
    portraitKey: 'thiago_portrait',
    hasCables: false,
    hasNavi: true,
    maxHp: 185,
    moveSpeed: 430,
    jumpVelocity: 745,
    baseDamage: 28,
    beamHpThreshold: 0.8,
    collider: { width: 58, height: 108 },
    sprite: { drawWidth: 142, drawHeight: 142 },
    combo: [
      { duration: 0.18, reach: 106, height: 88, damageMult: 1.05, knockbackX: 190, knockbackY: -105, heavy: false },
      { duration: 0.18, reach: 118, height: 92, damageMult: 1.2, knockbackX: 230, knockbackY: -135, heavy: false },
      // Hit 3 is Thiago's 360-degree "Escalonamento Total" Spin Attack hitting both sides
      { duration: 0.27, reach: 205, height: 112, damageMult: 1.85, knockbackX: 420, knockbackY: -245, heavy: true, spin360: true }
    ],
    skills: {
      dash: { cooldown: 0.74, duration: 0.18, speed: 890 },
      skill1: { cooldown: 2.6, damage: 32, speed: 800, maxDist: 440 },
      skill2: { cooldown: 4.2, damage: 68, explosionRadius: 185 },
      skill3: { cooldown: 3.6, duration: 0.8, reflectDamage: 52, stunSeconds: 1.6 },
      ultimate: { duration: 8.0, heal: 50, radius: 390, damage: 78, stunSeconds: 1.9, speedMult: 1.42, damageMult: 1.9 }
    },
    skillKeys: {
      attack: 'heroes.thiago.skills.attack',
      dash: 'heroes.thiago.skills.dash',
      skill1: 'heroes.thiago.skills.skill1',
      skill2: 'heroes.thiago.skills.skill2',
      skill3: 'heroes.thiago.skills.skill3',
      ultimate: 'heroes.thiago.skills.ultimate'
    },
    touchKeys: {
      attack: 'heroes.thiago.touch.attack',
      dash: 'heroes.thiago.touch.dash',
      skill1: 'heroes.thiago.touch.skill1',
      skill2: 'heroes.thiago.touch.skill2',
      skill3: 'heroes.thiago.touch.skill3',
      ultimate: 'heroes.thiago.touch.ultimate'
    }
  },
  filipe: {
    id: 'filipe',
    furyLabelKey: 'heroes.filipe.furyLabel',
    sheetKey: 'filipe_sheet',
    portraitKey: 'filipe_portrait',
    hasCables: false,
    hasNavi: false,
    hasBatAgent: true,
    maxHp: 165,
    moveSpeed: 465,
    jumpVelocity: 775,
    baseDamage: 26,
    collider: { width: 58, height: 108 },
    sprite: { drawWidth: 142, drawHeight: 142 },
    combo: [
      { duration: 0.15, reach: 102, height: 86, damageMult: 1.05, knockbackX: 175, knockbackY: -95, heavy: false },
      { duration: 0.15, reach: 114, height: 88, damageMult: 1.2, knockbackX: 215, knockbackY: -125, heavy: false },
      { duration: 0.23, reach: 138, height: 100, damageMult: 1.8, knockbackX: 400, knockbackY: -245, heavy: true }
    ],
    skills: {
      dash: { cooldown: 0.62, duration: 0.18, speed: 960 },
      skill1: { cooldown: 2.2, damage: 26, speed: 840, spreadVy: [-140, 0, 140] },
      skill2: { cooldown: 6.2, duration: 10.0, fireInterval: 0.5, damage: 24, range: 520 },
      skill3: { cooldown: 4.0, stunRadius: 185, stunSeconds: 1.6, teleportRange: 440, bonusDamage: 46, invulnSeconds: 0.9 },
      ultimate: { duration: 8.5, droneCount: 3, droneDuration: 7.5, radius: 460, damage: 85, stunSeconds: 1.6, speedMult: 1.45, damageMult: 1.85 }
    },
    skillKeys: {
      attack: 'heroes.filipe.skills.attack',
      dash: 'heroes.filipe.skills.dash',
      skill1: 'heroes.filipe.skills.skill1',
      skill2: 'heroes.filipe.skills.skill2',
      skill3: 'heroes.filipe.skills.skill3',
      ultimate: 'heroes.filipe.skills.ultimate'
    },
    touchKeys: {
      attack: 'heroes.filipe.touch.attack',
      dash: 'heroes.filipe.touch.dash',
      skill1: 'heroes.filipe.touch.skill1',
      skill2: 'heroes.filipe.touch.skill2',
      skill3: 'heroes.filipe.touch.skill3',
      ultimate: 'heroes.filipe.touch.ultimate'
    }
  },
  bruno: {
    id: 'bruno',
    furyLabelKey: 'heroes.bruno.furyLabel',
    sheetKey: 'bruno_sheet',
    portraitKey: 'bruno_portrait',
    hasCables: false,
    hasNavi: false,
    hasBatAgent: false,
    fullLootPassive: true,
    rangedBasicAttack: true,
    maxHp: 165,
    moveSpeed: 435,
    jumpVelocity: 760,
    baseDamage: 27,
    collider: { width: 58, height: 108 },
    sprite: { drawWidth: 142, drawHeight: 142 },
    combo: [
      { duration: 0.20, reach: 520, height: 84, damageMult: 1.0, knockbackX: 145, knockbackY: -80, heavy: false, projectileKind: 'cursed_bolt', projectileSpeed: 780, projectileRadius: 16, projectileLife: 0.85 },
      { duration: 0.20, reach: 560, height: 88, damageMult: 1.15, knockbackX: 175, knockbackY: -95, heavy: false, projectileKind: 'cursed_bolt', projectileSpeed: 820, projectileRadius: 18, projectileLife: 0.9 },
      { duration: 0.28, reach: 640, height: 100, damageMult: 1.65, knockbackX: 290, knockbackY: -170, heavy: true, projectileKind: 'cursed_orb', projectileSpeed: 860, projectileRadius: 24, projectileLife: 1.0, explosionRadius: 96 }
    ],
    skills: {
      dash: { cooldown: 0.72, duration: 0.18, speed: 920 },
      skill1: { cooldown: 2.5, damage: 34, speed: 760, curseDuration: 4.5, explosionRadius: 140 },
      skill2: { cooldown: 5.5, heal: 30, buffDuration: 6.0, speedMult: 1.3, radius: 185, damage: 38 },
      skill3: { cooldown: 4.0, dashDist: 280, damage: 46, furySteal: 22, invulnSeconds: 0.45 },
      ultimate: { duration: 7.5, oxDamage: 108, oxSpeed: 800, oxRadius: 110, speedMult: 1.4, damageMult: 1.85 }
    },
    skillKeys: {
      attack: 'heroes.bruno.skills.attack',
      dash: 'heroes.bruno.skills.dash',
      skill1: 'heroes.bruno.skills.skill1',
      skill2: 'heroes.bruno.skills.skill2',
      skill3: 'heroes.bruno.skills.skill3',
      ultimate: 'heroes.bruno.skills.ultimate'
    },
    touchKeys: {
      attack: 'heroes.bruno.touch.attack',
      dash: 'heroes.bruno.touch.dash',
      skill1: 'heroes.bruno.touch.skill1',
      skill2: 'heroes.bruno.touch.skill2',
      skill3: 'heroes.bruno.touch.skill3',
      ultimate: 'heroes.bruno.touch.ultimate'
    }
  },
  paulo: {
    id: 'paulo',
    furyLabelKey: 'heroes.paulo.furyLabel',
    sheetKey: 'paulo_sheet',
    portraitKey: 'paulo_portrait',
    hasCables: false,
    hasNavi: false,
    hasBatAgent: false,
    ashPassive: true,
    maxHp: 145,
    moveSpeed: 430,
    jumpVelocity: 760,
    baseDamage: 22,
    collider: { width: 58, height: 108 },
    sprite: { drawWidth: 142, drawHeight: 142 },
    combo: [
      { duration: 0.18, reach: 96, height: 84, damageMult: 1.0, knockbackX: 180, knockbackY: -100, heavy: false },
      { duration: 0.18, reach: 108, height: 88, damageMult: 1.15, knockbackX: 220, knockbackY: -130, heavy: false },
      { duration: 0.27, reach: 136, height: 100, damageMult: 1.7, knockbackX: 410, knockbackY: -245, heavy: true }
    ],
    skills: {
      dash: { cooldown: 0.78, duration: 0.18, speed: 890 },
      skill1: { cooldown: 2.9, damage: 20, speed: 820, waveCount: 2 },
      skill2: { cooldown: 5.8, damage: 44, markedMult: 1.5, cloudRadius: 145, explosionRadius: 175, fuseSeconds: 0.95 },
      skill3: { cooldown: 6.0, buffDuration: 5.0, speedMult: 1.22, reachMult: 1.22, furyGain: 24, radius: 155, stunSeconds: 1.0 },
      ultimate: { duration: 6.5, guardianVisualSeconds: 1.8, heal: 30, radius: 420, damage: 68, stunSeconds: 1.6, speedMult: 1.38, damageMult: 1.75 }
    },
    skillKeys: {
      attack: 'heroes.paulo.skills.attack',
      dash: 'heroes.paulo.skills.dash',
      skill1: 'heroes.paulo.skills.skill1',
      skill2: 'heroes.paulo.skills.skill2',
      skill3: 'heroes.paulo.skills.skill3',
      ultimate: 'heroes.paulo.skills.ultimate'
    },
    touchKeys: {
      attack: 'heroes.paulo.touch.attack',
      dash: 'heroes.paulo.touch.dash',
      skill1: 'heroes.paulo.touch.skill1',
      skill2: 'heroes.paulo.touch.skill2',
      skill3: 'heroes.paulo.touch.skill3',
      ultimate: 'heroes.paulo.touch.ultimate'
    }
  }
};
