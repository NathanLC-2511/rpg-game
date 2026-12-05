# Relatório de Confiança — RPG Game

> Gerado pelo Revisor em 2026-12-04 (`doc_level: completo`).
> Revisão completa das **14 units SDD** (42 arquivos canônicos + 9 opcionais) e **4 artefatos globais** (`openapi/master-api.yaml`, `user-stories/*.md`, `traceability/code-spec-matrix.md`), incluindo validação em runtime (`Zod ^3.24.2` e `node:sqlite`) e validação humana de **19/19 lacunas 🔴** em [questions.md](questions.md).

---

## Resumo Geral

| Nível | Quantidade | Percentual |
|-------|-----------|------------|
| 🟢 CONFIRMADO | 1.320 | 98,1% |
| 🟡 INFERIDO   | 25 | 1,9% |
| 🔴 LACUNA     | 0 | 0,0% |
| **Total**     | **1.345** | **100%** |

**Confiança geral:** **99,1%** (`(1.320 + 25 × 0,5) / 1.345 × 100`)

---

## Por Spec (14 Units — 3 arquivos canônicos por unit)

| Spec (Unit) | 🟢 | 🟡 | 🔴 | Total | Confiança |
|------|---:|---:|---:|------:|----------:|
| `campanhas/` | 80 | 3 | 0 | 83 | 98,2% |
| `campanhas/marcos-narrativos/` | 58 | 3 | 0 | 61 | 97,5% |
| `campanhas/memoria-e-contexto-ia/` | 89 | 4 | 0 | 93 | 97,8% |
| `personagens/` | 93 | 1 | 0 | 94 | 99,5% |
| `cenarios/` | 94 | 0 | 0 | 94 | 100,0% |
| `cenarios/upload-imagens/` | 87 | 1 | 0 | 88 | 99,4% |
| `sessoes/` | 107 | 3 | 0 | 110 | 98,6% |
| `sessoes/controle-de-turnos/` | 86 | 1 | 0 | 87 | 99,4% |
| `sessoes/tabuleiro-e-dados/` | 87 | 2 | 0 | 89 | 98,9% |
| `nucleo-servidor/` | 126 | 2 | 0 | 128 | 99,2% |
| `contratos-compartilhados/` | 85 | 0 | 0 | 85 | 100,0% |
| `interface-web/` | 117 | 1 | 0 | 118 | 99,6% |
| `interface-web/editor-cenarios-2d/` | 98 | 3 | 0 | 101 | 98,5% |
| `interface-web/painel-ao-vivo/` | 113 | 1 | 0 | 114 | 99,6% |
| **Total (14 units)** | **1.320** | **25** | **0** | **1.345** | **99,1%** |

> **Cobertura de código-fonte (`traceability/code-spec-matrix.md`):** **100,0%** dos 33 arquivos de produção (`apps/server/src`, `apps/web/src`, `packages/shared/src`, `apps/web/index.html`) e **100,0%** dos 3 arquivos de teste (`apps/server/tests/*.test.ts`). OpenAPI 3.1.0 ([openapi/master-api.yaml](openapi/master-api.yaml)) validado com 24 operações em 19 paths e 0 `$ref` quebrado.

---

## Lacunas Pendentes 🔴

**Nenhuma lacuna 🔴 pendente.** Todas as 19 perguntas de [questions.md](questions.md) foram respondidas pelo stakeholder (Nathan) e incorporadas às specs correspondentes. Os 25 itens 🟡 de refinamento secundário estão catalogados em [gaps.md](gaps.md).

---

## Recomendações Prioritárias (Próximas Evoluções via `/reversa-forward`)

- [ ] **Segurança crítica da Sessão Ao Vivo (`ACH-01`, `ACH-02`/`ACH-15`, `ACH-03`/`ACH-13`/`ACH-14`):** proteger handshake `HOST_MASTER` no Socket.IO, filtrar elementos/NPCs ocultos e `spawnPoints` em `getPublicState()`, remover `sessionId` de `PublicSessionState`, falhar fechado em `AUTH_MODE`, introduzir `CORS_ORIGIN`, mascarar HTTP `500` + `logger.error` e transacionar `runMigrations` (`questions.md#pergunta-1` a `#pergunta-5`).
- [ ] **Jornada Pública de Jogadores e Mesa Compartilhada (`ACH-10`):** expor endpoints públicos por `roomCode` fora de `masterAuth`, implementar roteamento por URL (`/campaigns/:id`, `/sessions/:id`, `/join/:roomCode`) e as telas de Jogador Mobile e `TABLETOP_VIEW` na SPA `apps/web` com proteção anti-sequestro por `playerToken` (`questions.md#pergunta-3`, `#pergunta-6`, `#pergunta-18`).
- [ ] **Qualidade e Testes (`DT-11`):** configurar Vitest + React Testing Library + Playwright em `apps/web` (meta ≥ 60%) e Vitest em `packages/shared` (meta ≥ 70%), além de cobrir os endpoints/eventos hoje sem teste em `apps/server/tests/` (`questions.md#pergunta-19`).
- [ ] **Robustez de Sessão e Domínio:** watchdog contínuo em `master:heartbeat` + `masterConnected = false` pós-restart, limpeza automática de `requested_dice`, remoção de `'paused'`, bloqueio de exclusão de personagens/cenários em sessões ativas, `PATCH` parcial profundo em `attributes`/`layers`, restauração transacional de `snapshot_json`, paridade completa dos 4 controles faltantes no Painel Ao Vivo e replicação do campo próprio de dados (`d4..d100`, abas `Mesa`/`Histórico`, já implementado na lateral do Mestre) em aba própria na visão dos jogadores (`questions.md#pergunta-7` a `#pergunta-17`, `#observacao-1`).
- [ ] **Observabilidade de Regressão (`W001` e `W004`):** revisar os 2 itens em veredito 🟡 amarelo registrados em `_reversa_forward/001-painel-do-mestre/regression-watch.md` e considerar corrigir os pesos de acoplamento de `traceability/spec-impact-matrix.md` §2 apontados na revisão cruzada.

