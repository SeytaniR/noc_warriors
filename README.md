# NOC Warriors

**NOC Warriors** é um jogo de ação e plataforma 2D *hack-and-slash* em estilo **HQ / Quadrinhos estilizado**, criado como paródia bem-humorada do setor de **NOC (Network Operations Center) da RL NET**.

Estrelando **Cledenir — O Fantasma do PABX**, empunhando dois **badiscos de telefonia** presos aos antebraços por cabos espiralados no melhor estilo *God of War*, enfrentando surtos de **Botnet DDoS** e **Loops de Switch** dentro da sala de servidores.

---

## Principais Recursos
- **Estilo 2D HQ Estilizado:** Sprites customizados com traço de nanquim, cel shading, onomatopeias de quadrinhos nos impactos e cabos telefônicos dinâmicos.
- **Combate Telefônico Hack & Slash:**
  - Combo de 3 golpes com os badiscos (`J` / `Z`)
  - **Garra Jacaré** (`K` / `X`): arremessa o cabo e puxa o inimigo para perto
  - **Choque 90V AC** (`L` / `C`): descarga elétrica em área com empurrão
  - **Música de Espera** (`U` / `V`): aura sonora que desacelera/atordoa inimigos e transforma a trilha em música de elevador
  - **Fúria do SIP Trunk** (`I` / `Shift`): modo supremo ao atingir 100% de fúria
- **Arquitetura ECS Pura em ES6:** Modular, sem God Objects, orientada a eventos (`EventBus`).
- **Áudio 100% Procedural:** Todos os efeitos sonoros e trilha interativa gerados em tempo real via Web Audio API.
- **i18n Nativo:** Português (`pt-BR`), Inglês (`en`) e Espanhol (`es`).
- **Responsivo de Verdade:** Layouts dedicados para Desktop, Mobile Horizontal e Mobile Vertical (pronto para virar APK via Capacitor).

---

## Jogar Online (GitHub Pages)
- URL pública: `https://seytanir.github.io/noc_warriors/`
- Todo `git push` na branch `main` executa testes, gera o build de produção e publica automaticamente via `.github/workflows/deploy-pages.yml`.

---

## Como Rodar Localmente

```bash
npm install
npm run dev
```

### Testes & Build de Produção

```bash
npm test
npm run build
```

---

## Controles (Desktop)
- **Mover:** `A` / `D` ou `←` / `→`
- **Pular / Pulo Duplo:** `W`, `↑` ou `Espaço` (`S`/`↓` + `Espaço` desce de plataformas)
- **Combo de Badisco:** `J` ou `Z`
- **Esquiva com Cabo (Dash):** `Q` ou `E`
- **Garra Jacaré (Grapple):** `K` ou `X`
- **Choque 90V AC:** `L` ou `C`
- **Música de Espera:** `U` ou `V`
- **Fúria do SIP Trunk:** `I` ou `Shift`
- **Pausar:** `Esc` ou `P`

---

## Documentação do Projeto
- [Regras de Agentes e Arquitetura (AGENTS.md)](./AGENTS.md)
- [Game Design Document (docs/GDD.md)](./docs/GDD.md)
- [Arquitetura ECS & Loops (docs/ARCHITECTURE.md)](./docs/ARCHITECTURE.md)
- [Guia de Assets HQ & Sprite Sheets (docs/ASSETS_GUIDE.md)](./docs/ASSETS_GUIDE.md)
- [Guia de Empacotamento Android APK/AAB (docs/ANDROID_BUILD.md)](./docs/ANDROID_BUILD.md)
