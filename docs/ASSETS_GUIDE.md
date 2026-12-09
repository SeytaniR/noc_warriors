# Guia de Assets HQ & Pipeline de Sprites — NOC Warriors

## 1. Identidade Visual
- **Estilo:** HQ / Quadrinhos 2D estilizado (*Shank*, *Guacamelee*).
- **Características:** Contornos pretos marcantes, cel shading com 2–3 tons, luz de recorte dramática (ciano/vermelho do NOC) e fundos escuros para máximo contraste dos personagens.

## 2. Padrão Oficial de Sprite Sheets
Todos os sprite sheets de personagens e VFX em `assets/` seguem estritamente:
- **Dimensão final:** `512x512` pixels (RGBA PNG transparente).
- **Grade:** `2x2` células uniformes de `256x256` pixels.
- **Direção padrão:** Personagens sempre voltados para a **DIREITA** (o `RenderSystem` espelha horizontalmente quando `facing === -1`).
- **Âncora:**
  - Personagens: `bottom-center` (pés alinhados na base da célula `256x256` com 10px de margem inferior).
  - VFX: `center` (efeito centralizado na célula `256x256`).

### Mapeamento dos 4 Quadros de Personagens (`2x2`)
| Posição | Índice | Uso no `AnimationSystem` |
| --- | --- | --- |
| Superior Esquerdo | `0` | `idle` (pose de guarda) |
| Superior Direito | `1` | `run` (corrida / avanço) |
| Inferior Esquerdo | `2` | `attack` (golpe / ação) |
| Inferior Direito | `3` | `air_or_hurt` (pulo nos heróis / impacto nos inimigos) |

## 3. Processamento com `scripts/process_sprites.py`
Arquivos gerados em bruto ficam em `assets_raw/` (ignorados pelo Git):
- Personagens gerados sobre fundo sólido `#FF00FF` (magenta puro).
- VFX gerados sobre fundo sólido `#000000` (preto puro).

Execute o script de normalização para gerar os arquivos finais em `assets/`:

```bash
python scripts/process_sprites.py
```

O script realiza flood-fill a partir das bordas dos quadrantes, remove halo de cor residual (descontaminação de borda 1px), recorta a caixa delimitadora de cada quadro, redimensiona proporcionalmente e alinha na grade perfeita `512x512`.

---

## 4. Tarefas Pendentes de Assets
- [x] **Thiago — Sprite sheet `2x2` HQ (`assets/thiago_sheet.png`) + liberação na tela de seleção de herói** *(concluído com sprite sheet 2D HQ gerado em `512x512` RGBA).*
- [x] **Mestre Fernando — Retrato HQ (`assets/fernando_portrait.png`)** *(concluído em `256x256` RGBA).*
- [x] **Mestre Fernando — Sprite sheet `2x2` HQ (`assets/fernando_sheet.png`)** *(concluído em `512x512` RGBA).*
