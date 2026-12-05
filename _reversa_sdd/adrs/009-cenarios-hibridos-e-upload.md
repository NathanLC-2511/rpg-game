# ADR-009: Cenários híbridos (tilemap + image_grid) e upload validado

- **Status:** Aceito (retroativo) · **Confiança:** 🟢 CONFIRMADO
- **Data da decisão:** 2026-12-03 (única entrega: commit `5b7ba35`)
- **Fontes:** `scenario.repository.ts`, `asset-storage.ts`, `requirements.md` RN-08

## Contexto
O Mestre quer usar mapas prontos em pixel art ou a própria imagem (clarificação Q3).

## Decisão
`Scenario2D.mode` ∈ `tilemap` | `image_grid`, ambos com grade lógica (obstáculos, spawns, elementos). Upload via `multer` em memória (≤5 MB); `LocalAssetStorage` valida MIME **e** magic bytes e grava `<uuid>.<ext>`; a interface `AssetStorage` permite trocar o destino.

## Consequências
(+) Mesma lógica de colisão nos dois modos; upload endurecido. (−) Upload global e sem limpeza de órfãos; sem reencode da imagem. (−) `ground` não é revalidado pela API ao redimensionar (ACH-09).
