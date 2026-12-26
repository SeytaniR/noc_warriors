# Arquitetura Técnica — NOC Warriors

## 1. Visão Geral (ECS Puro em ES6)
O motor foi projetado sem dependências de engine externa, utilizando **Entity-Component-System (ECS)** puro em ES6 sobre HTML5 Canvas 2D + camada de UI HTML/CSS reativa a eventos (`EventBus`).

```
[InputManager] (Teclado + Touch + Gamepad)
      │
      ▼
[GameLoop (1/60s fixo + Hitstop)] ──► [NocArenaScene.update(dt) -> World.update(dt)]
                                            1.  PlayerInputSystem
                                            2.  AiSystem
                                            3.  WaveSpawnerSystem
                                            4.  NpcSystem
                                            5.  PetSystem
                                            6.  AgentDroneSystem
                                            7.  ProjectileSystem
                                            8.  PhysicsSystem
                                            9.  CollisionSystem
                                            10. CombatSystem
                                            11. AnimationSystem
                                            12. ParticleSystem
                                            13. CameraSystem
                                                 │
[NocArenaScene.render(ctx) -> World.render(ctx)] ◄─┘
      └── 14. RenderSystem (BG Parallax + Plataformas + Npcs + Atores + Pets + Drones + Cabos + Projéteis + Partículas)

[EventBus] ◄──► [AudioEngine / SfxSynth / MusicSynth] + [HudController / ModalController]
```

---

## 2. Mapa Completo de Módulos (`src/`)

- **`src/core/`**
  - `EventBus.js`: Barramento publish/subscribe que desacopla ECS, UI e áudio.
  - `GameLoop.js`: Fixed timestep `1/60`s com clamp de delta (`0.05s`) e congelamento tátil (**hitstop**).
  - `ControlsConfigManager.js`: Persistência em `localStorage` (`noc_warriors_controls_v1`) das teclas do Desktop (com troca de conflito e bloqueio de `Escape`) e offsets/escalas touch por layout (`mobile-portrait`, `mobile-landscape`, `desktop`).
  - `InputManager.js`: Ações lógicas (`moveLeft`, `moveRight`, `jump`, `down`, `attack`, `dash`, `grapple`, `shock90v`, `holdMusic`, `sipFury`, `interact`, `pause`) unificando teclado configurável, touch e gamepad.
  - `AssetLoader.js`: Pré-carregamento assíncrono de imagens com fallback seguro para testes headless.
  - `ViewportManager.js`: Classifica `desktop`, `mobile-landscape` e `mobile-portrait`, ajustando `data-layout-mode` no `<html>` e recalculando zoom de câmera.

- **`src/ecs/World.js`**
  - Gerencia IDs de entidades, mapas de componentes, queries por assinatura e destruição segura ao final do tick (`flushDestroyed()`).
  - **Importante:** `world.addComponent(id, name, data)` retorna `id` (numérico), **não** é encadeável.

- **`src/ecs/components/` (16 Componentes Puros — zero métodos)**
  - `TransformComponent`, `PhysicsComponent`, `ColliderComponent`, `HealthComponent`, `CombatComponent`, `SpriteComponent`, `PlayerControlComponent`, `AiComponent`, `CableChainComponent`, `ParticleComponent`, `PlatformComponent`, `ProjectileComponent`, `AgentDroneComponent`, `NpcComponent`, `PetComponent`, `UpgradeStatsComponent`.

- **`src/ecs/skills/` (5 Módulos de Habilidades de Heróis)**
  - `cledenirSkills.js`, `thiagoSkills.js`, `filipeSkills.js`, `brunoSkills.js`, `pauloSkills.js`.
  - Interface padrão exportada por cada módulo:
    - `onComboAttack(ctx)`, `castSkill1(ctx)`, `castSkill2(ctx)`, `castSkill3(ctx)`, `activateUltimate(ctx)`.