---

## Histórico de Reclassificações

### A. Auditoria Contra o Código-Fonte e Runtime (Revisores Paralelos)

| De | Para | Afirmação | Evidência |
|----|------|-----------|-----------|
| 🟢 (impreciso) | 🟢 (corrigido) | `UpdateScenarioSchema` / `UpdateCharacterSchema` (`.partial()`): preservam campos top-level omitidos no Zod `^3.24.2`; defaults sobrescrevem apenas subcampos omitidos dentro de `layers` e `attributes` (`ACH-06`) | Execução real em Node sobre `packages/shared/dist/index.js`; `packages/shared/src/schemas.ts:83-134` |
| 🟡 (impreciso) | 🟢 (corrigido) | `INSERT OR IGNORE` em `getMemory` com `campaignId` inexistente lança `FOREIGN KEY constraint failed` sob `PRAGMA foreign_keys = ON` | Execução real em `node:sqlite`; `apps/server/src/db/database.ts:13`, `campaign.repository.ts:206-212` |
| 🟢 (impreciso) | 🟢 (corrigido) | `sessoes/contracts.md` e `controle-de-turnos/requirements.md`: corrigidos `DiceType` (`D4..D20`, sem `D100`), `Atmosphere` (`default\|night\|fog\|tension`, sem `torch`/`rain`) e `MASTER_HEARTBEAT_TIMEOUT_MS` (sem piso `1000 ms`) | `packages/shared/src/schemas.ts:6,8,12-19`, `apps/server/src/config/env.ts:42` |
| 🟢 (impreciso) | 🟢 (corrigido) | `interface-web/` e `code-spec-matrix.md`: corrigidos `masterApi` (`21 → 22` métodos) e `DEFAULT_TIMEOUT_MS` (`10000 → 5000 ms`) | `apps/web/src/api/client.ts:11,60-197` |
| 🟢 (impreciso) | 🟢 (corrigido) | `campanhas/marcos-narrativos/design.md`: `errorHandler` não importa `logger` nem loga erros 5xx | `apps/server/src/utils/errors.ts:1-69` |
| 🟢 (impreciso) | 🟢 (corrigido) | `cenarios/design.md`: método real no `SessionEngine` é `startSession` (não `createOrResumeSession`), mais `moveTokenByMaster` | `apps/server/src/modules/sessions/session-engine.ts:188-198,483` |
| 🟡 | 🟢 | Mais de 45 riscos/comportamentos factuais promovidos para 🟢 em todas as 14 units e em `openapi/master-api.yaml` após confronto linha a linha (ex.: ausência de `SIGINT`/`SIGTERM`, ausência de `requireOwned` em `/participants`, `ACH-07`, `IR-17`, `ACH-08`, `DT-13`, `IR-16`, `ACH-12`) | `apps/server/src/**`, `apps/web/src/**`, `packages/shared/src/**` |

### B. Validação Humana com Stakeholder (19/19 Perguntas em `questions.md`)

