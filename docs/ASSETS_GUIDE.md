# Bíblia de Arte HQ & Pipeline de Sprites — NOC Warriors

> Este guia define o padrão visual oficial do projeto para que qualquer IA ou artista gere novos retratos e sprite sheets **100% compatíveis** com o elenco atual.

---

## 1. Identidade Visual Oficial
- **Estilo:** **HQ / Quadrinhos 2D estilizado** (*Shank*, *Guacamelee*).
- **Traço & Iluminação:**
  - Contornos pretos espessos e marcantes (`bold black ink outlines`).
  - *Cel shading* limpo com 2 a 3 níveis de sombra e brilho de recorte dramático.
  - **Paleta RL NET NOC:** fundo azul-marinho profundo (`#0b0e18`), energia/fibra ciano (`#00e5ff`), destaque HQ amarelo (`#ffd400`), alerta crítico vermelho (`#e61e2a`), cordão/crachá azul-ciano RL NET nos personagens reais.
- **Fidelidade às Fotos Reais:** Quando um personagem representar um membro real da equipe RL NET, o rosto (formato, corte de cabelo, óculos, barba/cavanhaque, expressão) **DEVE** preservar fielmente a foto de referência enviada pelo usuário.
- **Proibições Estritas:**
  - **PROIBIDO** texto, letras, nomes, balões de fala ou marcas d'água dentro das imagens geradas (retratos e sprite sheets).
  - **PROIBIDO** pixel art, render 3D ou estética realista/fotográfica pura.
  - **PROIBIDO** criar placeholders em SVG/canvas geométrico se a geração de imagens retornar erro `429`/`503` (registre na seção 6 abaixo e avise o usuário).

---

## 2. Padrão Técnico de Saída (`assets/`)
Todos os arquivos finais residem **exclusivamente na raiz `assets/`** (`./assets/*.png`):
- **Retratos (`<id>_portrait.png`):** `256x256` RGBA PNG, quadro 1:1 de busto com fundo halftone temático.
- **Sprite Sheets (`<id>_sheet.png`):** `512x512` pixels RGBA PNG transparente.
  - **Grade:** `2x2` células uniformes de **`256x256` pixels**.
  - **Direção padrão:** Todos os 4 quadros voltados para a **DIREITA** (`RenderSystem` espelha horizontalmente quando `facing === -1`).
  - **Âncora:**
    - Personagens (heróis, inimigos, NPCs): `bottom-center` (pés alinhados na base da célula `256x256` com `10px` de margem inferior).
    - VFX: `center` (centralizado na célula `256x256`).

### Mapeamento dos 4 Quadros (`2x2`)
| Posição na Grade | Índice | Heróis Jogáveis | Inimigos (`AiSystem`) | NPC Mentor (`NpcSystem`) | Pets Estagiários (`PetSystem`) |
| --- | --- | --- | --- | --- | --- |
| Superior Esquerdo | `0` | `idle` (guarda) | `idle` | `idle` calmo | `idle` / alerta |
| Superior Direito | `1` | `run` (corrida para direita) | `move` (avanço) | `idle` levitação/variação | `run` saindo (sem energético) |
| Inferior Esquerdo | `2` | `attack` (golpe principal) | `attack` (golpe) | `talking` (gesto sábio) | `return` correndo com energético |
| Inferior Direito | `3` | `jump / dash` (pulo aéreo) | `hurt / stunned` | `vanishing` (sumiço mágico) | `deliver` salto entregando energético |

---

## 3. Templates Exatos de Prompt (Para Manter Consistência Entre IAs)

### Template 1 — Retrato HQ (`<id>_portrait_raw`, 1:1)
```text
Generate a 1:1 square 2D stylized comic-book / HQ bust portrait named `<id>_portrait_raw` based faithfully on the real person in this reference photo: <PATH_DA_FOTO_REAL>.

Art style & strict requirements:
- Match the stylized 2D HQ comic-book game art style (Shank / Guacamelee bold black ink outlines, crisp cel-shading, dynamic <TEMA_CORES> halftone comic background).
- Faithfully preserve the person's exact facial likeness: <CABELO, OCULOS, BARBA, EXPRESSAO>.
- Parody costume (<INSPIRACAO_PARODIA> fused with RL NET NOC): <TRAJE, CORDAO CIANO NO PESCOCO, ARMA/PROPS>.
- Framing: chest-up bust portrait centered inside the 1:1 square frame.
- NO text, NO letters, NO speech bubbles, NO watermarks.
```

