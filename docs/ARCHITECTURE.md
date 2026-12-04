# Arquitetura Técnica — NOC Warriors

## 1. Visão Geral (ECS Puro em ES6)
O motor foi projetado sem dependências de engine externa, utilizando **Entity-Component-System (ECS)** puro sobre Canvas 2D + camada de UI HTML/CSS reativa a eventos.

```
[InputManager] ──┐
                 ▼
[GameLoop (1/60s + Hitstop)] ──► [World.update(dt)]
                                      ├── PlayerInputSystem
                                      ├── AiSystem
                                      ├── WaveSpawnerSystem
                                      ├── PhysicsSystem
                                      ├── CollisionSystem
                                      ├── CombatSystem
                                      ├── AnimationSystem
                                      ├── ParticleSystem
                                      └── CameraSystem
                                           │
[World.render(ctx)] ◄──────────────────────┘
       └── RenderSystem (BG Parallax + Racks + Cabos Bezier + Sprites + VFX + Popups)

[EventBus] ◄──► [SfxSynth / MusicSynth] + [HudController / ModalController]
```

## 2. Convenções de Módulos
- `src/core/`: Ciclo de vida (`GameLoop`), barramento (`EventBus`), entrada unificada (`InputManager`), carregamento de assets (`AssetLoader`) e responsividade (`ViewportManager`).
- `src/ecs/World.js`: Registro de entidades, queries por assinatura de componentes e execução ordenada dos sistemas.
- `src/ecs/components/`: Fábricas de dados puros (`Transform`, `Physics`, `Collider`, `Health`, `Combat`, `Sprite`, `PlayerControl`, `Ai`, `CableChain`, `Particle`, `Platform`).
- `src/ecs/systems/`: Cada sistema implementa `update(world, dt)` ou `render(world, ctx)` com foco único.
- `src/data/`: Balanceamento puro (status de heróis, inimigos e layout de arenas).
- `src/factories/`: Montagem de entidades compostas (`HeroFactory`, `EnemyFactory`, `VfxFactory`).
- `src/audio/`: Síntese Web Audio (`AudioEngine`, `SfxSynth`, `MusicSynth`).
- `src/i18n/`: Gerenciador de tradução + dicionários JSON (`pt-BR`, `en`, `es`).
- `src/ui/`: Controladores de HUD, modais e controles virtuais touch.

## 3. Game Loop, Hitstop e Responsividade
- **Fixed Timestep (`1/60`s):** Garante física determinística em telas de 60Hz, 120Hz ou 144Hz, com clamp de delta máximo (`0.05s`) para evitar saltos após troca de aba.
- **Hitstop:** Ao conectar ataques pesados (3º golpe do combo, Choque 90V, esmagamento), a simulação congela por ~45-70ms enquanto a câmera treme, amplificando a sensação tátil de impacto HQ.
- **ViewportManager:** Classifica automaticamente entre `desktop`, `mobile-landscape` e `mobile-portrait`, ajustando `data-layout-mode` no `<html>` e recalculando o zoom da `CameraSystem` para manter Cledenir e inimigos sempre nítidos.