- **`src/data/` (Tabelas de Balanceamento Puras)**
  - `heroes.js`: Stats, combos, cooldowns, `furyLabelKey`, `skillKeys`, `touchKeys` dos 5 heróis.
  - `pets.js`: Stats e buffs dos 2 estagiários-pet (`gilbert`, `joao`).
  - `voices.js`: Manifesto dos 32 clipes de voz em inglês (`assets/voices/*.mp3`) e das trilhas sonoras de Menu/Batalha (`assets/music/*.mp3`).
  - `cabelo.js`: Regras puras do evento único de segunda chance **Bar do Cabelo (King Dog)** (`CABELO_PRICE_BRL`, `shuffleCabeloOutcomes`, `applyCabeloOutcome`).
  - `enemies.js`: Pool regular `ENEMIES` (`field_tech`, `sales_rep`, `hr_analyst`, `gi_drone`), pool de chefes `BOSSES` (`field_supervisor`, `sales_supervisor`, `hr_manager`, `gi_boss`) e `EVENT_ENEMIES` (`lp_goblin` do evento aleatório da LP Internet), mais helpers `getEligibleEnemyPool` e `getEligibleBossPool`.
  - `stages.js`: Gerador procedural de fases (`computeStageDifficulty`, `rollEnemiesFromPool`, `rollBossFromPool`, `generateStagePlan`), escalando HP, dano, velocidade, telégrafo, recuperação, simultaneidade e pontuação por fase.
  - `arenaLayout.js`: Pool expandida de 4 mapas (`MAP_POOL`: `noc_datacenter`, `telecom_rooftop`, `fiber_street`, `olt_substation` em `2520–2640 x 780`, `floorY: 660`), `pickRandomMap` e `pickMapForRoomCode`.
  - `ArenaBackgroundRenderer.js` *(usado por `RenderSystem`)*: renderiza parallax multi-camada e animações dinâmicas em Canvas 2D para cada tema (`datacenter`, `rooftop`, `street`, `substation`).
  - `upgrades.js`: Catálogo de 8 Upgrades de Conhecimento roguelite (`KNOWLEDGE_UPGRADES` + `FERNANDO_QUOTE_KEYS`) e os 5 acordos de risco/recompensa do Mercador Giuliano (`GIULIANO_OFFERS` + `GIULIANO_QUOTE_KEYS`).

- **`src/factories/`**
  - `HeroFactory.js` (`spawnHero`), `PetFactory.js` (`spawnPet`), `EnemyFactory.js` (`spawnEnemy`, `spawnBoss`, `spawnEventEnemy`), `NpcFactory.js` (`spawnMentorFernando`, `spawnMerchantGiuliano`), `VfxFactory.js` (`spawnVfxBurst`, `spawnSparks`, `spawnShockRing`, `spawnComicPopup`).

- **`src/ecs/systems/`**
  - `AiSystem.js` + `GiAiHelpers.js`: máquina de estados dos inimigos terrestres, drones voadores evasivos (`gi_drone`) e 4 chefes com múltiplos padrões e Fase 2.
  - `LpBgpEventSystem.js`: evento aleatório do Duende Azul da LP Internet (pausa waves, perseguição de 30s pelo BGP).
  - `MegachipsPingEventSystem.js` + `MegachipsOverlayRenderer.js`: evento aleatório do Cliente Megachips (pacotes ICMP `PING` caindo com oscilação, limite de `25%` de perda e monitor HUD dedicado), mutuamente exclusivo com `LpBgpEventSystem` via `world.resources`.

- **`src/audio/` (Web Audio API + Vozes & Trilhas MP3)**
  - `AudioEngine.js`, `SfxSynth.js` (SFX 100% procedurais), `VoiceManager.js` (28 falas em inglês sem sobreposição), `MusicSynth.js` (trilhas `menu_theme.mp3` / `battle_theme.mp3` com ducking + chimes procedurais de Hold Music).

- **`src/i18n/`**
  - `I18nManager.js` + `locales/{pt-BR,en,es}.json`.

