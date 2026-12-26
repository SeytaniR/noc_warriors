# NOC Warriors

**NOC Warriors** é um jogo de ação e plataforma 2D *hack-and-slash* em estilo **HQ / Quadrinhos estilizado**, criado como paródia bem-humorada do setor de **NOC (Network Operations Center) da RL NET**.

Estrelando **Cledenir — O Fantasma do PABX** (paródia de *God of War* com dois badiscos de telefonia), **Thiago — O Herói do Link (Up)** (supervisor do NOC parodiando *Zelda* com Master-Fiber Sword, Escudo SLA e Ocarina do Plantão), **Filipe — O Cavaleiro do Prompt** (paródia do *Batman* com Vibe Code, Bot-arangues e Subagentes autônomos de IA), **Bruno — O Ceifador Tier 8.4** (paródia de *Albion Online* com Cajado Amaldiçoado, Full-Loot e Atropelo do Boi T8) e **Paulo — O Jounin da OLT** (paródia do *Asuma* especialista em OLT/GPON com Crimpagem Hien, Fumaça na OLT e Guardião do GPON), enfrentando **Técnicos de Campo** (com EPIs e escadas laranja) e **Vendedores de Internet** (ranged de curto alcance atirando folhas de O.S) dentro da sala de servidores.

> **Para IAs e Colaboradores (Onboarding Rápido):**
> Antes de alterar qualquer código a partir deste repositório, leia na ordem:
> 1. [`AGENTS.md`](./AGENTS.md) *(governança obrigatória, ECS puro e invariantes anti-regressão)* e [`CLAUDE.md`](./CLAUDE.md)
> 2. [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) *(ordem dos 13 sistemas ECS e contratos do `EventBus`)*
> 3. [`docs/ASSETS_GUIDE.md`](./docs/ASSETS_GUIDE.md) *(Bíblia de Arte 2D HQ e pipeline `process_sprites.py`)*
> 4. [`docs/HOW_TO_ADD_CONTENT.md`](./docs/HOW_TO_ADD_CONTENT.md) *(checklists para novos heróis, inimigos e upgrades)*
> 5. [`docs/GDD.md`](./docs/GDD.md) *(Game Design e habilidades do elenco)*

---

## Principais Recursos
- **Estilo 2D HQ Estilizado:** Sprites customizados com traço de nanquim, cel shading, onomatopeias de quadrinhos nos impactos e cabos telefônicos dinâmicos.
- **5 Heróis Jogáveis (Tela de Seleção na Capa):**
  - **Cledenir:** Combo de Badiscos (`J`/`Z`), **Garra Jacaré** (`K`/`X`), **Choque 90V AC** (`L`/`C`), **Música de Espera** (`U`/`V`) e **Fúria do SIP Trunk** (`I`/`Shift`).
  - **Thiago:** Combo Master-Fiber + Escalonamento 360° + Feixe Óptico com HP >= 80% (`J`/`Z`), **Bumerangue de Crachá** (`K`/`X`), **Bomba de Ping** (`L`/`C`), **Escudo SLA Parry** (`U`/`V`) e **Ocarina do Plantão** (`I`/`Shift`).
  - **Filipe:** Combo Vibe Strike (`J`/`Z`), **Bot-arangue 3-vias** (`K`/`X`), **Subagente IA** (`L`/`C`), **Bomba de Fumaça / `git revert`** (`U`/`V`) e **Bat-Sinal `/swarm`** (`I`/`Shift`).
  - **Bruno:** Mago à distância (Orbes e Dardos Amaldiçoados `cursed_bolt`/`cursed_orb` + DoT + Passiva Full-Loot em `J`/`Z`), **Piada Ácida / Caveira 404** (`K`/`X`), **Build Versátil T8.4** (`L`/`C`), **Gank na Zona Preta** com 3 estilhaços arcanos (`U`/`V`) e **Atropelo do Boi T8** (`I`/`Shift`, com sprite sheet animado `2x2` `assets/bruno_ox_sheet.png`).
  - **Paulo:** Crimpagem Hien + Atenuação -30 dBm (`J`/`Z`), **Fūton: Corte GPON** (`K`/`X`), **Katon: Fumaça na OLT** (`L`/`C`), **Pausa pro Cigarro** (`U`/`V`) e **Guardião da OLT (Mil Braços do GPON)** (`I`/`Shift`).
