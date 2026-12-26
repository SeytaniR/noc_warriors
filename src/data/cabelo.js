/**
 * @file cabelo.js
 * @description Data definitions and pure helpers for the "Bar do Cabelo (King Dog)"
 * Upside Down second-chance event triggered on the player's first combat death per run.
 * Offers 3 visually identical R$ 8,00 snacks whose outcomes are shuffled each run:
 * 1) Full 100% HP revive, 2) 50% HP revive with Stomach Ache slow debuff, 3) Instant food poisoning death.
 */

export const CABELO_PRICE_BRL = 8;

export const CABELO_STOMACH_ACHE_SECONDS = 22;
export const CABELO_STOMACH_ACHE_SPEED_MULT = 0.68;

/** @type {ReadonlyArray<'full_heal' | 'stomach_ache' | 'food_poisoning'>} */
export const CABELO_OUTCOMES = Object.freeze([
  'full_heal',
  'stomach_ache',
  'food_poisoning'
]);

/** @type {ReadonlyArray<string>} */
export const CABELO_QUOTE_KEYS = Object.freeze([
  'cabelo.quotes.q0',
  'cabelo.quotes.q1',
  'cabelo.quotes.q2',
  'cabelo.quotes.q3'
]);

/**
 * Unbiased `[0, 1)` random value using Web Crypto when available, falling back to `Math.random`.
 * @returns {number}
 */
export function defaultCryptoRng() {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return buf[0] / 0x100000000;
  }
  return Math.random();
}

/**
 * Fisher-Yates shuffle returning the 3 mystery snack outcomes in random order.
 * Optionally prevents `full_heal` from landing on the exact same slot twice in a row.
 * @param {() => number} [rng=defaultCryptoRng] - Random source in `[0, 1)`.
 * @param {number} [avoidFullHealIndex=-1] - Optional previous `full_heal` index (`0|1|2`) to avoid repeating.
 * @returns {Array<'full_heal' | 'stomach_ache' | 'food_poisoning'>} Shuffled 3-item outcome array.
 */
export function shuffleCabeloOutcomes(rng = defaultCryptoRng, avoidFullHealIndex = -1) {
  const arr = [...CABELO_OUTCOMES];
  for (let attempt = 0; attempt < 6; attempt++) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (avoidFullHealIndex < 0 || arr.indexOf('full_heal') !== avoidFullHealIndex) {
      return arr;
    }
  }
  // Deterministic fallback rotation if custom seeded RNG kept landing on the excluded slot
  if (avoidFullHealIndex >= 0 && arr.indexOf('full_heal') === avoidFullHealIndex) {
    const swapIdx = (avoidFullHealIndex + 1) % arr.length;
    [arr[avoidFullHealIndex], arr[swapIdx]] = [arr[swapIdx], arr[avoidFullHealIndex]];
  }
  return arr;
}

/**
 * Pick one Cabelo diner quote key at random.
 * @param {() => number} [rng=Math.random] - Random source in `[0, 1)`.
 * @returns {string} Locale key from `CABELO_QUOTE_KEYS`.
 */
export function pickCabeloQuoteKey(rng = Math.random) {
  const idx = Math.floor(rng() * CABELO_QUOTE_KEYS.length) % CABELO_QUOTE_KEYS.length;
  return CABELO_QUOTE_KEYS[idx];
}

/**
 * Apply the chosen mystery snack outcome to the fallen hero's ECS components.
 * @param {'full_heal' | 'stomach_ache' | 'food_poisoning'} outcome - Shuffled snack outcome.
 * @param {object} health - Hero Health component.
 * @param {object} combat - Hero Combat component.
 * @returns {{ revived: boolean, reason?: string, hpAfter: number, stomachAcheSeconds: number }} Outcome summary.
 */
export function applyCabeloOutcome(outcome, health, combat) {
  if (outcome === 'full_heal') {
    health.current = health.max;
    health.dead = false;
    health.invulnTimer = 2.6;
    combat.stomachAcheTimer = 0;
    return { revived: true, hpAfter: health.current, stomachAcheSeconds: 0 };
  }

  if (outcome === 'stomach_ache') {
    health.current = Math.max(1, Math.round(health.max * 0.5));
    health.dead = false;
    health.invulnTimer = 2.6;
    combat.stomachAcheTimer = CABELO_STOMACH_ACHE_SECONDS;
    return {
      revived: true,
      hpAfter: health.current,
      stomachAcheSeconds: CABELO_STOMACH_ACHE_SECONDS
    };
  }

  // Instant fatal food poisoning
  health.current = 0;
  health.dead = true;
  combat.stomachAcheTimer = 0;
  return { revived: false, reason: 'food_poisoning', hpAfter: 0, stomachAcheSeconds: 0 };
}
