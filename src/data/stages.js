/**
 * @file stages.js
 * @description Pure procedural NOC stage generator, progressive difficulty scaling
 * aligned with Mestre Fernando's roguelite Knowledge Upgrades, and enemy/boss
 * pool drafting helpers.
 */

import { getEligibleBossPool, getEligibleEnemyPool } from './enemies.js';

/**
 * @typedef {object} StageDifficulty
 * @property {number} stage - 1-based stage/wave number.
 * @property {'normal' | 'elevated' | 'critical' | 'catastrophic'} tier - Incident severity label.
 * @property {number} hpMult - Multiplier applied to enemy & boss max HP.
 * @property {number} damageMult - Multiplier applied to enemy & boss attack damage.
 * @property {number} speedMult - Multiplier applied to enemy & boss movement speed.
 * @property {number} telegraphMult - Multiplier tightening attack telegraph windows.
 * @property {number} recoverMult - Multiplier tightening post-attack recovery windows.
 * @property {number} scoreMult - SLA score multiplier scaling with stage danger.
 * @property {number} enemyCount - Total regular enemies drafted for the stage.
 * @property {number} maxConcurrent - Max simultaneous live enemies in the arena.
 * @property {number} spawnInterval - Drip-spawn interval in seconds.
 */

/**
 * Compute progressive difficulty modifiers for a given procedural stage.
 * Stage 1 returns exact 1.0x multipliers for fair early onboarding and deterministic baseline tests.
 * @param {number} [stageNumber=1] - 1-based stage index.
 * @returns {StageDifficulty} Pure difficulty configuration snapshot.
 */
export function computeStageDifficulty(stageNumber = 1) {
  const stage = Math.max(1, Math.floor(stageNumber));
  const step = stage - 1;

  const tier =
    stage <= 2
      ? 'normal'
      : stage <= 5
        ? 'elevated'
        : stage <= 8
          ? 'critical'
          : 'catastrophic';

  return {
    stage,
    tier,
    hpMult: Number((1 + step * 0.18 + Math.pow(step, 1.35) * 0.04).toFixed(3)),
    damageMult: Number(Math.min(2.6, 1 + step * 0.1).toFixed(3)),
    speedMult: Number(Math.min(1.45, 1 + step * 0.045).toFixed(3)),
    telegraphMult: Number(Math.max(0.72, 1 - step * 0.03).toFixed(3)),
    recoverMult: Number(Math.max(0.68, 1 - step * 0.035).toFixed(3)),
    scoreMult: Number((1 + step * 0.15).toFixed(3)),
    enemyCount: Math.min(18, 3 + Math.floor(step * 1.45)),
    maxConcurrent: Math.min(10, 4 + Math.floor(step * 0.65)),
    spawnInterval: Number(Math.max(0.45, 1.32 - step * 0.085).toFixed(3))
  };
}

/**
 * Select one entry from a candidate pool using `spawnWeight` probabilities.
 * @template {{ spawnWeight?: number }} T
 * @param {Array<T>} pool - Non-empty list of candidate entries.
 * @param {() => number} [rng=Math.random] - Random source returning [0, 1).
 * @returns {T | null} Selected entry or null if pool is empty.
 */
export function pickWeightedFromPool(pool, rng = Math.random) {
  if (!Array.isArray(pool) || pool.length === 0) return null;

  let totalWeight = 0;
  for (const entry of pool) {
    totalWeight += Math.max(0.05, Number(entry.spawnWeight ?? 1));
  }

  let roll = rng() * totalWeight;
  for (const entry of pool) {
    roll -= Math.max(0.05, Number(entry.spawnWeight ?? 1));
    if (roll <= 0) return entry;
  }
  return pool[pool.length - 1];
}

/**
 * Procedurally draft a shuffled queue of regular enemies from eligible archetypes.
 * Guarantees representation across eligible roles when stage count allows, while
 * introducing subtle per-stage procedural role bias so consecutive stages feel distinct.
 * @param {number} stageNumber - 1-based stage index.
 * @param {number} count - Desired number of regular enemies in the queue.
 * @param {Array<object>} [enemyPool] - Optional pre-filtered enemy pool.
 * @param {() => number} [rng=Math.random] - Random source returning [0, 1).
 * @returns {Array<string>} Ordered list of enemy archetype IDs to spawn.
 */
