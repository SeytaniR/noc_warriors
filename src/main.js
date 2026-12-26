/**
 * @file main.js
 * @description Slim application bootstrap wiring Core services, i18n, procedural
 * Web Audio, NocArenaScene, and UI controllers cleanly together.
 */

import { EventBus } from './core/EventBus.js';
import { AssetLoader } from './core/AssetLoader.js';
import { ViewportManager } from './core/ViewportManager.js';
import { ControlsConfigManager } from './core/ControlsConfigManager.js';
import { InputManager } from './core/InputManager.js';
import { GameLoop } from './core/GameLoop.js';
import { I18nManager } from './i18n/I18nManager.js';
import { AudioEngine } from './audio/AudioEngine.js';
import { SfxSynth } from './audio/SfxSynth.js';
import { MusicSynth } from './audio/MusicSynth.js';
import { VoiceManager } from './audio/VoiceManager.js';
import { NocArenaScene } from './scenes/NocArenaScene.js';
import { HudController } from './ui/HudController.js';
import { ModalController } from './ui/ModalController.js';
import { CabeloEventController } from './ui/CabeloEventController.js';
import { TouchControlsController } from './ui/TouchControlsController.js';
import { ControlsEditorController } from './ui/ControlsEditorController.js';
import { OnlineClient } from './net/OnlineClient.js';
import { MAPS_BY_ID } from './data/arenaLayout.js';
import { spawnComicPopup } from './factories/VfxFactory.js';

const ASSET_MANIFEST = {
  cledenir_sheet: './assets/cledenir_sheet.png',
  cledenir_portrait: './assets/cledenir_portrait.png',
  thiago_sheet: './assets/thiago_sheet.png',
  thiago_portrait: './assets/thiago_portrait.png',
  filipe_sheet: './assets/filipe_sheet.png',
  filipe_portrait: './assets/filipe_portrait.png',
  bruno_sheet: './assets/bruno_sheet.png',
  bruno_portrait: './assets/bruno_portrait.png',
  bruno_ox_sheet: './assets/bruno_ox_sheet.png',
  paulo_sheet: './assets/paulo_sheet.png',
  paulo_portrait: './assets/paulo_portrait.png',
  fernando_sheet: './assets/fernando_sheet.png',
  fernando_portrait: './assets/fernando_portrait.png',
  giuliano_sheet: './assets/giuliano_sheet.png',
  giuliano_portrait: './assets/giuliano_portrait.png',
  cabelo_portrait: './assets/cabelo_portrait.png',
  kingdog_upside_down: './assets/kingdog_upside_down.png',
  salgado_8reais: './assets/salgado_8reais.png',
  gilbert_sheet: './assets/gilbert_sheet.png',
  gilbert_portrait: './assets/gilbert_portrait.png',
  joao_sheet: './assets/joao_sheet.png',
  joao_portrait: './assets/joao_portrait.png',
  field_tech_sheet: './assets/field_tech_sheet.png',
  sales_rep_sheet: './assets/sales_rep_sheet.png',
  field_supervisor_sheet: './assets/field_supervisor_sheet.png',
  sales_supervisor_sheet: './assets/sales_supervisor_sheet.png',
  hr_analyst_sheet: './assets/hr_analyst_sheet.png',
  hr_manager_sheet: './assets/hr_manager_sheet.png',
  gi_drone_sheet: './assets/gi_drone_sheet.png',
  gi_boss_sheet: './assets/gi_boss_sheet.png',
  gi_boss_tatiane_sheet: './assets/gi_boss_tatiane_sheet.png',
  lp_goblin_sheet: './assets/lp_goblin_sheet.png',
  vfx_sheet: './assets/vfx_sheet.png',
  noc_arena_bg: './assets/noc_arena_bg.png'
};

/**
 * Initialize and launch NOC Warriors.
 */
