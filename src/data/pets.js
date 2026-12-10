/**
 * @file pets.js
 * @description Pure gameplay data & balancing table for NOC Intern Pets (Gilbert & João).
 * Each pet runs off the map, returns carrying an energy drink, and applies a buff or heal.
 */

/** Default intern pet selected on Title Screen startup. */
export const DEFAULT_PET_ID = 'gilbert';

/**
 * Playable intern pet definitions keyed by pet ID.
 */
export const PETS = {
  gilbert: {
    id: 'gilbert',
    sheetKey: 'gilbert_sheet',
    portraitKey: 'gilbert_portrait',
    nameKey: 'pets.gilbert.name',
    epithetKey: 'pets.gilbert.epithet',
    perkKey: 'pets.gilbert.perk',
    shortPerkKey: 'pets.gilbert.shortPerk',
    leaveCalloutKey: 'callouts.petLeaveGilbert',
    deliverCalloutKey: 'callouts.petDeliverGilbert',
    effectType: 'damage_boost',
    damageMult: 1.35,
    buffDuration: 8.0,
    runSpeed: 360,
    awayDuration: 7.5,
    cooldownDuration: 11.0,
    deliverDuration: 1.1,
    drawWidth: 96,
    drawHeight: 96,
    attackDamage: 6,
    attackCooldown: 2.1,
    attackRange: 84,
    assistRange: 360,
    attackAnimDuration: 0.26,
    attackCalloutKey: 'callouts.petBonkGilbert',
    accentColor: '#22c55e',
    drinkColor: '#4ade80'
  },
  joao: {
    id: 'joao',
    sheetKey: 'joao_sheet',
    portraitKey: 'joao_portrait',
    nameKey: 'pets.joao.name',
    epithetKey: 'pets.joao.epithet',
    perkKey: 'pets.joao.perk',
    shortPerkKey: 'pets.joao.shortPerk',
    leaveCalloutKey: 'callouts.petLeaveJoao',
    deliverCalloutKey: 'callouts.petDeliverJoao',
    effectType: 'heal',
    healAmount: 32,
    runSpeed: 345,
    awayDuration: 7.5,
    cooldownDuration: 11.0,
    deliverDuration: 1.1,
    drawWidth: 96,
    drawHeight: 96,
    attackDamage: 7,
    attackCooldown: 2.2,
    attackRange: 86,
    assistRange: 360,
    attackAnimDuration: 0.26,
    attackCalloutKey: 'callouts.petBonkJoao',
    accentColor: '#38bdf8',
    drinkColor: '#22c55e'
  }
};
