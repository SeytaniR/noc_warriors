/**
 * @file NocArenaScene.js
 * @description Scene orchestrator assembling the ECS World, platforms, systems,
 * and selected hero entity for the RL NET NOC Server Room arena.
 */

import { NOC_ARENA } from '../data/arenaLayout.js';
import { HEROES } from '../data/heroes.js';
import { PETS, DEFAULT_PET_ID } from '../data/pets.js';
import { World } from '../ecs/World.js';
import { createPlatform } from '../ecs/components/PlatformComponent.js';
import { spawnHero } from '../factories/HeroFactory.js';
import { spawnPet } from '../factories/PetFactory.js';
import { PlayerInputSystem } from '../ecs/systems/PlayerInputSystem.js';
import { AiSystem } from '../ecs/systems/AiSystem.js';
import { WaveSpawnerSystem } from '../ecs/systems/WaveSpawnerSystem.js';
import { NpcSystem } from '../ecs/systems/NpcSystem.js';
import { PetSystem } from '../ecs/systems/PetSystem.js';
import { AgentDroneSystem } from '../ecs/systems/AgentDroneSystem.js';
import { ProjectileSystem } from '../ecs/systems/ProjectileSystem.js';
import { PhysicsSystem } from '../ecs/systems/PhysicsSystem.js';
import { CollisionSystem } from '../ecs/systems/CollisionSystem.js';
import { CombatSystem } from '../ecs/systems/CombatSystem.js';
import { AnimationSystem } from '../ecs/systems/AnimationSystem.js';
import { ParticleSystem } from '../ecs/systems/ParticleSystem.js';
import { CameraSystem } from '../ecs/systems/CameraSystem.js';
import { RenderSystem } from '../ecs/systems/RenderSystem.js';

/**
 * Coordinates the NOC Warriors arena lifecycle and ECS systems.
 */
export class NocArenaScene {
  /**
   * @param {object} deps - Scene service dependencies.
   */
  constructor({ eventBus, input, assets, viewport, i18n, gameLoop }) {
    this.eventBus = eventBus;
    this.input = input;
    this.assets = assets;
    this.viewport = viewport;
    this.i18n = i18n;
    this.gameLoop = gameLoop;

    this.selectedHeroId = 'cledenir';
    this.selectedPetId = DEFAULT_PET_ID;
    this.world = new World(eventBus, { arena: NOC_ARENA });
    this.heroId = null;
    this.petEntityId = null;

    this.waveSystem = new WaveSpawnerSystem(NOC_ARENA, i18n, eventBus);
    this.npcSystem = new NpcSystem(input, eventBus, i18n);
    this.petSystem = new PetSystem(NOC_ARENA, i18n, eventBus);
    this.combatSystem = new CombatSystem(eventBus, i18n, gameLoop);
    this.cameraSystem = new CameraSystem(viewport, NOC_ARENA, eventBus);
    this.renderSystem = new RenderSystem(assets, this.cameraSystem, viewport, NOC_ARENA, i18n);

    this.world
      .addSystem(new PlayerInputSystem(input, i18n))
      .addSystem(new AiSystem(i18n))
      .addSystem(this.waveSystem)
      .addSystem(this.npcSystem)
      .addSystem(this.petSystem)
      .addSystem(new AgentDroneSystem())
      .addSystem(new ProjectileSystem(NOC_ARENA, i18n))
      .addSystem(new PhysicsSystem(NOC_ARENA))
      .addSystem(new CollisionSystem())
      .addSystem(this.combatSystem)
      .addSystem(new AnimationSystem())
      .addSystem(new ParticleSystem())
      .addSystem(this.cameraSystem)
      .addSystem(this.renderSystem);
  }

  /**
   * Choose active hero ID before starting or resetting a match.
   * @param {string} heroId - Key from `HEROES` ('cledenir' | 'thiago').
   */
  setHero(heroId) {
    if (HEROES[heroId]) {
      this.selectedHeroId = heroId;
    }
  }

  /**
   * Choose active intern pet ID before starting or resetting a match.
   * @param {string} petId - Key from `PETS` ('gilbert' | 'joao').
   */
  setPet(petId) {
    if (PETS[petId]) {
      this.selectedPetId = petId;
    }
  }

