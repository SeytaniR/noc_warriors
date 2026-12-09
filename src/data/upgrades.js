/**
 * @file upgrades.js
 * @description Data table and pure helpers for Mestre Fernando's roguelite
 * Knowledge Upgrades and his iconic RL NET NOC mentor quotes.
 */

/**
 * Localized quote keys delivered by Mestre Fernando when approached after a wave.
 * Includes the 8 real-life catchphrases plus 2 NOC mentor wisdom lines.
 */
export const FERNANDO_QUOTE_KEYS = [
  'mentor.quotes.q0',
  'mentor.quotes.q1',
  'mentor.quotes.q2',
  'mentor.quotes.q3',
  'mentor.quotes.q4',
  'mentor.quotes.q5',
  'mentor.quotes.q6',
  'mentor.quotes.q7',
  'mentor.quotes.q8',
  'mentor.quotes.q9'
];

/**
 * Stackable Knowledge Upgrades granted by Mestre Fernando between NOC waves.
 * Each entry defines rarity styling, comic icon, and localization key namespace.
 */
export const KNOWLEDGE_UPGRADES = [
  {
    id: 'backbone_overclock',
    rarity: 'rare',
    icon: '⚡',
    titleKey: 'mentor.upgrades.backbone_overclock.title',
    descKey: 'mentor.upgrades.backbone_overclock.desc'
  },
  {
    id: 'redundant_link',
    rarity: 'common',
    icon: '💚',
    titleKey: 'mentor.upgrades.redundant_link.title',
    descKey: 'mentor.upgrades.redundant_link.desc'
  },
  {
    id: 'low_latency',
    rarity: 'rare',
    icon: '⏱',
    titleKey: 'mentor.upgrades.low_latency.title',
    descKey: 'mentor.upgrades.low_latency.desc'
  },
  {
    id: 'fiber_turbo',
    rarity: 'common',
    icon: '💨',
    titleKey: 'mentor.upgrades.fiber_turbo.title',
    descKey: 'mentor.upgrades.fiber_turbo.desc'
  },
  {
    id: 'senior_cert',
    rarity: 'epic',
    icon: '★',
    titleKey: 'mentor.upgrades.senior_cert.title',
    descKey: 'mentor.upgrades.senior_cert.desc'
  },
  {
    id: 'shift_fury',
    rarity: 'common',
    icon: '🔥',
    titleKey: 'mentor.upgrades.shift_fury.title',
    descKey: 'mentor.upgrades.shift_fury.desc'
  },
  {
    id: 'auto_failover',
    rarity: 'epic',
    icon: '🛡',
    titleKey: 'mentor.upgrades.auto_failover.title',
    descKey: 'mentor.upgrades.auto_failover.desc'
  },
  {
    id: 'cuca_do_fernando',
    rarity: 'rare',
    icon: '🍰',
    titleKey: 'mentor.upgrades.cuca_do_fernando.title',
    descKey: 'mentor.upgrades.cuca_do_fernando.desc'
  }
];

/**
 * Draw `count` distinct Knowledge Upgrades in randomized order using Fisher-Yates.
 * @param {number} [count=3] - Number of cards to present in the mentor dialogue.
 * @returns {Array<object>} Selected upgrade definitions.
 */
export function rollKnowledgeUpgrades(count = 3) {
  const pool = [...KNOWLEDGE_UPGRADES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

/**
 * Pick a random Fernando quote key while avoiding immediate back-to-back repeats.
 * @param {string | null} [lastKey=null] - Previously shown quote key.
 * @returns {string} Selected i18n quote key.
 */
export function pickFernandoQuoteKey(lastKey = null) {
  const candidates =
    FERNANDO_QUOTE_KEYS.length > 1 && lastKey
      ? FERNANDO_QUOTE_KEYS.filter((k) => k !== lastKey)
      : FERNANDO_QUOTE_KEYS;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