### Template 2 — Sprite Sheet `2x2` (`<id>_sheet_raw`, 1:1 sobre `#FF00FF`)
Sempre passe **AMBAS** as referências (foto real + retrato HQ recém-aprovado):
```text
Generate a 1:1 square 2D comic-book sprite sheet named `<id>_sheet_raw` featuring the exact same character shown in BOTH reference images:
1) Real photo: <PATH_DA_FOTO_REAL>
2) Official HQ portrait: <PATH_DO_RETRATO_HQ>

Strict layout & chroma-key requirements:
- Pure solid flat #FF00FF bright magenta background across the ENTIRE 1:1 canvas (NO gradients, NO purple/pink/blue glow halos touching the magenta background, NO floor shadows, NO grid divider lines, NO text, NO numbers).
- Styled in bold black ink outlines & crisp cel-shading (Shank / Guacamelee 2D comic-book game art).
- Clean 2x2 layout of 4 FULL-BODY character sprites facing RIGHT, well-centered inside each quadrant with generous empty magenta margin around every sprite so none touch the quadrant edges or center lines:
  - Top-Left (frame 0): Idle fighting stance facing right.
  - Top-Right (frame 1): Forward running/sprinting pose facing right.
  - Bottom-Left (frame 2): Heavy weapon/skill attack pose swinging right.
  - Bottom-Right (frame 3): Dynamic mid-air jump / dodge pose facing right.
```

---

## 4. Pipeline `scripts/process_sprites.py`
Arquivos gerados em bruto ficam em `assets_raw/` (ignorados pelo Git no `.gitignore`), enquanto os PNGs processados vão para `assets/` (commitados no Git).

O script executa automaticamente:
1. **Remoção de fundo magenta (`#FF00FF`) por flood-fill + bolsões fechados** usando checagem de balanceamento `abs(r - b) < 45` (remove magenta puro sem corroer efeitos roxos/azulados nem brilho ciano).
2. **Descontaminação anti-halo de 1px** nas bordas encostadas no transparente.
3. **Agrupamento por 8-componentes conectados nos 4 quadrantes:** cada ilha de pixels (incluindo cabos, armas longas ou faíscas soltas) é atribuída ao quadrante âncora mais próximo para **nunca cortar armas** que ultrapassem ligeiramente os 50% do meio.
4. **Redimensionamento proporcional (`LANCZOS`)** e alinhamento `bottom-center` em cada célula `256x256` da folha final `512x512`.

Execução:
```bash
python scripts/process_sprites.py
```

---

## 5. Inventário Oficial de Assets (`assets/` — 31 PNGs)