  /**
   * Initialize or reset the arena floor, server-rack platforms, waves, and hero.
   */
  reset() {
    this.world.clearEntities();
    this.waveSystem.reset();
    this.npcSystem.reset();
    this.petSystem.reset();

    for (const plat of NOC_ARENA.platforms) {
      const pid = this.world.createEntity();
      this.world.addComponent(pid, 'platform', createPlatform(plat));
    }

    this.heroId = spawnHero(
      this.world,
      this.selectedHeroId,
      NOC_ARENA.playerSpawn.x,
      NOC_ARENA.playerSpawn.y
    );

    this.petEntityId = spawnPet(
      this.world,
      this.selectedPetId,
      this.heroId,
      NOC_ARENA.playerSpawn.x - 78,
      NOC_ARENA.playerSpawn.y
    );

    this.cameraSystem.x = NOC_ARENA.playerSpawn.x;
    this.cameraSystem.y = NOC_ARENA.playerSpawn.y - 120;
    this.emitHudSnapshot();
  }

  /**
   * Advance ECS simulation by fixed step `dt` and publish HUD state.
   */
  update(dt) {
    this.world.update(dt);
    this.emitHudSnapshot();
  }

  /**
   * Tick visual-only effects (screen shake decay) during hitstop frames.
   */
  tickVisual(dt) {
    this.cameraSystem.tickVisual(dt);
  }

  /**
   * Render current ECS state onto the 2D canvas context.
   */
  render(ctx) {
    this.world.render(ctx);
  }

  /**
   * Publish lightweight HUD telemetry over EventBus for HudController.
   */
  emitHudSnapshot() {
    if (this.heroId === null) return;
    const h = this.world.getComponent(this.heroId, 'health');
    const c = this.world.getComponent(this.heroId, 'combat');
    const pc = this.world.getComponent(this.heroId, 'playerControl');
    const upg = this.world.getComponent(this.heroId, 'upgradeStats');
    const pet = this.petEntityId !== null ? this.world.getComponent(this.petEntityId, 'pet') : null;
    if (!h || !c || !pc) return;

    this.eventBus.emit('hud:update', {
      heroId: pc.heroId,
      hp: h.current,
      maxHp: h.max,
      fury: c.fury,
      maxFury: c.maxFury,
      furyActive: c.furyActiveTimer > 0,
      holdMusicActive: c.holdMusicTimer > 0,
      parryActive: c.parryTimer > 0,
      wave: this.waveSystem.wave,
      stagePhase: this.waveSystem.stagePhase,
      difficultyTier: this.waveSystem.currentStagePlan?.difficulty?.tier ?? 'normal',
      score: pc.score,
      combo: c.comboCount,
      bestCombo: c.bestCombo,
      knowledgeLevel: upg?.level ?? 0,
      shieldCharges: upg?.shieldCharges ?? 0,
      petId: pet?.petId ?? this.selectedPetId,
      petState: pet?.state ?? 'leaving',
      petTimer: pet?.timer ?? 0,
      petDamageBuffTimer: c.petDamageBuffTimer ?? 0,
      cooldowns: { ...c.cooldowns }
    });
  }

  /**
   * Build a serializable run-summary payload ready for future online ranking/leaderboards.
   * Preserves SLA score, max combo, stage reached, stages cleared, and Fernando upgrade depth.
   * @returns {{
   *   heroId: string,
   *   petId: string,
   *   stage: number,
   *   stagesCleared: number,
   *   score: number,
   *   bestCombo: number,
   *   enemiesDefeated: number,
   *   knowledgeLevel: number,
   *   difficultyTier: string,
   *   timestamp: number
   * }} Serializable run summary record.
   */
  getRunSummary() {
    const c = this.heroId !== null ? this.world.getComponent(this.heroId, 'combat') : null;
    const pc = this.heroId !== null ? this.world.getComponent(this.heroId, 'playerControl') : null;
    const upg = this.heroId !== null ? this.world.getComponent(this.heroId, 'upgradeStats') : null;
    const currentStage = this.waveSystem.wave;
    const stagesCleared =
      this.waveSystem.mentorSpawnedForWave >= currentStage && currentStage > 0
        ? currentStage
        : Math.max(0, currentStage - 1);

    return {
      heroId: pc?.heroId ?? this.selectedHeroId,
      petId: this.selectedPetId,
      stage: currentStage,
      stagesCleared,
      score: pc?.score ?? 0,
      bestCombo: c?.bestCombo ?? 0,
      enemiesDefeated: pc?.enemiesDefeated ?? 0,
      knowledgeLevel: upg?.level ?? 0,
      difficultyTier: this.waveSystem.currentStagePlan?.difficulty?.tier ?? 'normal',
      timestamp: Date.now()
    };
  }

  /**
   * Clean up scene system listeners.
   */
  destroy() {
    this.npcSystem.destroy();
    this.waveSystem.destroy();
    this.combatSystem.destroy();
    this.cameraSystem.destroy();
  }
}