- **Estagiários-Pet Selecionáveis (Herói + Pet na Capa):**
  - **Gilbert (Steve do Minecraft):** Dá picaretadas lentas de suporte nos inimigos, sai correndo do mapa e volta com um energético que concede **+35% de Dano por 8s**.
  - **João (Mini Space Marine de Warhammer 40K):** Ajuda batendo devagar com sua mini chainsword, sai correndo do mapa e volta com um energético que **recupera +32 de Sinal (HP)** (substituindo a antiga cura automática de fim de wave).
- **4 Mapas Expandidos com Fundo Dinâmico Animado (Sorteio por Partida):** Ao iniciar uma nova run, o jogo sorteia aleatoriamente entre **Data Center NOC** (`2560px`, Grafana ao vivo e pacotes em esteira), **Terraço Torre RF** (`2600px`, torres pulsantes, skyline e chuva noturna), **Avenida das CTOs** (`2640px`, postes com cabos balançando e trânsito vivo) e **Túnel OLT GPON** (`2520px`, troncos ópticos pulsantes e turbinas), todos com parallax multi-camada e 5 plataformas elevadas.
- **Controles Personalizáveis (Desktop & Mobile):** Em **Configurações**, o jogador pode remapear todas as teclas do Desktop (`#modal-keybinds`, com troca automática em conflito e persistência em `localStorage`) ou abrir o **Editor Touch ao Vivo** para arrastar e redimensionar cada botão individualmente em Mobile Vertical, Mobile Horizontal e Desktop.
- **Mestre Fernando (NPC Mentor), Mercador Giuliano (Lock Down), Eventos Aleatórios (LP & Megachips) & Fases Procedurais + Pool de Chefes:** Cada fase sorteia inimigos da pool `ENEMIES` (**Técnico de Campo**, **Vendedor de Internet**, **Colaborador do RH** e **Drones Auditores G.I** voadores evasivos) com dificuldade progressiva e um chefe da pool `BOSSES` (**Valdir Nascimento — Supervisor Técnico**, **Gestor B2B — Supervisor de Vendas**, **João Lopes — Gestor de RH** e **Unidade G.I-9000 → Tatiane (Gestora do G.I)** — chefe em 2 etapas que explode a cabeça do robô ao cair e revela Tatiane furiosa no cockpit com kit melhorado!) — todos com **Super Armor total** (sem animação de dano/stunlock), **ataques à distância**, múltiplos padrões e balões de diálogo em batalha ao final da fase. Durante fases `>= 2`, podem ocorrer aleatoriamente dois eventos mutuamente exclusivos: o **Duende Azul da LP Internet** (perseguição de **30s** para recuperar o BGP da RL NET) e o **Cliente Megachips** (pacotes ICMP `PING` oscilantes caem do céu com chamado ameaçando cancelamento — colete-os antes que toquem o chão, pois passar de **25% de perda** resulta em derrota imediata). Ao fechar a fase, **Mestre Fernando** surge oferecendo 1 entre 3 **Upgrades de Conhecimento** — ou o misterioso **Mercador Giuliano** (paródia RE4) aparece aleatoriamente oferecendo acordos de **Lock Down** — enquanto pontuação SLA e combos alimentam o Ranking Global.
- **Arquitetura ECS Pura em ES6:** Modular, sem God Objects, orientada a eventos (`EventBus`).
- **Áudio & Vozes:** Efeitos sonoros 100% procedurais via Web Audio API (`SfxSynth`), **32 falas em inglês** para heróis, pets, Mestre Fernando e **Cabelo (King Dog)** (`VoiceManager` / `assets/voices/*.mp3`) e **trilhas sonoras dedicadas** para Menu e Batalha (`assets/music/*.mp3` via `MusicSynth`).
- **Segunda Chance — Bar do Cabelo (King Dog / Mundo Invertido):** Na primeira morte em combate de cada campanha Solo, um portal estilo *Stranger Things* rasga a arena levando o herói ao **Bar do Cabelo (King Dog)** (`cabelo_portrait.png`, `kingdog_upside_down.png`, `salgado_8reais.png`). Ele oferece **3 salgados idênticos por R$ 8,00** com desfechos embaralhados: **100% de HP**, **50% de HP + Dor de Barriga (mais lento por 22s)** ou **Intoxicação Alimentar (Game Over imediato)**.
- **Modo Online (Contas, Ranking, Coop & PvP):** Autenticação rápida por **Nick + Senha**, **Ranking Global** persistente em SQLite (`node:sqlite`), salas **Coop (2–4 jogadores)** por código de 4 letras e duelos **PvP 1v1 (Melhor de 3)** via WebSocket (`/ws`).
- **i18n Nativo:** Português (`pt-BR`), Inglês (`en`) e Espanhol (`es`).
- **Responsivo de Verdade:** Layouts dedicados para Desktop, Mobile Horizontal e Mobile Vertical (pronto para virar APK via Capacitor).