| Arquivo | Dimensão | Tipo | Personagem / Uso |
| --- | --- | --- | --- |
| `cledenir_portrait.png` / `cledenir_sheet.png` | `256x256` / `512x512` | Herói 1 | Cledenir — O Fantasma do PABX |
| `thiago_portrait.png` / `thiago_sheet.png` | `256x256` / `512x512` | Herói 2 | Thiago — O Herói do Link (Up) |
| `filipe_portrait.png` / `filipe_sheet.png` | `256x256` / `512x512` | Herói 3 | Filipe — O Cavaleiro do Prompt |
| `bruno_portrait.png` / `bruno_sheet.png` | `256x256` / `512x512` | Herói 4 | Bruno — O Ceifador Tier 8.4 |
| `bruno_ox_sheet.png` | `512x512` | Ultimate | Boi T8 Blindado (4 quadros de galope para Ultimate do Bruno) |
| `paulo_portrait.png` / `paulo_sheet.png` | `256x256` / `512x512` | Herói 5 | Paulo — O Jounin da OLT |
| `fernando_portrait.png` / `fernando_sheet.png` | `256x256` / `512x512` | NPC Mentor | Mestre Fernando — O Arquimago do NOC |
| `giuliano_portrait.png` / `giuliano_sheet.png` | `256x256` / `512x512` | NPC Mercador | Giuliano — O Mercador do Lock Down (paródia RE4 Merchant) |
| `gilbert_portrait.png` / `gilbert_sheet.png` | `256x256` / `512x512` | Pet Estagiário 1 | Gilbert — O Estagiário Blocado (Steve) |
| `joao_portrait.png` / `joao_sheet.png` | `256x256` / `512x512` | Pet Estagiário 2 | João — Mini Marine do NOC (Warhammer) |
| `field_tech_sheet.png` | `512x512` | Inimigo 1 | Técnico de Campo (EPIs + Escada Laranja) |
| `sales_rep_sheet.png` | `512x512` | Inimigo 2 | Vendedor de Internet (Prancheta + Arremesso de O.S) |
| `hr_analyst_sheet.png` | `512x512` | Inimigo 3 | Colaborador do RH (Megafone + Carimbo Dinâmica de Grupo) |
| `field_supervisor_sheet.png` | `512x512` | Boss 1 | Valdir do Nascimento — Supervisor Técnico (Capacete Branco + Escada Gigante) |
| `sales_supervisor_sheet.png` | `512x512` | Boss 2 | Gestor B2B — Supervisor de Vendas (Prancheta Dourada + Rajadas de O.S) |
| `hr_manager_sheet.png` | `512x512` | Boss 3 | João Lopes — Gestor de RH (Martelo-Carimbo Gigante + Blazer Naval) |
| `lp_goblin_sheet.png` | `512x512` | Evento Aleatório | Duende Azul da LP Internet (Moletom Azul Royal com Logo LP + BGP Roubado) |
| `gi_drone_sheet.png` | `512x512` | Inimigo 4 | Drone Auditor G.I (Drone Voador Evasivo Ranged do Setor G.I) |
| `gi_boss_sheet.png` | `512x512` | Boss 4 (Etapa 1) | Unidade G.I-9000 — Robô Auditor (Android Gigante + Escudo ISO/POP) |
| `gi_boss_tatiane_sheet.png` | `512x512` | Boss 4 (Etapa 2) | Tatiane — Gestora do G.I pilotando o robô sem cabeça (cockpit aberto) |
| `vfx_sheet.png` | `512x512` | VFX | Impactos, cortes e explosões HQ |
| `noc_arena_bg.png` | `1280x720` | Cenário | Sala de Servidores do NOC (RL NET) |

---

## 6. Tarefas Pendentes de Assets
- [x] **Thiago — Sprite sheet `2x2` HQ (`assets/thiago_sheet.png`)** *(concluído).*
- [x] **Mestre Fernando — Retrato HQ & Sprite sheet `2x2` (`assets/fernando_*.png`)** *(concluído).*
- [x] **Paulo — Retrato HQ & Sprite sheet `2x2` (`assets/paulo_*.png`)** *(concluído).*
- [x] **Gilbert & João (Pets Estagiários) — Retratos HQ & Sprite sheets `2x2` (`assets/gilbert_*.png`, `assets/joao_*.png`)** *(concluído).*
- [x] **Técnico de Campo (`assets/field_tech_sheet.png`)** *(concluído).*
- [x] **Vendedor de Internet (`assets/sales_rep_sheet.png`)** *(concluído).*
- [x] **Supervisor Técnico — Valdir Nascimento (`assets/field_supervisor_sheet.png` — Boss 1)** *(concluído).*
- [x] **Gestor B2B — Supervisor de Vendas (`assets/sales_supervisor_sheet.png` — Boss 2)** *(concluído).*
- [x] **Colaborador do RH & João Lopes Gestor de RH (`assets/hr_analyst_sheet.png`, `assets/hr_manager_sheet.png` — Boss 3)** *(concluído).*
- [x] **Giuliano — O Mercador do Lock Down (`assets/giuliano_portrait.png`, `assets/giuliano_sheet.png` — NPC aleatório de acordos)** *(concluído).*
- [x] **Duende Azul da LP Internet (`assets/lp_goblin_sheet.png` — Evento aleatório de roubo do BGP)** *(concluído).*
- [x] **Setor G.I — Drone Auditor & Unidade G.I-9000 (`assets/gi_drone_sheet.png`, `assets/gi_boss_sheet.png` — Inimigo Voador & Boss 4)** *(concluído).*
