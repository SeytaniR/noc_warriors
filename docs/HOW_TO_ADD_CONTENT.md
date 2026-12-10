# Guia Prático de Extensão — NOC Warriors

Checklists exatos para qualquer IA ou desenvolvedor adicionar novos heróis, inimigos, chefes ou upgrades sem quebrar o ECS, os testes ou o visual HQ.

---

## 1. Como Adicionar um Novo Herói Jogável

Suponha que o novo herói tenha ID `<id>` (ex.: `marcos`). Siga **todos** os passos abaixo na ordem:

1. **Gerar e Processar Artes HQ (ver `docs/ASSETS_GUIDE.md`):**
   - Gere `<id>_portrait_raw.jpg` e inspecione visualmente.
   - Gere `<id>_sheet_raw.jpg` (grade `2x2` sobre `#FF00FF`, 4 poses voltadas para a direita, referenciando foto + retrato).
   - Adicione ambos em `scripts/process_sprites.py` e execute `python scripts/process_sprites.py` para gerar `assets/<id>_portrait.png` (`256x256`) e `assets/<id>_sheet.png` (`512x512`).
   - Inspecione os PNGs finais garantindo transparência limpa e zero cortes.

2. **Registrar Dados Base (`src/data/heroes.js`):**
   - Adicione `HEROES.<id>` seguindo exatamente o contrato dos heróis existentes:
     - `id`, `furyLabelKey: 'heroes.<id>.furyLabel'`, `sheetKey: '<id>_sheet'`, `portraitKey: '<id>_portrait'`
     - `maxHp`, `moveSpeed`, `jumpVelocity`, `baseDamage`, `collider`, `sprite`
     - `combo` (array de 3 steps), `skills` (`dash`, `skill1`, `skill2`, `skill3`, `ultimate`)
     - `skillKeys` e `touchKeys`.

3. **Implementar Skills em Módulo Isolado (`src/ecs/skills/<id>Skills.js`):**
   - Exporte `onComboAttack`, `castSkill1`, `castSkill2`, `castSkill3`, `activateUltimate`.
   - Use apenas componentes ECS + `world.eventBus.emit(...)` + `VfxFactory` (nunca manipule DOM nem adicione lógica nos componentes).

4. **Conectar nos Sistemas ECS:**
   - `src/ecs/systems/PlayerInputSystem.js`: importe `<id>Skills` e adicione `<id>: <id>Skills` em `HERO_SKILLS`.
   - Se o herói tiver projéteis ou estados exclusivos, adicione os tipos puros em `CombatComponent.js` / `ProjectileComponent.js` e trate em `ProjectileSystem.js` / `CombatSystem.js` / `RenderSystem.js`.
   - `src/audio/SfxSynth.js`: adicione e ligue SFX procedurais (Web Audio API) no `EventBus`.

5. **Registrar Manifesto, Seletor na Capa e i18n:**
   - `src/main.js`: adicione `<id>_sheet` e `<id>_portrait` em `ASSET_MANIFEST`.
   - `index.html`: adicione `<button class="hero-card" data-select-hero="<id>" type="button">` em `.hero-picker-row`.
   - `src/i18n/locales/pt-BR.json`, `en.json`, `es.json`: preencha **100% das chaves** (`heroes.<id>.{name,furyLabel,epithet,bio,skills.*,touch.*}` + `callouts.*`). Nunca quebre a paridade entre os 3 idiomas.

6. **Testar, Documentar e Publicar:**
   - Crie `tests/<id>.test.js` cobrindo passiva/skills/ultimate.
   - Atualize `docs/GDD.md`, `docs/ASSETS_GUIDE.md` e `README.md`.
   - Execute `npm test`, `npm run build` e validação visual headless antes de `git push origin main`.

---

## 2. Como Adicionar um Novo Inimigo ou Chefe

### A) Novo Inimigo Regular (`ENEMIES` em `src/data/enemies.js`)
1. **Arte HQ:** Gere `<enemy>_sheet_raw.jpg` (`2x2` sobre `#FF00FF`: `0` idle, `1` move, `2` attack, `3` hurt) e processe com `scripts/process_sprites.py` para `assets/<enemy>_sheet.png`.
2. **Dados (`src/data/enemies.js`):** Defina `role`, `spawnWeight`, `minStage`, `isBoss: false`, `maxHp`, `moveSpeed`, `damage`, `attackRange`, `telegraphDuration`, `attackDuration`, `recoverDuration`, `scoreValue`, `collider` e `sprite`. O gerador procedural `generateStagePlan` (`src/data/stages.js`) passa a sortear o inimigo automaticamente ao atingir `minStage`.
3. **IA, Manifesto & Locales:** Adicione qualquer comportamento especial em `src/ecs/systems/AiSystem.js`, registre `<enemy>_sheet` em `ASSET_MANIFEST` (`src/main.js`) e adicione `enemies.<key>` nos 3 JSONs de `src/i18n/locales/`.