- **`src/net/` & `server/` (Online — Contas, Ranking, Coop & PvP)**
  - `src/net/OnlineClient.js`: Cliente HTTP + WebSocket (`/api/*` e `/ws`) que resolve automaticamente a URL de produção (`https://noc-warriors.149.130.184.176.sslip.io` no GitHub Pages ou mesma origem quando servido na VPS).
  - `server/auth.js`: Hashing `scrypt` com salt + `timingSafeEqual`, validação de Nick (`3–20` chars) e Senha (`4–64` chars), e tokens JWT HMAC-SHA256.
  - `server/db.js`: Persistência SQLite nativa (`node:sqlite`, WAL) com tabelas `users` (high score, melhor combo, estágio máximo, `pvp_wins`, `pvp_losses`) e `runs`.
  - `server/RoomManager.js`: Gerenciador de salas **Coop** (até 4 jogadores, host-authoritative para inimigos/hits) e **PvP 1v1 Melhor de 3** (rate-limit de hit 70ms, clamp de dano `1..95`, reset de rounds e contagem de vitórias).
  - `server/index.js`: Servidor HTTP + WebSocket (`ws`) servindo `dist/`, CORS, `/health`, `/api/auth/{register,login,me}`, `/api/ranking`, `/api/ranking/submit`, `/api/rooms` e upgrade `/ws`.

- **`src/ui/` & `src/styles/`**
  - `HudController.js`, `ModalController.js`, `CabeloEventController.js`, `TouchControlsController.js`, `ControlsEditorController.js`.
  - CSS modular em `tokens.css`, `layout.css`, `hud.css`, `modals.css`, `touch.css`.

---

## 3. Contrato do `EventBus` (Eventos Oficiais)

| Evento | Emissor | Consumidor(es) | Payload |
| --- | --- | --- | --- |
| `ui:selectHero` | `ModalController` | `main.js` | `{ heroId }` |
| `ui:selectPet` | `ModalController` | `main.js` | `{ petId }` |
| `ui:startGame` / `ui:restartGame` | `ModalController` | `main.js` | `void` |
| `ui:pauseGame` / `ui:resumeGame` / `ui:mainMenu` | `ModalController` | `main.js` | `void` |
| `ui:interactNpc` | `HudController` | `NpcSystem` | `void` |
| `ui:pickUpgrade` | `ModalController` | `main.js` | `{ upgradeId }` |
| `hud:update` | `NocArenaScene` | `HudController` | snapshot HP/Fury/wave/stagePhase/difficultyTier/score/combo/knowledgeLevel/shieldCharges/cooldowns |
| `npc:proximity` | `NpcSystem`, `main.js` | `HudController` | `{ inRange, npcId }` |
| `npc:openDialogue` | `NpcSystem` | `main.js` -> `ModalController` | `{ npcId, waveCleared, quoteKey, upgrades }` |
| `mentor:selectUpgrade` | `main.js` | `NpcSystem` | `{ upgradeId }` |
| `mentor:dismissed` | `NpcSystem` | `WaveSpawnerSystem` | `{ waveCleared }` |
| `combat:applyDirectHit` | Skills / `ProjectileSystem` | `CombatSystem` | `{ attackerId, targetId, damage, knockbackX, knockbackY, heavy }` |
| `combat:hit` / `combat:playerHurt` / `combat:enemyDefeated` | `CombatSystem` | `SfxSynth` | `{ heavy, damage, targetId }` / `{ damage }` / `{ archetype, isBoss, points }` |
| `wave:start` | `WaveSpawnerSystem` | `SfxSynth` | `{ wave, stage, difficulty, hasBoss, bossId }` |
| `stage:bossSpawn` | `WaveSpawnerSystem` | Futuro HUD/VFX de Chefe | `{ wave, stage, bossId, entityId }` |
| `game:over` | `CombatSystem` | `main.js` | `{ score, bestCombo, enemiesDefeated }` |
| `ranking:runCompleted` | `main.js` | Futuro Ranking Online | `{ heroId, petId, stage, stagesCleared, score, bestCombo, enemiesDefeated, knowledgeLevel, difficultyTier, timestamp }` |
| `camera:shake` | `CombatSystem` / Skills / `ProjectileSystem` | `CameraSystem` | `{ amount }` |
| `music:holdMode` | Skills / `PlayerInputSystem` | `MusicSynth` | `{ active }` |
| `i18n:changed` | `I18nManager` | `ModalController`, `HudController` | `{ locale }` |
| `input:gesture` | `InputManager`, UI | `AudioEngine` | `void` |
| `sfx:*` | Sistemas / Skills / UI | `SfxSynth` | varia por SFX |