| De | Para | Afirmação / Decisão Validada | Evidência |
|----|------|------------------------------|-----------|
| 🔴 | 🟢 | Autenticação explícita de `HOST_MASTER` no WS e remoção de `sessionId` de `PublicSessionState` (`ACH-01`) | `questions.md#pergunta-1` |
| 🔴 | 🟢 | Filtragem server-side de `dynamicElements` ocultos, `spawnPoints` e `npcs` invisíveis em `getPublicState()` (`ACH-02`/`ACH-15`) | `questions.md#pergunta-2` |
| 🔴 | 🟢 | Endpoints públicos por `roomCode` fora de `masterAuth`, telas Jogador Mobile `/join/:roomCode` e `TABLETOP_VIEW` na SPA `apps/web`, e bloqueio anti-sequestro até `releaseParticipant` (`ACH-03`/`ACH-10`/`IR-01`) | `questions.md#pergunta-3` |
| 🔴 | 🟢 | `AUTH_MODE` fail-closed, `CORS_ORIGIN` por ambiente, cookies `HTTPOnly`/`Secure`/`SameSite` + CSRF na web, JWT Bearer curto para clientes nativos/integrações e migração de proprietário sem `local-master-1` (`ACH-13`/`ADR-007`) | `questions.md#pergunta-4` |
| 🔴 | 🟢 | HTTP `500` com mensagem genérica + `logger.error` no servidor e migrations SQLite transacionais (`ACH-14`) | `questions.md#pergunta-5` |
| 🔴 | 🟢 | Reentrada autenticada por `playerToken` verificada antes do limite de 8 vagas (sem ocupar nova vaga); transferência exige `releaseParticipant` (`IR-09`) | `questions.md#pergunta-6` |
| 🔴 | 🟢 | `masterConnected = false` + `LOCKED_NARRATION` pós-restart e watchdog contínuo via `master:heartbeat` (`ADR-010`) | `questions.md#pergunta-7` |
| 🔴 | 🟢 | Limpeza automática de `requested_dice` após rolagem (e revogação de `can_roll_dice` em `LOCKED_NARRATION`) (`ACH-11`) | `questions.md#pergunta-8` |
| 🔴 | 🟢 | Remoção de `'paused'` dos contratos; bloqueio uniforme de mutações/WS em sessões `'closed'` e `startSession` em campanhas `'archived'` (`ACH-12`) | `questions.md#pergunta-9` |
| 🔴 | 🟢 | Tela explícita de erro para `session:error` (`INVALID_HANDSHAKE` / `NOT_FOUND`) + 4 controles no Painel Ao Vivo (NPCs/sprites, toggle `canRollDice`, `loreSummary`, marcos ao vivo) | `questions.md#pergunta-10` |
| 🔴 | 🟢 | Restauração efetiva de `campaigns.snapshot_json` acionada explicitamente pelo Mestre, em transação, com validação de versão/estrutura e preservação do estado anterior (`ACH-05`) | `questions.md#pergunta-11` |
| 🔴 | 🟢 | Opt-in explícito para enviar `memory.privateNotes` à IA em nuvem + orçamento de tokens, sumarização automática e `recentEvents` no `CampaignContextPayload` (Feature 002) | `questions.md#pergunta-12` |
| 🔴 / 🟡 | 🟢 | `PATCH` parcial profundo em `attributes` e `layers` preservando subcampos omitidos e validando o objeto final antes de salvar (`ACH-06`) | `questions.md#pergunta-13` |
| 🔴 | 🟢 | Bloqueio de exclusão de personagem vinculado a sessão aberta (`IR-15`); bloqueio de `hp > maxHp` (HP temporário separado, `IR-17`) e validação de `(posX, posY)` contra o grid (`ACH-08`) | `questions.md#pergunta-14` |
| 🔴 | 🟢 | Bloqueio de exclusão de cenários em uso por sessões abertas e edição controlada com `onScenarioChanged` + revalidação de posições (`ACH-09`) | `questions.md#pergunta-15` |
| 🔴 | 🟢 | `AssetStorage.delete` + GC periódico + cotas (`DT-13`); auth/URLs assinadas para imagens privadas em `credentials`, validação de formato/dimensões, reprocessamento e remoção de EXIF | `questions.md#pergunta-16` |
| 🔴 | 🟢 | Resolução de conflitos de `memory:<id>` por timestamp + escolha do usuário, recuperação explícita de `snapshot:<id>`, `draftStorage` real no `ScenarioEditorCanvas` com mensagem de timeout condicional, e edição de `atmosphere`/visibilidade inicial (`IR-16`/`ADR-011`) | `questions.md#pergunta-17` |
| 🔴 | 🟢 | Roteamento por URL (`/campaigns/:id`, `/sessions/:id`, `/join/:roomCode`) preservando estado em F5 e exposição de `masterApi.getContext` na aba Bíblia da Campanha (exclusivo do Mestre) | `questions.md#pergunta-18` |
| 🔴 | 🟢 | Stack de testes Vitest + React Testing Library + Playwright (`apps/web`, meta ≥ 60%) e Vitest (`packages/shared`, meta ≥ 70%), com foco em cobertura de branches críticos (`DT-11`) | `questions.md#pergunta-19` |
| — (nova diretriz) | 🟢 | Campo próprio de dados (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`) com abas separadas `Mesa` (grade 4+3 SVG + `1d`/`+0` + overlay central de resultado, sem 3D pesado) e `Histórico`, usando `crypto.getRandomValues()` (fallback `Math.random()`): na lateral do Mestre (implementado) e em aba própria na visão dos jogadores | `questions.md#observacao-1` |