---

## Jogar Online (Servidor VPS Oracle & GitHub Pages)
- **Servidor Completo (Contas + Ranking + Coop + PvP):** `https://noc-warriors.149.130.184.176.sslip.io/`
- **GitHub Pages (Frontend conectado à API/WS da VPS):** `https://seytanir.github.io/noc_warriors/`
- Todo `git push` na branch `main` executa testes, gera o build de produção e publica o frontend via `.github/workflows/deploy-pages.yml`.

---

## Como Rodar Localmente

```bash
npm install
npm run dev
```

### Servidor Completo Local (Frontend + API + WebSocket)

```bash
npm run build
npm start
```

### Deploy Isolado na VPS Oracle (Docker + Caddy)
- Arquivos de infraestrutura: `Dockerfile`, `docker-compose.yml` e `deploy/noc-warriors.caddy`.
- Roda isolado em `/srv/apps/noc-warriors/` (container `noc-warriors-app`, volume `noc_warriors_data`, rede interna `noc_warriors_net` + `proxy_net`, limite `384m` / `0.5 CPU`, sem conflito com outros serviços da VPS).

### Testes & Build de Produção

```bash
npm test
npm run build
```

---

## Controles (Desktop & Mobile)
- **Mover:** `A` / `D` ou `←` / `→` *(Mobile: Slide-Pad contínuo na esquerda)*
- **Pular / Pulo Duplo:** `W`, `↑` ou `Espaço` *(Mobile: botão `PULO ▲` na direita)*
- **Descer de Plataformas:** 1 toque em `S` / `↓` ou botão `▼ DESCER`
- **Combo (segurar ou clicar):** Clique Esquerdo no palco, `J` ou `Z` *(Mobile: botão amarelo `ATQ`)*
- **Dash / Esquiva:** Clique Direito no palco, `Q` ou `E` *(ou botão clicável no HUD)*
- **Skills 1 / 2 / 3:** `1` / `2` / `3` *(ou `K` / `L` / `U` e `X` / `C` / `V`, ou clicando nos chips do HUD)*
- **Ultimate (Fúria / Ocarina / Swarm / Boi T8 / Guardião):** `R`, `4`, `I` ou `Shift`
- **Interagir (Mestre Fernando):** `F` ou `Enter`
- **Pausar:** `Esc` ou `P`

---

## Documentação do Projeto
- [Regras de Agentes e Governança Multi-IA (AGENTS.md)](./AGENTS.md)
- [Ponto de Entrada para IAs (CLAUDE.md)](./CLAUDE.md)
- [Game Design Document (docs/GDD.md)](./docs/GDD.md)
- [Arquitetura ECS, EventBus & Armadilhas (docs/ARCHITECTURE.md)](./docs/ARCHITECTURE.md)
- [Bíblia de Arte HQ & Sprite Sheets (docs/ASSETS_GUIDE.md)](./docs/ASSETS_GUIDE.md)
- [Checklists de Extensão: Heróis, Inimigos & Upgrades (docs/HOW_TO_ADD_CONTENT.md)](./docs/HOW_TO_ADD_CONTENT.md)
- [Guia de Empacotamento Android APK/AAB (docs/ANDROID_BUILD.md)](./docs/ANDROID_BUILD.md)
