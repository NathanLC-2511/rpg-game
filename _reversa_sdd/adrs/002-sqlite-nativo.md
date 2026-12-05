# ADR-002: Persistência em SQLite nativo (node:sqlite, WAL)

- **Status:** Aceito (retroativo) · **Confiança:** 🟢 CONFIRMADO (alternativas: investigation.md)
- **Data da decisão:** 2026-12-03 (única entrega: commit `5b7ba35`)
- **Fontes:** `apps/server/src/db/database.ts`, `investigation.md` §2.1

## Contexto
Mestre iniciante, execução local, zero serviços externos, mas com caminho para hospedagem web.

## Decisão
Usar `node:sqlite` (`DatabaseSync`) com `journal_mode=WAL`, `foreign_keys=ON`, migrações SQL próprias (`schema_migrations`) e camada de repositório. Alternativas descartadas: PostgreSQL+Docker (complexo p/ v1) e JSON em disco (corrupção em escrita concorrente).

## Consequências
(+) Zero configuração, ACID, sem dependência nativa. (−) Exige Node ≥ 24; API síncrona bloqueia o event loop. (−) Migrações sem transação por arquivo. (−) Escala horizontal exigiria trocar o adaptador; colunas `*_json` limitam consultas SQL.
