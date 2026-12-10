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
    maxHp: 140,
    moveSpeed: 420,
    jumpVelocity: 750,
    baseDamage: 24,
    collider: { width: 58, height: 108 },
    sprite: { drawWidth: 142, drawHeight: 142 },
    combo: [
      { duration: 0.22, reach: 96, height: 84, damageMult: 1.0, knockbackX: 190, knockbackY: -110, heavy: false },
      { duration: 0.22, reach: 108, height: 88, damageMult: 1.15, knockbackX: 230, knockbackY: -140, heavy: false },
      { duration: 0.30, reach: 126, height: 102, damageMult: 1.65, knockbackX: 430, knockbackY: -260, heavy: true }
    ],
    skills: {
      dash: { cooldown: 0.85, duration: 0.18, speed: 860 },
      skill1: { cooldown: 3.5, range: 430, pullDuration: 0.22, damage: 18 },
      skill2: { cooldown: 5.5, radius: 175, damage: 46, knockbackX: 460, knockbackY: -310 },
      skill3: { cooldown: 8.0, duration: 4.0, radius: 260, slowFactor: 0.35, stunSeconds: 1.25 },
      ultimate: { duration: 7.0, speedMult: 1.45, damageMult: 1.8 }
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
    maxHp: 150,
    moveSpeed: 405,
    jumpVelocity: 745,
    baseDamage: 22,
    beamHpThreshold: 0.8,
    collider: { width: 58, height: 108 },
    sprite: { drawWidth: 142, drawHeight: 142 },
    combo: [
      { duration: 0.20, reach: 96, height: 84, damageMult: 1.0, knockbackX: 180, knockbackY: -100, heavy: false },
      { duration: 0.20, reach: 106, height: 88, damageMult: 1.15, knockbackX: 220, knockbackY: -130, heavy: false },
      // Hit 3 is Thiago's 360-degree "Escalonamento Total" Spin Attack hitting both sides
      { duration: 0.30, reach: 185, height: 108, damageMult: 1.7, knockbackX: 410, knockbackY: -240, heavy: true, spin360: true }
    ],
    skills: {
      dash: { cooldown: 0.85, duration: 0.18, speed: 840 },
      skill1: { cooldown: 3.2, damage: 22, speed: 740, maxDist: 380 },
      skill2: { cooldown: 5.0, damage: 52, explosionRadius: 155 },
      skill3: { cooldown: 4.5, duration: 0.65, reflectDamage: 36, stunSeconds: 1.4 },
      ultimate: { duration: 7.0, heal: 35, radius: 340, damage: 55, stunSeconds: 1.8, speedMult: 1.38, damageMult: 1.7 }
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
    maxHp: 135,
    moveSpeed: 445,
    jumpVelocity: 775,
    baseDamage: 20,
    collider: { width: 58, height: 108 },
    sprite: { drawWidth: 142, drawHeight: 142 },
    combo: [
      { duration: 0.17, reach: 92, height: 82, damageMult: 1.0, knockbackX: 170, knockbackY: -95, heavy: false },
      { duration: 0.17, reach: 102, height: 84, damageMult: 1.15, knockbackX: 210, knockbackY: -120, heavy: false },
      { duration: 0.25, reach: 122, height: 96, damageMult: 1.65, knockbackX: 390, knockbackY: -240, heavy: true }
    ],
    skills: {
      dash: { cooldown: 0.72, duration: 0.18, speed: 920 },
      skill1: { cooldown: 2.8, damage: 18, speed: 780, spreadVy: [-140, 0, 140] },
      skill2: { cooldown: 7.5, duration: 8.5, fireInterval: 0.65, damage: 16, range: 440 },
      skill3: { cooldown: 5.0, stunRadius: 150, stunSeconds: 1.5, teleportRange: 380, bonusDamage: 30, invulnSeconds: 0.75 },
      ultimate: { duration: 7.5, droneCount: 3, droneDuration: 6.0, radius: 420, damage: 60, stunSeconds: 1.4, speedMult: 1.4, damageMult: 1.65 }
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
    maxHp: 145,
    moveSpeed: 415,
    jumpVelocity: 750,
    baseDamage: 21,
    collider: { width: 58, height: 108 },
    sprite: { drawWidth: 142, drawHeight: 142 },
    combo: [
      { duration: 0.20, reach: 96, height: 84, damageMult: 1.0, knockbackX: 185, knockbackY: -105, heavy: false },
      { duration: 0.20, reach: 106, height: 88, damageMult: 1.15, knockbackX: 220, knockbackY: -130, heavy: false },
      { duration: 0.28, reach: 124, height: 100, damageMult: 1.6, knockbackX: 400, knockbackY: -250, heavy: true }
    ],
    skills: {
      dash: { cooldown: 0.80, duration: 0.18, speed: 870 },
      skill1: { cooldown: 3.0, damage: 24, speed: 690, curseDuration: 4.0, explosionRadius: 115 },
      skill2: { cooldown: 6.5, heal: 22, buffDuration: 5.0, speedMult: 1.25, radius: 145, damage: 26 },
      skill3: { cooldown: 4.8, dashDist: 260, damage: 34, furySteal: 16, invulnSeconds: 0.35 },
      ultimate: { duration: 6.5, oxDamage: 78, oxSpeed: 760, oxRadius: 95, speedMult: 1.35, damageMult: 1.65 }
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
