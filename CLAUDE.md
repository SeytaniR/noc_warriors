# CLAUDE.md — Guia Rápido de Cooperação para Agentes de IA

Se você recebeu apenas o link deste repositório, leia **`AGENTS.md`** na íntegra antes de escrever código. Ele é a fonte única de verdade.

## Resumo Crítico para Não Quebrar Trabalho Existente
1. **Sincronize e leia primeiro:** `git pull --rebase origin main` + leia `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/ASSETS_GUIDE.md` e `docs/HOW_TO_ADD_CONTENT.md`.
2. **Arquitetura ECS pura (`src/ecs/`):** Componentes são objetos JSON sem métodos (`src/ecs/components/`), lógica vive apenas em `src/ecs/systems/` e `src/ecs/skills/`, UI não acessa componentes ECS diretamente e sistemas não tocam no DOM (use `src/core/EventBus.js`).
3. **Sem regressões:** Preserve os 5 heróis (`cledenir`, `thiago`, `filipe`, `bruno`, `paulo`), o NPC mentor (`fernando`), os rótulos próprios da barra de especial (`furyLabelKey`), o nome curto `FILIPE` (tema estrito Batman + Vibe Code/IA, sem referências a CJ) e todos os 16 PNGs em `assets/`.
4. **Assets na raiz `assets/`:** Nunca mova PNGs para `public/assets/`. `vite.config.js` copia `assets/` -> `dist/assets/`. Sprite sheets devem seguir o padrão 2D HQ (`Shank`/`Guacamelee`), grade `2x2` `512x512` RGBA gerados sobre `#FF00FF` e normalizados por `scripts/process_sprites.py`. Nunca crie fallback SVG se faltar cota de geração (`429`/`503`).
5. **i18n 100% pareado:** Zero texto visível hardcoded; todas as chaves precisam estar idênticas em `src/i18n/locales/{pt-BR,en,es}.json`.
6. **Headless & Push Contínuo:** Validações de browser devem ser 100% headless (`--headless=new`). Antes de qualquer `git push origin main`, `npm test` e `npm run build` devem passar com 0 falhas.