async function bootstrap() {
  const eventBus = new EventBus();
  const i18n = new I18nManager(eventBus);
  i18n.translateDOM();

  const canvas = document.getElementById('game-canvas');
  const stageContainer = document.getElementById('stage-container');
  const ctx = canvas.getContext('2d');

  const viewport = new ViewportManager(canvas, stageContainer, eventBus);
  const controlsConfig = new ControlsConfigManager(eventBus);
  const input = new InputManager(eventBus, controlsConfig);
  const assets = new AssetLoader();

  const audioEngine = new AudioEngine(eventBus);
  new SfxSynth(audioEngine, eventBus);
  const music = new MusicSynth(audioEngine, eventBus);
  const voices = new VoiceManager(audioEngine, eventBus);
  voices.preloadSelectClips();

  await assets.loadAll(ASSET_MANIFEST);
  viewport.update();

  let gameState = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
  input.bindCanvasMouse(canvas, () => gameState === 'playing');

  const gameLoop = new GameLoop({
    onUpdate: (dt) => {
      if (gameState === 'playing') {
        scene.update(dt);
        if (input.justPressed('pause')) {
          pauseGame();
        }
      }
    },
    onVisualTick: (dt) => {
      scene.tickVisual(dt);
    },
    onRender: () => {
      scene.render(ctx);
    }
  });

  const scene = new NocArenaScene({
    eventBus,
    input,
    assets,
    viewport,
    i18n,
    gameLoop
  });

  const onlineClient = new OnlineClient(eventBus);
  onlineClient.restoreSession();

  const hud = new HudController(eventBus, i18n, controlsConfig);
  const modals = new ModalController({
    eventBus,
    i18n,
    audioEngine,
    viewport,
    onlineClient
  });
  const cabeloController = new CabeloEventController({ eventBus, i18n });
  const touchControls = new TouchControlsController(input, controlsConfig, viewport);
  const controlsEditor = new ControlsEditorController({
    eventBus,
    i18n,
    input,
    controlsConfig,
    viewport,
    modals,
    touchControls
  });

  /** Transition into active gameplay. */
  function startNewGame() {
    const forcedMapId =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('map')
        : null;
    if (forcedMapId && MAPS_BY_ID[forcedMapId]) {
      scene.applyMap(MAPS_BY_ID[forcedMapId]);
    } else {
      scene.draftRandomMap();
    }
    scene.reset();
    spawnComicPopup(
      scene.world,
      scene.activeArena.playerSpawn.x,
      scene.activeArena.playerSpawn.y - 160,
      i18n.t('callouts.mapBanner', {
        map: i18n.t(`maps.${scene.activeArena.id}.name`)
      }),
      '#00e5ff',
      28
    );
    eventBus.emit('npc:proximity', { inRange: false, npcId: null });
    gameState = 'playing';
    gameLoop.setPaused(false);
    hud.setVisible(true);
    modals.show('none');
    music.setDuck('pause', false);
    music.playTrack('battle', { restart: true });
  }

  /** Pause gameplay and show Pause modal. */
  function pauseGame() {
    if (gameState !== 'playing') return;
    gameState = 'paused';
    gameLoop.setPaused(true);
    input.clearAll();
    music.setDuck('pause', true);
    modals.show('pause');
  }

  /** Resume paused gameplay. */
  function resumeGame() {
    if (gameState !== 'paused') return;
    gameState = 'playing';
    gameLoop.setPaused(false);
    music.setDuck('pause', false);
    modals.show('none');
  }

  /** Return cleanly to Title Screen. */
  function backToMenu() {
    cabeloController.close();
    onlineClient.leaveRoom();
    scene.setMatchConfig({ mode: 'solo' });
    scene.reset();
    eventBus.emit('npc:proximity', { inRange: false, npcId: null });
    gameState = 'menu';
    gameLoop.setPaused(true);
    hud.setVisible(false);
    music.setDuck('pause', false);
    music.playTrack('menu');
    modals.show('title');
  }

  eventBus.on('ui:selectHero', ({ heroId }) => {
    scene.setHero(heroId);
    scene.reset();
    if (onlineClient.room) {
      onlineClient.selectLoadout(scene.selectedHeroId, scene.selectedPetId);
    }
  });
  eventBus.on('ui:selectPet', ({ petId }) => {
    scene.setPet(petId);
    scene.reset();
    if (onlineClient.room) {
      onlineClient.selectLoadout(scene.selectedHeroId, scene.selectedPetId);
    }
  });
  eventBus.on('ui:triggerAction', ({ action }) => {
    if (gameState === 'playing') {
      input.pulseVirtualAction(action);
    }
  });
  eventBus.on('ui:startGame', () => {
    scene.setMatchConfig({ mode: 'solo' });
    startNewGame();
  });
  eventBus.on('ui:restartGame', () => {
    cabeloController.close();
    startNewGame();
  });
  eventBus.on('ui:pauseGame', pauseGame);
  eventBus.on('ui:resumeGame', resumeGame);
  eventBus.on('ui:mainMenu', backToMenu);

  eventBus.on('net:matchStart', ({ room }) => {
    if (!room) return;
    const localPlayer = (room.players || []).find(
      (p) => p.userId === onlineClient.user?.id
    );
    const mode =
      room.mode === 'pvp'
        ? 'pvp'
        : room.hostUserId === onlineClient.user?.id
          ? 'coop_host'
          : 'coop_guest';
    scene.setMatchConfig({
      mode,
      localUserId: onlineClient.user?.id ?? null,
      localNick: onlineClient.user?.nick ?? '',
      localSlot: localPlayer?.slot ?? 0,
      roomCode: room.code,
      round: room.round ?? 1,
      players: room.players || []
    });
    startNewGame();
  });

  eventBus.on('net:pvpMatchEnd', (payload) => {
    if (scene.matchConfig.mode !== 'pvp') return;
    gameState = 'gameover';
    gameLoop.setPaused(true);
    music.stop();
    modals.showPvpResult(payload);
  });

  eventBus.on('npc:openDialogue', (payload) => {
    if (gameState !== 'playing') return;
    gameState = 'mentor';
    gameLoop.setPaused(true);
    input.clearAll();
    modals.showMentorDialogue(payload);
  });

  eventBus.on('ui:pickUpgrade', ({ upgradeId }) => {
    if (gameState !== 'mentor') return;
    modals.show('none');
    gameState = 'playing';
    gameLoop.setPaused(false);
    eventBus.emit('mentor:selectUpgrade', { upgradeId });
  });

  eventBus.on('cabelo:triggerPortal', (payload) => {
    if (gameState !== 'playing' || scene.matchConfig.mode !== 'solo') return;
    gameState = 'cabelo';
    gameLoop.setPaused(true);
    input.clearAll();
    music.setDuck('pause', true);
    cabeloController.open(payload);
  });

  eventBus.on('cabelo:resolved', ({ outcome, deathPayload }) => {
    if (gameState !== 'cabelo') return;
    const res = scene.resolveCabeloChoice(outcome);
    if (res.revived) {
      gameState = 'playing';
      gameLoop.setPaused(false);
      music.setDuck('pause', false);
      modals.show('none');
      return;
    }
    eventBus.emit('game:over', {
      score: deathPayload?.score ?? 0,
      bestCombo: deathPayload?.bestCombo ?? 0,
      enemiesDefeated: deathPayload?.enemiesDefeated ?? 0,
      reason: 'food_poisoning'
    });
  });

  eventBus.on('game:over', ({ score, bestCombo, reason }) => {
    if (scene.matchConfig.mode === 'pvp') return;
    cabeloController.close();
    gameState = 'gameover';
    gameLoop.setPaused(true);
    music.stop();
    const runSummary = scene.getRunSummary();
    const onlineMode = scene.matchConfig.mode.startsWith('coop') ? 'coop' : 'solo';
    eventBus.emit('ranking:runCompleted', { ...runSummary, mode: onlineMode });
    if (onlineClient.token) {
      onlineClient.submitRun({ ...runSummary, mode: onlineMode });
    }
    modals.showGameOver({
      wave: scene.waveSystem.wave,
      score,
      bestCombo,
      reason,
      runSummary
    });
  });

  // Render initial backdrop frame behind the Title Screen and queue Menu soundtrack
  scene.reset();
  gameLoop.setPaused(true);
  hud.setVisible(false);
  modals.show('title');
  music.playTrack('menu');
  if (typeof window !== 'undefined' && window.location.search.includes('qa=1')) {
    window.__NOC_QA__ = {
      scene,
      eventBus,
      modals,
      hud,
      controlsConfig,
      controlsEditor,
      cabeloController
    };
  }
  gameLoop.start();
}

bootstrap();
