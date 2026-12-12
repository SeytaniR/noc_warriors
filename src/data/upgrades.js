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
 * Localized quote keys delivered by Giuliano (RE4 Merchant parody) when approached.
 */
export const GIULIANO_QUOTE_KEYS = [
  'giuliano.quotes.q0',
  'giuliano.quotes.q1',
  'giuliano.quotes.q2',
  'giuliano.quotes.q3',
  'giuliano.quotes.q4',
  'giuliano.quotes.q5',
  'giuliano.quotes.q6'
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
 * Risk-reward Lock Down supplement deals offered by Giuliano (Mercador).
 * Every deal pairs a massive power spike with a deliberate sacrifice rebound.
 */
export const GIULIANO_OFFERS = [
  {
    id: 'lockdown_overdose',
    rarity: 'lockdown',
    isDeal: true,
    icon: '💊',
    titleKey: 'giuliano.offers.lockdown_overdose.title',
    benefitKey: 'giuliano.offers.lockdown_overdose.benefit',
    sacrificeKey: 'giuliano.offers.lockdown_overdose.sacrifice',
    descKey: 'giuliano.offers.lockdown_overdose.desc'
  },
  {
    id: 'lockdown_taquicardia',
    rarity: 'lockdown',
    isDeal: true,
    icon: '⚡',
    titleKey: 'giuliano.offers.lockdown_taquicardia.title',
    benefitKey: 'giuliano.offers.lockdown_taquicardia.benefit',
    sacrificeKey: 'giuliano.offers.lockdown_taquicardia.sacrifice',
    descKey: 'giuliano.offers.lockdown_taquicardia.desc'
  },
  {
    id: 'lockdown_gemini',
    rarity: 'lockdown',
    isDeal: true,
    icon: '🤖',
    titleKey: 'giuliano.offers.lockdown_gemini.title',
    benefitKey: 'giuliano.offers.lockdown_gemini.benefit',
    sacrificeKey: 'giuliano.offers.lockdown_gemini.sacrifice',
    descKey: 'giuliano.offers.lockdown_gemini.desc'
  },
  {
    id: 'lockdown_generetico',
    rarity: 'lockdown',
    isDeal: true,
    icon: '🧪',
    titleKey: 'giuliano.offers.lockdown_generetico.title',
    benefitKey: 'giuliano.offers.lockdown_generetico.benefit',
    sacrificeKey: 'giuliano.offers.lockdown_generetico.sacrifice',
    descKey: 'giuliano.offers.lockdown_generetico.desc'
  },
  {
    id: 'lockdown_madrugada',
    rarity: 'lockdown',
    isDeal: true,
    icon: '🌙',
    titleKey: 'giuliano.offers.lockdown_madrugada.title',
    benefitKey: 'giuliano.offers.lockdown_madrugada.benefit',
    sacrificeKey: 'giuliano.offers.lockdown_madrugada.sacrifice',
    descKey: 'giuliano.offers.lockdown_madrugada.desc'
  }
];

function drawRandomFromPool(items, count = 3) {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

function pickRandomKeyNoRepeat(keys, lastKey = null) {
  const candidates = keys.length > 1 && lastKey ? keys.filter((k) => k !== lastKey) : keys;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Draw `count` distinct Knowledge Upgrades in randomized order using Fisher-Yates.
 * @param {number} [count=3] - Number of cards to present in the mentor dialogue.
 * @returns {Array<object>} Selected upgrade definitions.
 */
export function rollKnowledgeUpgrades(count = 3) {
  return drawRandomFromPool(KNOWLEDGE_UPGRADES, count);
}

/**
 * Draw `count` distinct Lock Down deals from Giuliano in randomized order.
 * @param {number} [count=3] - Number of cards to present in Giuliano's trenchcoat deal modal.
 * @returns {Array<object>} Selected Lock Down offer definitions.
 */
export function rollGiulianoOffers(count = 3) {
  return drawRandomFromPool(GIULIANO_OFFERS, count);
}

/**
 * Pick a random Fernando quote key while avoiding immediate back-to-back repeats.
 * @param {string | null} [lastKey=null] - Previously shown quote key.
 * @returns {string} Selected i18n quote key.
 */
export function pickFernandoQuoteKey(lastKey = null) {
  return pickRandomKeyNoRepeat(FERNANDO_QUOTE_KEYS, lastKey);
}

/**
 * Pick a random Giuliano quote key while avoiding immediate back-to-back repeats.
 * @param {string | null} [lastKey=null] - Previously shown quote key.
 * @returns {string} Selected i18n quote key.
 */
export function pickGiulianoQuoteKey(lastKey = null) {
  return pickRandomKeyNoRepeat(GIULIANO_QUOTE_KEYS, lastKey);
}
