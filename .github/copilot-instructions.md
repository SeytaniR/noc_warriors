# Instruções do Repositório — NOC Warriors

Antes de propor ou aplicar alterações neste repositório:
1. Leia `AGENTS.md` (governança completa, arquitetura ECS pura, regras de arte, i18n e invariantes anti-regressão).
2. Leia `docs/ARCHITECTURE.md` (ordem dos 13 sistemas ECS, contratos do `EventBus` e armadilhas conhecidas).
3. Para novos personagens/conteúdos, siga exatamente `docs/ASSETS_GUIDE.md` e `docs/HOW_TO_ADD_CONTENT.md`.
4. Nunca mova os PNGs da raiz `assets/`, nunca faça hardcode de texto fora de `src/i18n/locales/{pt-BR,en,es}.json`, nunca use SVG/formas simples como sprite de personagem, e garanta `npm test` + `npm run build` verdes antes de fazer push em `main`.