---

## 4. Pipeline de Assets, Vite & GitHub Pages

- **Por que os PNGs ficam na raiz `assets/` (e NÃO em `public/assets/`)?**
  - O deploy no GitHub Pages suporta tanto a publicação estática direta da branch `main` quanto o workflow `.github/workflows/deploy-pages.yml` (`npm run build`).
  - Em `vite.config.js`, `base: './'` garante caminhos relativos (funciona em subpasta `/noc_warriors/` do GitHub Pages e dentro de WebView Android/Capacitor), enquanto o plugin `copyStaticGameAssets()` copia `assets/` -> `dist/assets/` durante `closeBundle()`, deixando chunks hashed em `dist/bundles/`.
  - Portanto, `./assets/<arquivo>.png` resolve identicamente no Vite dev, `vite preview`, GitHub Pages e Capacitor APK.

---

## 5. Servidor Online, Docker & Reverse Proxy Isolado (Oracle VPS)

- **Stack de Produção:** Container ARM64 multi-stage `node:24-alpine` (`Dockerfile` + `docker-compose.yml`), rodando como usuário não-root `node` na porta interna `3000`, com volume persistente `noc_warriors_data` (`/app/data/noc_warriors.db`), limite de recursos `mem_limit: 384m` / `cpus: "0.5"`, e rede privada `noc_warriors_net` + rede externa `proxy_net`.
- **Reverse Proxy Caddy (`deploy/noc-warriors.caddy`):** Copia apenas o site `noc-warriors.149.130.184.176.sslip.io` para `/srv/infra/caddy/sites/noc-warriors.caddy` sem tocar nos arquivos de outros projetos (`/srv/apps/mmorpg/`, `/srv/apps/rotas/`) nem no `Caddyfile` central.
- **Estado Compartilhado no ECS Multiplayer:** `NocArenaScene` registra configurações da partida online em `world.resources.multiplayer`, sincronizando jogadores remotos, inimigos coop (host-authoritative) e duelos PvP 1v1 a 20 Hz via `OnlineClient` enquanto `WaveSpawnerSystem.enabled` desativa o spawn local para convidados Coop e partidas PvP.

---

## 6. Armadilhas Conhecidas (Pitfalls para Novas IAs)

1. **`World.addComponent` não encadeia:** Nunca escreva `world.addComponent(id, ...).addComponent(...)`; sempre invoque linha a linha.
2. **Hit-Flash sem caixa opaca:** Em `RenderSystem._buildHitFlashFrame()`, o tint branco de impacto é desenhado em um canvas offscreen `256x256` (`flashCanvas`) com `source-atop` antes de blitar no canvas principal, evitando tingir o fundo da arena.
3. **Ordem de atualização do `HudController` no `i18n:changed`:** `I18nManager.setLocale()` executa `translateDOM()` *antes* de emitir `i18n:changed`. Por isso, `HudController` re-aplica `furyLabelKey` ao ouvir `i18n:changed` e evita que `#hud-fury-label` seja sobrescrito pelo valor genérico `hud.fury`.
4. **Entidades de NPC são puras (sem `physics`/`health`/`combat`):** `NpcFactory` não anexa `physics`, `health` ou `combat` em `fernando` para que gravidade, `AnimationSystem` e hitboxes inimigas não interfiram na animação idle ou interação do mentor.
5. **Pausa de Wave entre chamados:** Após o último inimigo vivo da wave `>= 1` morrer, `WaveSpawnerSystem` trava em `awaitingMentor = true` até o `NpcSystem` emitir `mentor:dismissed`. Testes que simulam transição automática de waves precisam emitir `mentor:dismissed` ou seguir o fluxo completo de interação com o mentor.
6. **`.dockerignore` e `tar` com `data/`:** Sempre use `/data` com barra inicial no `.dockerignore` (e evite `--exclude=data` sem âncora ao empacotar) para não excluir `src/data/` durante o build Docker do Vite.
7. **Dados globais no `World`:** Armazene contexto da partida em `world.resources` (ex.: `world.resources.multiplayer`), nunca em uma propriedade inexistente `world.meta`.
