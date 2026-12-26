# AGENTS.md — Governança Técnica e Regras de Desenvolvimento para NOC Warriors

Este documento define as regras obrigatórias para qualquer agente de IA ou desenvolvedor trabalhando no repositório **NOC Warriors** (`seytanir/noc_warriors`).

---

## 1. Arquitetura ECS Pura & Zero God Objects
- **ECS Estrito (`src/ecs/`):**
  - **Entities** são apenas IDs numéricos gerenciados por `World`.
  - **Components (`src/ecs/components/`)** são fábricas de dados puros (objetos JSON simples, **zero métodos**, **zero lógica**).
  - **Systems (`src/ecs/systems/`)** contêm toda a lógica de simulação e operam exclusivamente sobre queries do `World`.
- **Proibição de God Objects:**
  - Nenhum arquivo pode acumular múltiplas responsabilidades.
  - Alvo máximo por módulo: ~50 a 250 linhas bem coesas. Se um sistema ou controlador crescer demais, extraia helpers ou sub-sistemas dedicados.
- **Comunicação Desacoplada:**
  - Sistemas e UI conversam via `EventBus` (`src/core/EventBus.js`) — sistemas do jogo nunca manipulam o DOM diretamente, e controladores de UI nunca alteram componentes ECS diretamente.

## 2. ES6 Modules Limpos
- Projeto configurado com `"type": "module"` e Vite (`base: './'`).
- Proibido uso de variáveis globais implícitas, `CommonJS` (`require`) ou dependências pesadas desnecessárias.

## 3. Documentação e Comentários Obrigatórios
- **Todo arquivo JS** deve iniciar com um cabeçalho `@file` e `@description`.
- **Toda classe, função exportada, fábrica de componente e fórmula não trivial** deve possuir JSDoc (`/** ... */`) e comentários curtos explicando o *porquê* de decisões técnicas (física, hitstop, curvas Bezier, síntese de áudio).
- Atualize os documentos em `docs/` (`GDD.md`, `ARCHITECTURE.md`, `ASSETS_GUIDE.md`, `ANDROID_BUILD.md`) sempre que adicionar heróis, inimigos, sistemas ou fluxos de build.

## 4. Internacionalização (i18n) Obrigatória
- **Zero texto visível hardcoded** em `index.html`, estilos ou arquivos JS.
- Toda string exibida na interface, HUD, modais ou popups de combate deve existir em:
  - `src/i18n/locales/pt-BR.json`
  - `src/i18n/locales/en.json`
  - `src/i18n/locales/es.json`
- Todos os arquivos de idioma devem manter exatamente as mesmas chaves (validado por `tests/i18n.test.js`).

## 5. Layout Fluido, Responsivo e Multi-Orientação
- O jogo deve funcionar perfeitamente em:
  - **Desktop** (`data-layout-mode="desktop"`)
  - **Mobile Horizontal** (`data-layout-mode="mobile-landscape"`)
  - **Mobile Vertical** (`data-layout-mode="mobile-portrait"`, com divisão ergonômica palco no topo + deck de controles na base)
- Utilize unidades fluidas (`clamp()`, `dvw`, `dvh`, `env(safe-area-inset-*)`) e ajuste dinâmico de câmera/zoom no `ViewportManager` + `CameraSystem` sem distorcer o aspect ratio.

## 6. Áudio Híbrido (Web Audio API + Vozes & Trilhas MP3)
- Efeitos sonoros de combate (`src/audio/SfxSynth.js`) e os acordes cômicos de "Música de Espera" (`Hold Music`) são sintetizados em tempo real via Web Audio API.
- As falas em inglês dos personagens (`assets/voices/*.mp3`, geradas via `scripts/generate_voices.py` e tocadas por `src/audio/VoiceManager.js`) e as trilhas sonoras de Menu e Batalha (`assets/music/{menu_theme,battle_theme}.mp3` gerenciadas por `src/audio/MusicSynth.js`) respeitam a política de autoplay (desbloqueando na primeira interação via `AudioEngine`) e os sliders de volume do painel.

## 7. Pipeline de Assets 2D HQ Estilizado
- Estilo visual oficial: **HQ / Quadrinhos 2D estilizado** (traço preto marcado, cel shading, alto contraste).
- Sprite sheets padronizados em grade uniforme `2x2` (`512x512`px, células `256x256`px, personagem voltado para a direita, âncora `bottom-center`), processados pelo script `scripts/process_sprites.py` para transparência RGBA limpa em `assets/`.
- Consulte `docs/ASSETS_GUIDE.md` antes de adicionar novos sprites.
- **Política de Cota / Capacidade de Geração de Imagens:** Se o gerador de imagens retornar limite de cota (`HTTP 429 / RESOURCE_EXHAUSTED`) ou indisponibilidade de capacidade no servidor (`HTTP 503 / UNAVAILABLE`), **nunca** substitua sprites HQ oficiais por placeholders improvisados em SVG ou formas geométricas simples. Avise o usuário imediatamente e deixe o asset registrado como **tarefa pendente** em `docs/ASSETS_GUIDE.md` até o retorno da cota/capacidade.

