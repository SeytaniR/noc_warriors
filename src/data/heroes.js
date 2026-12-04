/**
 * @file heroes.js
 * @description Pure gameplay data & balancing table for playable NOC Warriors heroes.
 */

/**
 * Playable hero definitions keyed by hero ID.
 * Separating stats here makes future hero additions (BGP, Fiber, Zabbix) trivial.
 */
export const HEROES = {
  cledenir: {
    id: 'cledenir',
    sheetKey: 'cledenir_sheet',
    portraitKey: 'cledenir_portrait',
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
      grapple: { cooldown: 3.5, range: 430, pullDuration: 0.22, damage: 18 },
      shock90v: { cooldown: 5.5, radius: 175, damage: 46, knockbackX: 460, knockbackY: -310 },
      holdMusic: { cooldown: 8.0, duration: 4.0, radius: 260, slowFactor: 0.35, stunSeconds: 1.25 },
      sipFury: { duration: 7.0, speedMult: 1.45, damageMult: 1.8 }
    }
  }
};
