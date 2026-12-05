# ADR-006: Canvas 2D nativo com tiles e sprites procedurais

- **Status:** Aceito (retroativo) · **Confiança:** 🟢 CONFIRMADO
- **Data da decisão:** 2026-12-03 (única entrega: commit `5b7ba35`)
- **Fontes:** `PixelMapCanvas.tsx`, `tilesets.ts`, `investigation.md` §2.3

## Contexto
Pixel art nítida e editor de mapa simples, sem assets externos definidos (o PRD lista a origem dos assets como indefinida).

## Decisão
HTML5 Canvas 2D com `imageSmoothingEnabled=false`; tiles e sprites são **paletas de cor + ícone** definidas em `tilesets.ts` e desenhados proceduralmente. Phaser/PixiJS descartados para v1.

## Consequências
(+) Zero dependência pesada, sem licenciamento de arte. (−) Aparência provisória (retângulos); trocar por spritesheets exigirá reescrever `PixelMapCanvas`. (−) Sem animação nem acessibilidade do canvas.