## 8. Verificação & Sincronização Contínua com GitHub (OBRIGATÓRIO)
- O repositório oficial pertence à conta **`seytanir`** em `https://github.com/seytanir/noc_warriors.git`.
- **Ao final de toda tarefa concluída:**
  1. Execute `npm test` (100% dos testes passando) e `npm run build` (zero erros).
  2. Verifique o comportamento visual em modo headless/background (proibido abrir janelas visíveis de navegador na tela do usuário).
  3. Faça commit seguindo **Conventional Commits** (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`).
  4. Execute `git push origin main` para manter o repositório no GitHub da conta `seytanir` **sempre atualizado**.
  5. Todo push para `main` dispara automaticamente o deploy para o **GitHub Pages** via `.github/workflows/deploy-pages.yml`; por isso, **nunca** dê push sem garantir `npm test` e `npm run build` verdes.

---

## 9. Protocolo de Cooperação Multi-IA & Anti-Regressão

Este repositório é mantido em colaboração entre o proprietário e múltiplas IAs. Qualquer agente que assuma uma tarefa a partir da URL do GitHub **DEVE** seguir este protocolo:

### 9.1 Ordem Obrigatória de Leitura Antes de Alterar Código
1. `AGENTS.md` *(este arquivo — regras e invariantes)*
2. `docs/ARCHITECTURE.md` *(mapa do ECS, contrato de eventos no `EventBus` e armadilhas conhecidas)*
3. `docs/ASSETS_GUIDE.md` *(Bíblia de Arte 2D HQ, prompts padrão e pipeline `process_sprites.py`)*
4. `docs/HOW_TO_ADD_CONTENT.md` *(checklists passo a passo para heróis, inimigos e upgrades)*
5. `docs/GDD.md` *(design do jogo e elenco atual)*
6. Execute `git pull --rebase origin main` e `git log -n 10 --oneline` para alinhar com os commits mais recentes.

### 9.2 Invariantes Protegidos (Proibido Desfazer, Sobrescrever ou Quebrar)
1. **Elenco & Assets Existentes:** Nunca remova, renomeie ou sobrescreva os 5 heróis jogáveis (`cledenir`, `thiago`, `filipe`, `bruno`, `paulo`), os 2 estagiários-pet (`gilbert`, `joao`), os NPCs de intervalo/resgate (`fernando`, `giuliano`, `cabelo`), os inimigos oficiais (`field_tech`, `sales_rep`, `hr_analyst`, `gi_drone`), os chefes oficiais (`field_supervisor`, `sales_supervisor`, `hr_manager`, `gi_boss` / Etapa 2 `gi_boss_tatiane_sheet`), o mob de evento (`lp_goblin`) ou os PNGs finais em `assets/`.
2. **Filipe (Nome & Tema Estrito):** O herói `filipe` é estritamente uma paródia **Batman + Vibe Code / Automação IA** (sem menções ou referências a CJ/GTA), com nome exibido curto **`FILIPE`** (sem sobrenome).
3. **Rótulo Próprio na Barra de Especial:** Cada herói tem seu próprio nome de recurso especial via `furyLabelKey` em `src/data/heroes.js` (`FÚRIA SIP`, `ENERGIA SLA`, `TOKENS IA`, `FÚRIA T8.4`, `CHAKRA OLT`). Nunca reverta `#hud-fury-label` para um texto único fixo.
4. **Raiz `assets/` Obrigatória:** Todas as imagens finais ficam na raiz `assets/` (nunca mova para `public/assets/`). O GitHub Pages pode servir a raiz da `main`, e `vite.config.js` copia `assets/` -> `dist/assets/` via plugin `copyStaticGameAssets()`.
5. **Estilo Visual & Proibição de Placeholder SVG:** Nunca altere o estilo visual (*Shank* / *Guacamelee* 2D HQ estilizado) para pixel art, 3D ou vetores/SVG improvisados quando houver erro `429`/`503` na geração de imagem.
6. **`World.addComponent` não encadeia:** `World.addComponent(id, name, data)` retorna o ID numérico `id`, nunca `this` ou a entidade. Sempre chame como statements separados.
7. **Navegador Estritamente Headless:** Toda inspeção ou teste automatizado em navegador deve rodar em modo oculto (`--headless=new`); é proibido abrir janelas visíveis na tela do usuário.
8. **Portão de Qualidade:** Nunca faça `push` para `main` se `npm test` (atualmente 90 testes em `tests/*.test.js`) ou `npm run build` falhar.
9. **Servidor Online & Isolamento na VPS Oracle (`server/` + `deploy/`):**
   - Backend em Node 24 (`server/auth.js`, `server/db.js` com `node:sqlite`, `server/RoomManager.js`, `server/index.js`) e cliente `src/net/OnlineClient.js`.
   - Empacotado com `Dockerfile`, `docker-compose.yml`, `.dockerignore` (mantenha barras iniciais como `/data` para **não** excluir `src/data/`) e `deploy/noc-warriors.caddy`.
   - Na VPS compartilhada Oracle (`149.130.184.176`), o projeto deve ficar **100% isolado** em `/srv/apps/noc-warriors/` (container `noc-warriors-app`, limites `384m` / `0.5 CPU`, rede interna `noc_warriors_net` + `proxy_net`, sem `ports:` expostas no host) e apenas `/srv/infra/caddy/sites/noc-warriors.caddy`. Nunca altere `/srv/apps/mmorpg/`, `/srv/apps/rotas/`, `/srv/infra/caddy/Caddyfile` ou `00-default.caddy`, nem comite `.env` ou bancos `.db` no Git.