export function rollEnemiesFromPool(
  stageNumber,
  count,
  enemyPool = getEligibleEnemyPool(stageNumber),
  rng = Math.random
) {
  const eligible = (enemyPool ?? []).filter(
    (entry) => !entry.isBoss && (entry.minStage ?? 1) <= stageNumber
  );
  if (eligible.length === 0 || count <= 0) return [];

  const queue = [];

  // Guarantee variety when at least 2 distinct archetypes and >= 2 spawn slots exist
  if (eligible.length >= 2 && count >= 2) {
    const seeded = [...eligible];
    for (let i = seeded.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [seeded[i], seeded[j]] = [seeded[j], seeded[i]];
    }
    const guaranteeCount = Math.min(count, seeded.length);
    for (let i = 0; i < guaranteeCount; i++) {
      queue.push(seeded[i].id);
    }
  }

  // Pick a light procedural bias archetype for this stage's remaining slots
  const favored = eligible[Math.floor(rng() * eligible.length)];
  const weightedPool = eligible.map((entry) => ({
    ...entry,
    spawnWeight:
      entry.id === favored.id
        ? Number(entry.spawnWeight ?? 1) * 1.35
        : Number(entry.spawnWeight ?? 1)
  }));

  while (queue.length < count) {
    const picked = pickWeightedFromPool(weightedPool, rng);
    queue.push(picked.id);
  }

  // Fisher-Yates shuffle so enemy arrivals interleave organically
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }

  return queue;
}

/**
 * Procedurally draft an end-of-stage Boss ID from eligible entries in `bossPool`.
 * Returns `null` when no bosses are registered or eligible for `stageNumber`.
 * @param {number} stageNumber - 1-based stage index.
 * @param {Array<object>} [bossPool] - Optional eligible boss pool (defaults to `BOSSES`).
 * @param {() => number} [rng=Math.random] - Random source returning [0, 1).
 * @returns {string | null} Selected boss ID or null if boss pool is empty.
 */
export function rollBossFromPool(
  stageNumber,
  bossPool = getEligibleBossPool(stageNumber),
  rng = Math.random
) {
  const eligible = (bossPool ?? []).filter(
    (entry) => (entry.minStage ?? 1) <= stageNumber
  );
  if (eligible.length === 0) return null;
  return pickWeightedFromPool(eligible, rng)?.id ?? null;
}

/**
 * Generate a complete procedural stage blueprint: difficulty multipliers,
 * drafted enemy wave queue, and optional end-of-stage boss assignment.
 * @param {number} [stageNumber=1] - 1-based stage index.
 * @param {object} [options={}] - Pool and RNG injection options for extensibility/testing.
 * @param {Array<object>} [options.enemyPool] - Candidate regular enemy definitions.
 * @param {Array<object>} [options.bossPool] - Candidate boss definitions.
 * @param {() => number} [options.rng=Math.random] - Random source returning [0, 1).
 * @returns {{
 *   stage: number,
 *   difficulty: StageDifficulty,
 *   enemyQueue: Array<string>,
 *   bossId: string | null,
 *   hasBoss: boolean,
 *   totalEnemies: number
 * }} Generated stage blueprint.
 */
export function generateStagePlan(
  stageNumber = 1,
  {
    enemyPool = getEligibleEnemyPool(stageNumber),
    bossPool = getEligibleBossPool(stageNumber),
    rng = Math.random
  } = {}
) {
  const difficulty = computeStageDifficulty(stageNumber);
  const enemyQueue = rollEnemiesFromPool(
    difficulty.stage,
    difficulty.enemyCount,
    enemyPool,
    rng
  );
  const bossId = rollBossFromPool(difficulty.stage, bossPool, rng);

  return {
    stage: difficulty.stage,
    difficulty,
    enemyQueue,
    bossId,
    hasBoss: bossId !== null,
    totalEnemies: enemyQueue.length
  };
}