### B) Como Adicionar um Novo Chefe na Pool (`BOSSES` em `src/data/enemies.js`)
A arquitetura já sorteia e invoca um chefe ao final da fase sempre que `BOSSES` tiver entradas elegíveis para `stageNumber`:
1. **Arte HQ (`512x512`):** Crie `assets/<boss>_sheet.png` (`2x2`: `0` idle, `1` move, `2` attack, `3` hurt) com proporções maiores (`drawWidth` / `drawHeight` tipicamente `190`–`240`) e registre em `ASSET_MANIFEST` (`src/main.js`).
2. **Contrato `BossDefinition` em `BOSSES` (`src/data/enemies.js`):**
   - Campos obrigatórios: `id`, `sheetKey`, `isBoss: true`, `minStage` (ex.: `2` ou `3`), `spawnWeight`, `maxHp`, `moveSpeed`, `damage`, `attackRange`, `telegraphDuration`, `attackDuration`, `recoverDuration`, `scoreValue`, `collider`, `sprite`.
   - Campos opcionais: `ranged`, `projectileSpeed`, `projectileLife`, `phases`, `calloutKey`, `titleKey`, `tauntKeys` (array de chaves i18n renderizadas automaticamente em **balões de diálogo HQ** periódicos acima do chefe em batalha).
3. **Ciclo Automático na Arena:**
   - `WaveSpawnerSystem._startNextWave` chama `generateStagePlan` -> `rollBossFromPool(wave)` e armazena `pendingBossId`.
   - Assim que todos os inimigos regulares da fase caírem, `WaveSpawnerSystem._spawnStageBoss` chama `spawnBoss(world, bossId, ...)` aplicando o multiplicador da fase (`computeStageDifficulty`), emitindo `stage:bossSpawn` e exibindo barra de HP dourada (`ai.isBoss === true`) no `RenderSystem`.
   - Mestre Fernando só aparece (`stagePhase = 'mentor'`) **após** a derrota do chefe.
4. **IA & Pontuação:** Use `CombatSystem` (combo + `scoreValue * diff.scoreMult` + `isBoss: true` no evento `combat:enemyDefeated`) e adicione comportamentos/fases especiais do chefe em `AiSystem.js` verificando `ai.isBoss` ou `ai.archetype === '<boss>'`.
5. **Localização & Testes:** Traduza `enemies.<boss>` (e eventual `calloutKey`) nos 3 idiomas e valide no `tests/stages.test.js` (já existe cobertura para fluxo completo de chefe injetado).

---

## 3. Como Adicionar Upgrades ou Frases do Mestre Fernando

- **Novas Frases:** Adicione `mentor.quotes.qN` com exata paridade em `pt-BR.json`, `en.json` e `es.json`, e inclua `'mentor.quotes.qN'` em `FERNANDO_QUOTE_KEYS` (`src/data/upgrades.js`).
- **Novos Upgrades:** Adicione a entrada em `KNOWLEDGE_UPGRADES` (`src/data/upgrades.js`), implemente o efeito em `NpcSystem._applyUpgradeToHero()` (`src/ecs/systems/NpcSystem.js`), traduza `title`/`desc` nos 3 idiomas e adicione caso de asserção em `tests/mentor.test.js`.

---

## 4. Checklist de Verificação Visual Headless (Obrigatório)

Nunca abra janelas visíveis do navegador. Sempre teste com `vite preview` + Chrome `--headless=new` via CDP verificando:
1. **Desktop (`1280x720`)** e **Mobile Portrait (`390x844`)**.
2. `consoleErrors.length === 0` e `pageErrors.length === 0`.
3. `brokenImages === 0` (todos os `<img>` com `complete === true && naturalWidth > 0`).
4. Nenhum texto cortado ou barra de rolagem horizontal indesejada no HUD e nos modais.
5. Encerre qualquer processo temporário de `vite preview` antes de finalizar.
