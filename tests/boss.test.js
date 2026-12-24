/**
 * @file boss.test.js
 * @description Integration tests for the Field Supervisor (`field_supervisor`)
 * end-of-stage boss: larger scale & superior stats, 3 distinct attack patterns,
 * Phase 2 Enraged mode, partial Super Armor, battle comic speech bubbles (`tauntKeys`),
 * and stage clear progression into Mestre Fernando.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { BOSSES, ENEMIES } from '../src/data/enemies.js';
import { spawnBoss, spawnEnemy } from '../src/factories/EnemyFactory.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import { createPlatform } from '../src/ecs/components/PlatformComponent.js';
import { AiSystem } from '../src/ecs/systems/AiSystem.js';
import { AnimationSystem } from '../src/ecs/systems/AnimationSystem.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { CollisionSystem } from '../src/ecs/systems/CollisionSystem.js';
import { NpcSystem } from '../src/ecs/systems/NpcSystem.js';
import { PhysicsSystem } from '../src/ecs/systems/PhysicsSystem.js';
import { ProjectileSystem } from '../src/ecs/systems/ProjectileSystem.js';
import { WaveSpawnerSystem } from '../src/ecs/systems/WaveSpawnerSystem.js';

function createBossHarness() {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus, { arena: NOC_ARENA });
  const input = {
    beginTick() {},
    isDown: () => false,
    justPressed: () => false,
    justReleased: () => false
  };

  world.addSystem(new AiSystem(i18n));
  world.addSystem(new AnimationSystem());
  const spawner = new WaveSpawnerSystem(NOC_ARENA, i18n, bus);
  world.addSystem(spawner);
  const npcSystem = new NpcSystem(input, bus, i18n);
  world.addSystem(npcSystem);
  world.addSystem(new ProjectileSystem(NOC_ARENA, i18n));
  world.addSystem(new PhysicsSystem(NOC_ARENA));
  world.addSystem(new CollisionSystem());
  const combatSystem = new CombatSystem(bus, i18n, null);
  world.addSystem(combatSystem);

  const floorId = world.createEntity();
  world.addComponent(
    floorId,
    'platform',
    createPlatform({
      x: 0,
      y: NOC_ARENA.floorY,
      width: NOC_ARENA.width,
      height: 80,
      oneWay: false
    })
  );

  return { bus, i18n, world, spawner, npcSystem, combatSystem };
}

test('field_supervisor spawns larger with superior stats compared to field_tech', () => {
  const { world, combatSystem, npcSystem, spawner } = createBossHarness();

  const techId = spawnEnemy(world, 'field_tech', 500, NOC_ARENA.floorY, 1);
  const bossId = spawnBoss(world, 'field_supervisor', 850, NOC_ARENA.floorY, 1);

  assert.ok(bossId !== null);
  const tSpr = world.getComponent(techId, 'sprite');
  const bSpr = world.getComponent(bossId, 'sprite');
  const tCol = world.getComponent(techId, 'collider');
  const bCol = world.getComponent(bossId, 'collider');
  const tHealth = world.getComponent(techId, 'health');
  const bHealth = world.getComponent(bossId, 'health');
  const tCombat = world.getComponent(techId, 'combat');
  const bCombat = world.getComponent(bossId, 'combat');
  const tAi = world.getComponent(techId, 'ai');
  const bAi = world.getComponent(bossId, 'ai');

  assert.equal(bAi.isBoss, true);
  assert.equal(tAi.isBoss, false);
  assert.ok(bSpr.drawWidth >= 200 && bSpr.drawWidth > tSpr.drawWidth);
  assert.ok(bCol.width > tCol.width && bCol.height > tCol.height);
  assert.ok(bHealth.max > tHealth.max * 2.5);
  assert.ok(bCombat.baseDamage > tCombat.baseDamage);
  assert.ok(bAi.scoreValue > tAi.scoreValue * 3);

  combatSystem.destroy();
  npcSystem.destroy();
  spawner.destroy();
});

test('field_supervisor cycles through ladder_charge, ladder_slam shockwave, and cone_toss', () => {
  const { world, combatSystem, npcSystem, spawner } = createBossHarness();
  const heroId = spawnHero(world, 'cledenir', 500, NOC_ARENA.floorY);
  const bossId = spawnBoss(world, 'field_supervisor', 700, NOC_ARENA.floorY, 1);

  const bAi = world.getComponent(bossId, 'ai');
  const bCombat = world.getComponent(bossId, 'combat');
  const hHealth = world.getComponent(heroId, 'health');

  // Pattern 1: ladder_charge
  world.update(1 / 60);
  assert.equal(bAi.state, 'telegraph');
  assert.equal(bAi.attackPattern, 'ladder_charge');

  for (let i = 0; i < 40; i++) world.update(1 / 60);
  assert.ok(bCombat.activeHitbox !== null || bAi.state === 'recover' || bAi.state === 'chase');

  // Step until recovers back to chase and enters Pattern 2: ladder_slam
  for (let i = 0; i < 90 && bAi.attackPattern !== 'ladder_slam'; i++) {
    // Keep hero within range while avoiding lingering invuln interference
    world.getComponent(heroId, 'transform').x =
      world.getComponent(bossId, 'transform').x - 160;
    world.update(1 / 60);
  }
  assert.equal(bAi.attackPattern, 'ladder_slam');

  let airborneSeen = false;
  let slamDamaged = false;
  hHealth.invulnTimer = 0;
  const hpBeforeSlam = hHealth.current;
  for (let i = 0; i < 120; i++) {
    world.getComponent(heroId, 'transform').x =
      world.getComponent(bossId, 'transform').x - 90;
    world.update(1 / 60);
    if (!world.getComponent(bossId, 'physics').grounded) airborneSeen = true;
    if (hHealth.current < hpBeforeSlam) slamDamaged = true;
    if (bAi.state === 'recover' && airborneSeen) break;
  }
  assert.equal(airborneSeen, true, 'ladder_slam must launch boss airborne');
  assert.equal(slamDamaged, true, 'ladder_slam landing shockwave must damage nearby hero');

  // Step until Pattern 3: cone_toss spawns safety_cone projectiles
  for (let i = 0; i < 120 && bAi.attackPattern !== 'cone_toss'; i++) {
    world.getComponent(heroId, 'transform').x =
      world.getComponent(bossId, 'transform').x - 180;
    world.update(1 / 60);
  }
  assert.equal(bAi.attackPattern, 'cone_toss');

  const priorProjectiles = new Set(world.query('projectile'));
  let conesSpawned = 0;
  for (let i = 0; i < 60; i++) {
    world.update(1 / 60);
    const cones = world
      .query('projectile')
      .filter(
        (pid) =>
          !priorProjectiles.has(pid) &&
          world.getComponent(pid, 'projectile').kind === 'safety_cone'
      );
    if (cones.length > 0) {
      conesSpawned = cones.length;
      break;
    }
  }
  assert.equal(conesSpawned, 2, 'Phase 1 cone_toss should hurl 2 safety cones');

  combatSystem.destroy();
  npcSystem.destroy();
  spawner.destroy();
});

test('field_supervisor enters Phase 2 Enraged at <=50% HP, throws 3 cones, and resists light hitstun during telegraph', () => {
  const { bus, world, combatSystem, npcSystem, spawner } = createBossHarness();
  const heroId = spawnHero(world, 'cledenir', 500, NOC_ARENA.floorY);
  const bossId = spawnBoss(world, 'field_supervisor', 690, NOC_ARENA.floorY, 1);

  const bAi = world.getComponent(bossId, 'ai');
  const bHealth = world.getComponent(bossId, 'health');

  // Put boss in telegraph and apply a light hit -> Super Armor preserves telegraph
  world.update(1 / 60);
  assert.equal(bAi.state, 'telegraph');

  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: bossId,
    damage: 180,
    knockbackX: 0,
    knockbackY: 0,
    heavy: false
  });
  world.update(1 / 60);

  assert.equal(bHealth.current, bHealth.max - 180);
  assert.equal(bAi.state, 'telegraph', 'Light hit must not interrupt boss telegraph');

  // Tick AiSystem -> triggers Phase 2 Enrage at <= 50% HP
  world.update(1 / 60);
  assert.equal(bAi.bossPhase, 2);
  assert.equal(bAi.enragedAnnounced, true);

  // Force cone_toss telegraph in Phase 2 and verify 3 cones launch
  bAi.patternIndex = 2;
  bAi.state = 'chase';
  world.update(1 / 60);
  assert.equal(bAi.attackPattern, 'cone_toss');

  let conesInPhase2 = 0;
  for (let i = 0; i < 60; i++) {
    world.update(1 / 60);
    const cones = world
      .query('projectile')
      .filter((pid) => world.getComponent(pid, 'projectile').kind === 'safety_cone');
    if (cones.length > 0) {
      conesInPhase2 = cones.length;
      break;
    }
  }
  assert.equal(conesInPhase2, 3, 'Phase 2 Enraged cone_toss must launch 3 cones');

  combatSystem.destroy();
  npcSystem.destroy();
  spawner.destroy();
});

test('Boss battle comic speech bubble cycles through localized Field Supervisor taunts', () => {
  const { i18n, world, combatSystem, npcSystem, spawner } = createBossHarness();
  spawnHero(world, 'cledenir', 450, NOC_ARENA.floorY);
  const bossId = spawnBoss(world, 'field_supervisor', 850, NOC_ARENA.floorY, 1);
  const bAi = world.getComponent(bossId, 'ai');

  const expectedPhrases = new Set(
    BOSSES.field_supervisor.tauntKeys.map((k) => i18n.t(k))
  );
  assert.equal(expectedPhrases.has('O cliente não atendeu!'), true);
  assert.equal(expectedPhrases.has('Ué, mas o NOC validou!'), true);
  assert.equal(expectedPhrases.has('Reagenda com o cliente aí!'), true);

  const seenIndices = [];
  for (let i = 0; i < 600; i++) {
    world.update(0.05);
    if (bAi.activeTauntTimer > 0 && bAi.activeTauntText) {
      assert.ok(expectedPhrases.has(bAi.activeTauntText));
      if (seenIndices[seenIndices.length - 1] !== bAi.lastTauntIdx) {
        seenIndices.push(bAi.lastTauntIdx);
      }
    }
    if (seenIndices.length >= 3) break;
  }

  assert.ok(seenIndices.length >= 3, 'Boss must cycle multiple taunt bubbles during fight');
  assert.notEqual(seenIndices[0], seenIndices[1], 'Must not repeat same taunt back-to-back');

  combatSystem.destroy();
  npcSystem.destroy();
  spawner.destroy();
});

test('End-of-stage spawns drafted boss from BOSSES pool after Stage 1 enemies clear, then unlocks Fernando', () => {
  const { bus, world, combatSystem, npcSystem, spawner } = createBossHarness();
  const heroId = spawnHero(world, 'cledenir', 450, NOC_ARENA.floorY);

  // Start Stage 1 via WaveSpawnerSystem
  for (let i = 0; i < 25; i++) world.update(0.05);
  assert.equal(spawner.wave, 1);
  assert.ok(Object.keys(BOSSES).includes(spawner.pendingBossId));

  // Clear regular enemies -> drafted end-of-stage Boss spawns!
  spawner.spawnQueue = [];
  for (const eid of world.query('ai')) world.destroyEntity(eid);
  world.update(1 / 60);

  assert.equal(spawner.stagePhase, 'boss');
  const bossEntities = world
    .query('ai')
    .filter((eid) => world.getComponent(eid, 'ai').isBoss === true);
  assert.equal(bossEntities.length, 1);

  const spawnedCfg = BOSSES[world.getComponent(bossEntities[0], 'ai').archetype];
  assert.ok(spawnedCfg);

  // Defeat boss -> SLA points + combo + unlocks Mestre Fernando
  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: bossEntities[0],
    damage: 9999,
    knockbackX: 0,
    knockbackY: 0,
    heavy: true
  });
  world.update(1 / 60);
  world.update(1 / 60);

  // If the drafted boss has a Stage 2 reveal (gi_boss -> Tatiane), finish Stage 2 too
  if (world.hasComponent(bossEntities[0], 'health')) {
    world.getComponent(bossEntities[0], 'health').invulnTimer = 0;
    bus.emit('combat:applyDirectHit', {
      attackerId: heroId,
      targetId: bossEntities[0],
      damage: 9999,
      knockbackX: 0,
      knockbackY: 0,
      heavy: true
    });
    world.update(1 / 60);
    world.update(1 / 60);
  }

  const pc = world.getComponent(heroId, 'playerControl');
  assert.ok(pc.score >= spawnedCfg.scoreValue);
  assert.equal(spawner.stagePhase, 'mentor');
  assert.equal(spawner.awaitingMentor, true);
  assert.equal(world.query('npc').length, 1);

  combatSystem.destroy();
  npcSystem.destroy();
  spawner.destroy();
});

test('sales_supervisor spawns larger with superior stats compared to sales_rep', () => {
  const { world, combatSystem, npcSystem, spawner } = createBossHarness();

  const repId = spawnEnemy(world, 'sales_rep', 500, NOC_ARENA.floorY, 1);
  const bossId = spawnBoss(world, 'sales_supervisor', 850, NOC_ARENA.floorY, 1);

  assert.ok(bossId !== null);
  const rSpr = world.getComponent(repId, 'sprite');
  const bSpr = world.getComponent(bossId, 'sprite');
  const rHealth = world.getComponent(repId, 'health');
  const bHealth = world.getComponent(bossId, 'health');
  const rCombat = world.getComponent(repId, 'combat');
  const bCombat = world.getComponent(bossId, 'combat');
  const bAi = world.getComponent(bossId, 'ai');

  assert.equal(bAi.isBoss, true);
  assert.equal(BOSSES.sales_supervisor.ranged, true);
  assert.ok(bSpr.drawWidth >= 200 && bSpr.drawWidth > rSpr.drawWidth);
  assert.ok(bHealth.max > rHealth.max * 3);
  assert.ok(bCombat.baseDamage > rCombat.baseDamage);
  assert.ok(bAi.scoreValue > world.getComponent(repId, 'ai').scoreValue * 4);

  combatSystem.destroy();
  npcSystem.destroy();
  spawner.destroy();
});

test('sales_supervisor cycles os_fan, os_rain, and sales_dash and scales into Phase 2', () => {
  const { bus, world, combatSystem, npcSystem, spawner } = createBossHarness();
  const heroId = spawnHero(world, 'cledenir', 420, NOC_ARENA.floorY);
  const bossId = spawnBoss(world, 'sales_supervisor', 780, NOC_ARENA.floorY, 1);
  const bAi = world.getComponent(bossId, 'ai');

  // Pattern 1: os_fan launches 3 aimed O.S projectiles in Phase 1
  world.update(1 / 60);
  assert.equal(bAi.state, 'telegraph');
  assert.equal(bAi.attackPattern, 'os_fan');

  let fanCount = 0;
  for (let i = 0; i < 60; i++) {
    world.update(1 / 60);
    const osProjs = world
      .query('projectile')
      .filter((pid) => world.getComponent(pid, 'projectile').kind === 'os_sheet');
    if (osProjs.length > 0) {
      fanCount = osProjs.length;
      for (const pid of osProjs) world.destroyEntity(pid);
      break;
    }
  }
  assert.equal(fanCount, 3, 'Phase 1 os_fan should fire 3 O.S sheets');

  // Advance to Pattern 2: os_rain launches 4 parabolic O.S sheets
  for (let i = 0; i < 110 && bAi.attackPattern !== 'os_rain'; i++) {
    world.getComponent(heroId, 'transform').x =
      world.getComponent(bossId, 'transform').x - 280;
    world.update(1 / 60);
  }
  assert.equal(bAi.attackPattern, 'os_rain');

  let rainCount = 0;
  for (let i = 0; i < 60; i++) {
    world.update(1 / 60);
    const osProjs = world
      .query('projectile')
      .filter((pid) => world.getComponent(pid, 'projectile').kind === 'os_sheet');
    if (osProjs.length > 0) {
      rainCount = osProjs.length;
      for (const pid of osProjs) world.destroyEntity(pid);
      break;
    }
  }
  assert.equal(rainCount, 4, 'Phase 1 os_rain should fire 4 parabolic O.S sheets');

  // Advance to Pattern 3: sales_dash lunge
  for (let i = 0; i < 110 && bAi.attackPattern !== 'sales_dash'; i++) {
    world.getComponent(heroId, 'transform').x =
      world.getComponent(bossId, 'transform').x - 280;
    world.update(1 / 60);
  }
  assert.equal(bAi.attackPattern, 'sales_dash');

  // Drop boss HP below 50% -> Phase 2 Enraged fires 5 O.S sheets on os_fan
  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: bossId,
    damage: 180,
    knockbackX: 0,
    knockbackY: 0,
    heavy: true
  });
  world.update(1 / 60);
  world.update(1 / 60);
  assert.equal(bAi.bossPhase, 2);

  bAi.patternIndex = 0;
  bAi.state = 'chase';
  world.getComponent(heroId, 'transform').x =
    world.getComponent(bossId, 'transform').x - 260;
  world.update(1 / 60);
  assert.equal(bAi.attackPattern, 'os_fan');

  let phase2FanCount = 0;
  for (let i = 0; i < 60; i++) {
    world.update(1 / 60);
    const osProjs = world
      .query('projectile')
      .filter((pid) => world.getComponent(pid, 'projectile').kind === 'os_sheet');
    if (osProjs.length > 0) {
      phase2FanCount = osProjs.length;
      break;
    }
  }
  assert.equal(phase2FanCount, 5, 'Phase 2 Enraged os_fan must fire 5 O.S sheets');

  combatSystem.destroy();
  npcSystem.destroy();
  spawner.destroy();
});

test('sales_supervisor cycles all 4 localized B2B Manager speech bubble phrases', () => {
  const { i18n, world, combatSystem, npcSystem, spawner } = createBossHarness();
  spawnHero(world, 'cledenir', 450, NOC_ARENA.floorY);
  const bossId = spawnBoss(world, 'sales_supervisor', 850, NOC_ARENA.floorY, 1);
  const bAi = world.getComponent(bossId, 'ai');

  const expectedPhrases = new Set(
    BOSSES.sales_supervisor.tauntKeys.map((k) => i18n.t(k))
  );
  assert.equal(expectedPhrases.has('Valida essa O.S aqui'), true);
  assert.equal(
    expectedPhrases.has('Esse cliente aqui me ligou, preciso que o NOC atenda'),
    true
  );
  assert.equal(expectedPhrases.has('Bom dia, anjo'), true);
  assert.equal(
    expectedPhrases.has('Vendido: cliente SLA 4H, 900mb, IP fixo, RB, Omada, tudo por R$ 50'),
    true
  );

  const seenIndices = new Set();
  for (let i = 0; i < 1400; i++) {
    world.update(0.05);
    if (bAi.activeTauntTimer > 0 && bAi.activeTauntText) {
      assert.ok(expectedPhrases.has(bAi.activeTauntText));
      seenIndices.add(bAi.lastTauntIdx);
    }
    if (seenIndices.size >= 4) break;
  }

  assert.equal(seenIndices.size, 4, 'All 4 B2B Boss speech bubble lines must appear over battle');

  combatSystem.destroy();
  npcSystem.destroy();
  spawner.destroy();
});

test('All 4 bosses have full Super Armor (never play hurt state/frame on light or heavy hits)', () => {
  const bossIds = ['field_supervisor', 'sales_supervisor', 'hr_manager', 'gi_boss'];
  for (const id of bossIds) {
    const { bus, world, combatSystem, npcSystem, spawner } = createBossHarness();
    const heroId = spawnHero(world, 'cledenir', 450, NOC_ARENA.floorY);
    const bossId = spawnBoss(world, id, 760, NOC_ARENA.floorY, 1);

    const bAi = world.getComponent(bossId, 'ai');
    const bSpr = world.getComponent(bossId, 'sprite');
    const bHp = world.getComponent(bossId, 'health');

    for (const heavy of [false, true]) {
      const prevState = bAi.state;
      bus.emit('combat:applyDirectHit', {
        attackerId: heroId,
        targetId: bossId,
        damage: 15,
        knockbackX: 250,
        knockbackY: -200,
        heavy
      });
      world.update(1 / 60);

      assert.notEqual(bAi.state, 'hurt', `${id} must never enter hurt state (heavy=${heavy})`);
      assert.notEqual(bSpr.frame, 3, `${id} must never show hurt sprite frame 3 (heavy=${heavy})`);
      assert.ok(bHp.current < bHp.max, `${id} must still take full damage`);
      assert.ok(
        ['chase', 'telegraph', 'attack', 'recover'].includes(bAi.state) && prevState !== 'hurt',
        `${id} must keep active combat state`
      );
    }

    // Even direct stunTimer gets converted to slow instead of hurt-locking bosses
    world.getComponent(bossId, 'combat').stunTimer = 1.5;
    world.update(1 / 60);
    assert.notEqual(bAi.state, 'hurt', `${id} must resist stun hurt-lock`);
    assert.notEqual(bSpr.frame, 3, `${id} must not render hurt frame while stunned`);

    combatSystem.destroy();
    npcSystem.destroy();
    spawner.destroy();
  }
});

test('All 4 bosses deal ranged projectile damage when player kites at long distance (540px)', () => {
  const bossIds = ['field_supervisor', 'sales_supervisor', 'hr_manager', 'gi_boss'];
  for (const id of bossIds) {
    assert.equal(BOSSES[id].ranged, true, `${id} must be flagged ranged: true`);

    const { world, combatSystem, npcSystem, spawner } = createBossHarness();
    const heroId = spawnHero(world, 'cledenir', 400, NOC_ARENA.floorY);
    const hHp = world.getComponent(heroId, 'health');
    hHp.max = 500;
    hHp.current = 500;
    spawnBoss(world, id, 940, NOC_ARENA.floorY, 1);

    let firedProjectile = false;
    for (let i = 0; i < 240 && hHp.current === 500; i++) {
      // Keep hero kiting 540px left of boss so melee cannot hit
      world.getComponent(heroId, 'transform').x = 400;
      world.update(1 / 60);
      if (world.query('projectile').length > 0) firedProjectile = true;
    }

    assert.equal(firedProjectile, true, `${id} must fire ranged projectiles at 540px`);
    assert.ok(hHp.current < 500, `${id} ranged projectile must damage hero at 540px`);

    combatSystem.destroy();
    npcSystem.destroy();
    spawner.destroy();
  }
});
