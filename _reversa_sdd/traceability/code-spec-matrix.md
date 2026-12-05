# Matriz de Rastreabilidade Código × Spec — RPG Game

> **Fase:** Geração (Redator — Reversa SDD) · **Organização das specs:** `hybrid` (7 módulos nível 1 + 7 sub-units de casos de uso = 14 units) · **Escala de confiança:** 🟢 CONFIRMADO diretamente no código · 🟡 INFERIDO · 🔴 LACUNA (requer validação humana).

---

## 1. Resumo de Cobertura

Inventário completo do repositório legado excluindo diretórios de dependências, build, controle de versão e artefatos Reversa (`node_modules`, `.git`, `dist`, `.reversa`, `.agents`, `.claude`, `_reversa_sdd`, `_reversa_forward`, `_reversa_docs`, `_reversa_bugs`, `_reversa_refactor`). 🟢

| Categoria de Arquivo | Total | 🟢 Mapeados | 🟡 Inferidos | `n/a` | Cobertura |
|---|---:|---:|---:|---:|---:|
| Código-fonte de produção (`shared/src`, `server/src`, `web/src`, `web/index.html`) | 33 | 33 | 0 | 0 | **100,0%** 🟢 |
| Testes automatizados (`apps/server/tests/*.test.ts`) | 3 | 3 | 0 | 0 | **100,0%** 🟢 |
| **Subtotal — Código-fonte + Testes (6.466 linhas)** | **36** | **36** | **0** | **0** | **100,0%** 🟢 |
| Configuração, manifests e ambiente (`package.json`, `tsconfig`, `vite.config`, `.env.example`, lockfile, `.gitignore`) | 12 | 7 | 0 | 5 | 58,3% 🟢 |
| Documentação e governança na raiz (`README.md`, `AGENTS.md`, `CLAUDE.md`) | 3 | 0 | 0 | 3 | 0,0% (`n/a`) 🟢 |
| Artefatos binários de runtime SQLite (`data/rpg-game.db*`, ignorados pelo Git) | 3 | 0 | 0 | 3 | 0,0% (`n/a`) 🟢 |
| **Total — Arquivos versionados (sem binários runtime `data/`)** | **51** | **43** | **0** | **8** | **84,3%** 🟢 |
| **Total geral inventariado** | **54** | **43** | **0** | **11** | **79,6%** 🟢 |

### Destaques executivos

- **100,0% dos arquivos de código-fonte de produção (33/33) e de testes (3/3)** possuem rastreabilidade direta e confirmada (🟢) para ao menos uma das 14 units SDD em `_reversa_sdd/`. 🟢
- **43 de 54 arquivos totais (79,6%)** — ou **43 de 51 arquivos versionados (84,3%)** — estão diretamente mapeados a units; os **11 arquivos `n/a`** correspondem exclusivamente a infraestrutura global de monorepo/compilação, lockfile, documentação operacional/agentes e binários runtime do SQLite. 🟢
- **Zero arquivos marcados com 🟡** na matriz código→spec (todos os vínculos foram verificados diretamente nas tabelas `## Rastreabilidade de Código` das 14 units e na leitura do código-fonte). 🟢
- **Gargalo crítico identificado:** embora 100% dos arquivos de código estejam especificados, a **cobertura de testes automatizados é 0% em `apps/web` e `packages/shared`** e parcial em `apps/server` (detalhes na Seção 5). 🔴

---

## 2. Tabela Principal — Arquivo do legado × Unit correspondente × Cobertura

### 2.1 Workspace `packages/shared` (5 arquivos · 5 🟢 · 0 `n/a`)

| Arquivo do legado | Unit correspondente | Cobertura | Observação |
|---|---|---|---|
| `packages/shared/src/index.ts` | `contratos-compartilhados/` | 🟢 | Barrel ESM (2 linhas) que reexporta `./schemas.js` e `./tilesets.js`. |
| `packages/shared/src/schemas.ts` | `contratos-compartilhados/` (primária); `campanhas/`, `campanhas/marcos-narrativos/`, `campanhas/memoria-e-contexto-ia/`, `personagens/`, `cenarios/`, `sessoes/`, `sessoes/controle-de-turnos/`, `sessoes/tabuleiro-e-dados/`, `interface-web/editor-cenarios-2d/`, `interface-web/painel-ao-vivo/` | 🟢 | 376 linhas: 8 enums Zod, `DICE_SIDES`, 23 schemas de objeto/comando, 13 tipos inferidos e 13 interfaces de domínio/DTO consumidos por backend e frontend. |
| `packages/shared/src/tilesets.ts` | `contratos-compartilhados/` (primária); `cenarios/`, `sessoes/`, `sessoes/tabuleiro-e-dados/`, `interface-web/editor-cenarios-2d/` | 🟢 | 99 linhas: `TILESET_THEMES` (incluindo flag `solid` para colisão), `SPRITE_CATALOG`, `DYNAMIC_ELEMENT_ICONS` e `createEmptyGroundGrid`. |
| `packages/shared/package.json` | `contratos-compartilhados/` | 🟢 | Manifest `@rpg-game/shared` (21 linhas), exports ESM (`dist/index.{js,d.ts}`) e dependência `zod ^3.24.2`. |
| `packages/shared/tsconfig.json` | `contratos-compartilhados/` | 🟢 | Configuração TypeScript do pacote compartilhado (11 linhas: `declaration`, `declarationMap`, `sourceMap`). |

### 2.2 Workspace `apps/server` (23 arquivos · 22 🟢 · 1 `n/a`)

| Arquivo do legado | Unit correspondente | Cobertura | Observação |
|---|---|---|---|
| `apps/server/src/index.ts` | `nucleo-servidor/` | 🟢 | Entry point do processo servidor (16 linhas): invoca `createServerApp()`, inicia `httpServer.listen` e emite log `server.started`. |
| `apps/server/src/app.ts` | `nucleo-servidor/` (primária); `personagens/`, `cenarios/`, `cenarios/upload-imagens/`, `sessoes/` | 🟢 | 97 linhas: composição Express 5 + Socket.IO, `GET /api/health`, estático `/uploads`, montagem de routers `/api` sob `masterAuth`, fallback SPA e `close()`. |
| `apps/server/src/config/env.ts` | `nucleo-servidor/` (primária); `cenarios/upload-imagens/`, `sessoes/`, `sessoes/controle-de-turnos/` | 🟢 | 57 linhas: `ServerConfig`, `detectLocalLanIp`, `loadConfig` (`PORT`, `HOST`, `AUTH_MODE`, `DATA_DIR`, `UPLOAD_DIR`, `PUBLIC_BASE_URL`, `MASTER_HEARTBEAT_TIMEOUT_MS`). |
| `apps/server/src/db/database.ts` | `nucleo-servidor/` | 🟢 | 45 linhas: `openDatabase` (SQLite nativo `node:sqlite`, PRAGMA `journal_mode=WAL`, `foreign_keys=ON`) e executor `runMigrations` via `schema_migrations`. |
| `apps/server/src/db/migrations/001_initial_schema.sql` | `nucleo-servidor/` (primária); `campanhas/`, `campanhas/marcos-narrativos/`, `campanhas/memoria-e-contexto-ia/`, `personagens/`, `cenarios/`, `sessoes/` | 🟢 | 117 linhas: 10 tabelas, 5 índices e seed do Mestre local (`local-master-1`); cada tabela de domínio também rastreada na respectiva unit. |
| `apps/server/src/middleware/master-identity.ts` | `nucleo-servidor/` | 🟢 | 39 linhas: `MasterIdentity`, extensão `Express.Request.master` e `createMasterIdentityMiddleware` (`AUTH_MODE=local` vs `credentials`). |
| `apps/server/src/storage/asset-storage.ts` | `cenarios/upload-imagens/` (primária); `cenarios/` | 🟢 | 66 linhas: contrato `AssetStorage`, implementação `LocalAssetStorage`, `hasValidMagicBytes` (PNG/JPG/WEBP), `MAX_SCENARIO_IMAGE_BYTES` (5 MB) e `ALLOWED_IMAGE_MIMES`. |
| `apps/server/src/utils/errors.ts` | `nucleo-servidor/` (primária); `cenarios/upload-imagens/` | 🟢 | 69 linhas: classe `HttpError` e `errorHandler` global (mapeamento de `ZodError`, `HttpError`, `multer.MulterError` → 413/400 e erro genérico 500). |
| `apps/server/src/utils/logger.ts` | `nucleo-servidor/` | 🟢 | 33 linhas: logger estruturado JSON em stdout/stderr (`writeLog`, `logger.info`, `logger.warn`, `logger.error`). |
| `apps/server/src/modules/campaigns/campaign.repository.ts` | `campanhas/` (primária); `campanhas/marcos-narrativos/`, `campanhas/memoria-e-contexto-ia/` | 🟢 | 347 linhas: `CampaignRepository` completo (CRUD de campanhas, `requireOwned`, `saveSnapshot`, `getMemory`/`updateMemory`, CRUD e reordenação transacional de marcos). |
| `apps/server/src/modules/campaigns/campaign.routes.ts` | `campanhas/` (primária); `campanhas/marcos-narrativos/`, `campanhas/memoria-e-contexto-ia/` | 🟢 | 228 linhas: `createCampaignRoutes` e `buildCampaignDetail` (11 rotas REST de campanhas, snapshot, memória, contexto IA e marcos narrativos). |
| `apps/server/src/modules/characters/character.repository.ts` | `personagens/` (primária); `sessoes/tabuleiro-e-dados/` | 🟢 | 162 linhas: `DEFAULT_ATTRIBUTES`, `mapCharacter` e `CharacterRepository` (`listByCampaign`, `findById`, `create`, `update`, `updatePosition`, `delete`). |
| `apps/server/src/modules/characters/character.routes.ts` | `personagens/` | 🟢 | 49 linhas: `createCharacterRoutes` (`POST/PATCH/DELETE /campaigns/:campaignId/characters*`) com callback `onCharacterChanged`. |
| `apps/server/src/modules/scenarios/scenario.repository.ts` | `cenarios/` | 🟢 | 192 linhas: `ScenarioRepository` (`listByCampaign`, `findById`, `create`, `update`, `delete`) e `mapScenario`. |
| `apps/server/src/modules/scenarios/scenario.routes.ts` | `cenarios/` (primária); `cenarios/upload-imagens/` | 🟢 | 71 linhas: `createScenarioRoutes` (upload multipart via Multer em `POST /uploads/scenario-image` e CRUD de cenários híbridos). |
| `apps/server/src/modules/sessions/session-engine.ts` | `sessoes/` (primária); `sessoes/controle-de-turnos/`, `sessoes/tabuleiro-e-dados/`, `campanhas/memoria-e-contexto-ia/`, `personagens/` | 🟢 | 753 linhas: motor autoritativo `SessionEngine` (ciclo de vida, participantes, modos de controle, permissões, troca de cenário/EC-04, colisões, dados RNG no servidor, projeções pública/privada e auditoria). |
| `apps/server/src/modules/sessions/session.gateway.ts` | `sessoes/` (primária); `sessoes/controle-de-turnos/`, `sessoes/tabuleiro-e-dados/`, `campanhas/memoria-e-contexto-ia/`, `personagens/`, `interface-web/painel-ao-vivo/` | 🟢 | 291 linhas: `SessionGateway` no namespace `/session` (handshake por papel, salas pública/mestre, handlers `master:*`/`player:*`, heartbeat + timer de auto-lock, `broadcastCampaignUpdate`, `cleanup`). |
| `apps/server/src/modules/sessions/session.routes.ts` | `sessoes/` | 🟢 | 70 linhas: `createSessionRoutes` (`POST /campaigns/:campaignId/sessions`, `POST /sessions/:sessionId/close`, `POST /sessions/:sessionId/participants`, `POST .../release`) e `AddParticipantSchema`. |
| `apps/server/tests/master-api.test.ts` | `campanhas/`, `campanhas/marcos-narrativos/`, `campanhas/memoria-e-contexto-ia/`, `personagens/`, `cenarios/`, `cenarios/upload-imagens/`, `sessoes/`, `nucleo-servidor/` | 🟢 | 215 linhas (1 caso `test()`): integração E2E HTTP. Arquivo 100% mapeado nas specs; possui lacunas de cobertura de rotas/erros (ver Seção 5). |
| `apps/server/tests/session-engine.test.ts` | `sessoes/`, `sessoes/controle-de-turnos/`, `sessoes/tabuleiro-e-dados/`, `personagens/`, `nucleo-servidor/` | 🟢 | 129 linhas (1 caso `test()`): teste unitário em SQLite `:memory:` cobrindo máquina de estados, colisões, dados, EC-04 e projeção pública vs. privada. |
| `apps/server/tests/realtime-session.test.ts` | `sessoes/`, `sessoes/controle-de-turnos/`, `campanhas/memoria-e-contexto-ia/`, `nucleo-servidor/` | 🟢 | 108 linhas (1 caso `test()`): integração Socket.IO cobrindo isolamento de salas, `FORBIDDEN` em `TABLETOP_VIEW`, broadcast de modo e auto-lock por desconexão do Mestre. |
| `apps/server/package.json` | `nucleo-servidor/` | 🟢 | 28 linhas: manifest `@rpg-game/server`, scripts (`dev`, `build` com cópia de `migrations/`, `start`, `test`, `typecheck`) e dependências runtime. |
| `apps/server/tsconfig.json` | — | `n/a` | 9 linhas: configuração TypeScript do servidor (`include: ["src"]`, herda `tsconfig.base.json`). Observação crítica na Seção 4 (`tests/` fora do `typecheck`). |

### 2.3 Workspace `apps/web` (15 arquivos · 15 🟢 · 0 `n/a`)

| Arquivo do legado | Unit correspondente | Cobertura | Observação |
|---|---|---|---|
| `apps/web/index.html` | `interface-web/` | 🟢 | 12 linhas: documento raiz HTML (`lang="pt-BR"`, `#root`, carregamento de `/src/main.tsx`). |
| `apps/web/src/main.tsx` | `interface-web/` | 🟢 | 10 linhas: bootstrap React 19 (`createRoot`, `<StrictMode>`, importação de `./index.css`). |
| `apps/web/src/index.css` | `interface-web/` (primária); `interface-web/editor-cenarios-2d/` | 🟢 | 14 linhas: diretiva Tailwind CSS v4, tema base `body` e classe utilitária `.pixel-canvas` (`image-rendering: pixelated; crisp-edges`). |
| `apps/web/src/App.tsx` | `interface-web/` (primária); `interface-web/painel-ao-vivo/` | 🟢 | 35 linhas: componente raiz `App` com roteamento por estado `ViewState` (`campaigns` / `prep` / `live`), sem biblioteca de router. |
| `apps/web/src/api/client.ts` | `interface-web/` (primária); `campanhas/memoria-e-contexto-ia/`, `cenarios/upload-imagens/`, `interface-web/editor-cenarios-2d/`, `interface-web/painel-ao-vivo/` | 🟢 | 197 linhas: `ApiError`, `request<T>` com `AbortController` (`DEFAULT_TIMEOUT_MS = 5000` / `15000` em upload) e cliente tipado `masterApi` (22 métodos). |
| `apps/web/src/api/socket.ts` | `interface-web/` (primária); `interface-web/painel-ao-vivo/` | 🟢 | 13 linhas: factory `createMasterSocket` para namespace `/session` (`role: 'HOST_MASTER'`, reconexão exponencial limitada). |
| `apps/web/src/utils/draftStorage.ts` | `interface-web/` (primária); `interface-web/editor-cenarios-2d/` (ausência de uso documentada) | 🟢 | 25 linhas: `saveDraft`, `loadDraft` e `clearDraft` em `localStorage` sob prefixo `rpg_draft:`. |
| `apps/web/src/pages/CampaignsPage.tsx` | `interface-web/` | 🟢 | 458 linhas: listagem de campanhas ativas/arquivadas, wizard guiado de criação em 2 etapas com rascunho local, arquivamento/restauração. |
| `apps/web/src/pages/CampaignPrepPage.tsx` | `interface-web/` (primária); `campanhas/memoria-e-contexto-ia/`, `interface-web/editor-cenarios-2d/` | 🟢 | 769 linhas: preparação em abas (marcos narrativos, Bíblia/memória com rascunho local, cenários 2D, personagens), salvamento de snapshot e abertura de sessão ao vivo. |
| `apps/web/src/pages/LiveSessionPage.tsx` | `interface-web/painel-ao-vivo/` (primária); `campanhas/memoria-e-contexto-ia/` | 🟢 | 590 linhas: painel de comando em tempo real do Mestre (Socket.IO, heartbeat 3 s, modos/turnos, permissões, cena dinâmica, tokens/NPCs, área privada `privateNotes`/`milestones`, encerramento). |
| `apps/web/src/components/PixelMapCanvas.tsx` | `interface-web/editor-cenarios-2d/` (primária); `interface-web/painel-ao-vivo/` | 🟢 | 239 linhas: renderizador Canvas 2D pixel art em 7 camadas (`imageSmoothingEnabled = false`) com mapeamento de clique/arraste para coordenadas `(x, y)`. |
| `apps/web/src/components/ScenarioEditorCanvas.tsx` | `interface-web/editor-cenarios-2d/` (primária); `cenarios/upload-imagens/` | 🟢 | 473 linhas: editor híbrido de cenários (`tilemap` e `image_grid`), ferramentas de pintura/obstáculos/spawns/elementos dinâmicos, redimensionamento e upload pré-validado de imagem (5 MB). |
| `apps/web/package.json` | `interface-web/` | 🟢 | 27 linhas: manifest `@rpg-game/web`, scripts (`dev`, `build`, `preview`, `typecheck`) e dependências React/Vite/Tailwind/Socket.IO. |
| `apps/web/tsconfig.json` | `interface-web/` | 🟢 | 9 linhas: configuração TypeScript da SPA (`react-jsx`, `ES2023`, `DOM`). |
| `apps/web/vite.config.ts` | `interface-web/` | 🟢 | 19 linhas: configuração Vite 6 (`@vitejs/plugin-react`, `@tailwindcss/vite`, porta `5173`, `host: true`, proxy para `/api`, `/uploads`, `/socket.io`). |

### 2.4 Raiz do monorepo e dados runtime (11 arquivos · 1 🟢 · 10 `n/a`)

| Arquivo do legado | Unit correspondente | Cobertura | Observação |
|---|---|---|---|
| `.env.example` | `nucleo-servidor/` (primária); `campanhas/memoria-e-contexto-ia/` | 🟢 | 22 linhas: contrato de variáveis de ambiente do servidor e variáveis reservadas `AI_PROVIDER` / `AI_API_KEY` (Feature 002). |
| `package.json` | — | `n/a` | 22 linhas: manifest raiz do monorepo npm workspaces e scripts globais (`dev`, `build`, `start`, `test`, `typecheck`). Documentado em `adrs/001-monorepo-npm-workspaces.md`, `inventory.md` e `dependencies.md`. |
| `package-lock.json` | — | `n/a` | 4.760 linhas: lockfile gerado automaticamente pelo npm (sem regras de negócio). |
| `tsconfig.base.json` | — | `n/a` | 13 linhas: base compartilhada de opções estritas do compilador TypeScript para os 3 workspaces. |
| `.gitignore` | — | `n/a` | 17 linhas: regras de exclusão Git (`node_modules`, `dist`, `data/`, `.env`, etc.). |
| `README.md` | — | `n/a` | 41 linhas: guia de instalação, requisitos (Node.js ≥ 24) e execução local do projeto. |
| `AGENTS.md` | — | `n/a` | 37 linhas: instruções operacionais e política de escrita do framework Reversa para agentes de IA. |
| `CLAUDE.md` | — | `n/a` | 38 linhas: instruções específicas do ambiente Claude/Reversa (sem código do produto). |
| `data/rpg-game.db` | — | `n/a` | Binário SQLite de execução local (4.096 B, ignorado pelo Git); esquema coberto via `001_initial_schema.sql` em `nucleo-servidor/`. |
| `data/rpg-game.db-shm` | — | `n/a` | Arquivo auxiliar shared-memory do modo WAL do SQLite em runtime (32.768 B, ignorado pelo Git). |
| `data/rpg-game.db-wal` | — | `n/a` | Arquivo write-ahead log do SQLite em runtime (601.552 B, ignorado pelo Git). |

---

## 3. Tabela Inversa — Unit SDD × Arquivos de Spec × Arquivos de Código Cobertos

### 3.1 Units SDD (14 units · 51 arquivos: 42 canônicos + 9 opcionais) 🟢

| # | Unit SDD (`_reversa_sdd/...`) | Arquivos de Spec Gerados | Arquivos de Código / Config / Testes Cobertos | Confiança |
|---:|---|---|---|---|
| 1 | `campanhas/` | `requirements.md`, `design.md`, `tasks.md`, `contracts.md`, `questions.md` (5) | `apps/server/src/modules/campaigns/campaign.repository.ts`, `campaign.routes.ts`, `packages/shared/src/schemas.ts`, `apps/server/src/db/migrations/001_initial_schema.sql`, `apps/server/tests/master-api.test.ts` | 🟢 |
| 2 | `campanhas/marcos-narrativos/` | `requirements.md`, `design.md`, `tasks.md` (3) | `apps/server/src/modules/campaigns/campaign.repository.ts`, `campaign.routes.ts`, `packages/shared/src/schemas.ts`, `001_initial_schema.sql` (`story_milestones`), `apps/server/tests/master-api.test.ts` | 🟢 |
| 3 | `campanhas/memoria-e-contexto-ia/` | `requirements.md`, `design.md`, `tasks.md` (3) | `campaign.repository.ts`, `campaign.routes.ts`, `packages/shared/src/schemas.ts`, `001_initial_schema.sql` (`campaign_memory`, `campaigns`), `session-engine.ts`, `session.gateway.ts`, `apps/web/src/api/client.ts`, `CampaignPrepPage.tsx`, `LiveSessionPage.tsx`, `master-api.test.ts`, `realtime-session.test.ts`, `.env.example` | 🟢 |
| 4 | `personagens/` | `requirements.md`, `design.md`, `tasks.md`, `contracts.md` (4) | `apps/server/src/modules/characters/character.repository.ts`, `character.routes.ts`, `packages/shared/src/schemas.ts`, `001_initial_schema.sql` (`characters`, `session_participants`), `apps/server/src/app.ts`, `session.gateway.ts`, `session-engine.ts`, `master-api.test.ts`, `session-engine.test.ts` | 🟢 |
| 5 | `cenarios/` | `requirements.md`, `design.md`, `tasks.md`, `contracts.md` (4) | `apps/server/src/modules/scenarios/scenario.repository.ts`, `scenario.routes.ts`, `apps/server/src/storage/asset-storage.ts`, `packages/shared/src/schemas.ts`, `packages/shared/src/tilesets.ts`, `001_initial_schema.sql` (`scenarios_2d`), `apps/server/src/app.ts`, `master-api.test.ts` | 🟢 |
| 6 | `cenarios/upload-imagens/` | `requirements.md`, `design.md`, `tasks.md` (3) | `apps/server/src/storage/asset-storage.ts`, `scenario.routes.ts`, `apps/server/src/utils/errors.ts`, `apps/server/src/app.ts`, `apps/server/src/config/env.ts`, `apps/web/src/api/client.ts`, `ScenarioEditorCanvas.tsx`, `master-api.test.ts` | 🟢 |
| 7 | `sessoes/` | `requirements.md`, `design.md`, `tasks.md`, `contracts.md`, `questions.md` (5) | `apps/server/src/modules/sessions/session-engine.ts`, `session.gateway.ts`, `session.routes.ts`, `apps/server/src/app.ts`, `apps/server/src/config/env.ts`, `packages/shared/src/schemas.ts`, `tilesets.ts`, `001_initial_schema.sql` (`live_sessions`, `session_participants`, `session_events`), `session-engine.test.ts`, `realtime-session.test.ts`, `master-api.test.ts` | 🟢 |
| 8 | `sessoes/controle-de-turnos/` | `requirements.md`, `design.md`, `tasks.md` (3) | `session-engine.ts`, `session.gateway.ts`, `packages/shared/src/schemas.ts`, `apps/server/src/config/env.ts`, `session-engine.test.ts`, `realtime-session.test.ts` | 🟢 |
| 9 | `sessoes/tabuleiro-e-dados/` | `requirements.md`, `design.md`, `tasks.md` (3) | `session-engine.ts`, `session.gateway.ts`, `packages/shared/src/schemas.ts`, `packages/shared/src/tilesets.ts`, `character.repository.ts`, `session-engine.test.ts` | 🟢 |
| 10 | `nucleo-servidor/` | `requirements.md`, `design.md`, `tasks.md`, `contracts.md`, `questions.md` (5) | `apps/server/src/index.ts`, `app.ts`, `config/env.ts`, `db/database.ts`, `db/migrations/001_initial_schema.sql`, `middleware/master-identity.ts`, `utils/errors.ts`, `utils/logger.ts`, `.env.example`, `apps/server/package.json`, `master-api.test.ts`, `realtime-session.test.ts`, `session-engine.test.ts` | 🟢 |
| 11 | `contratos-compartilhados/` | `requirements.md`, `design.md`, `tasks.md` (3) | `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/index.ts`, `schemas.ts`, `tilesets.ts` (+ referências de consumo em `apps/server/src/modules/**` e `apps/web/src/**`) | 🟢 |
| 12 | `interface-web/` | `requirements.md`, `design.md`, `tasks.md`, `questions.md` (4) | `apps/web/index.html`, `vite.config.ts`, `package.json`, `tsconfig.json`, `src/main.tsx`, `src/index.css`, `src/App.tsx`, `src/api/client.ts`, `src/api/socket.ts`, `src/utils/draftStorage.ts`, `src/pages/CampaignsPage.tsx`, `src/pages/CampaignPrepPage.tsx` | 🟢 |
| 13 | `interface-web/editor-cenarios-2d/` | `requirements.md`, `design.md`, `tasks.md` (3) | `apps/web/src/components/PixelMapCanvas.tsx`, `ScenarioEditorCanvas.tsx`, `CampaignPrepPage.tsx`, `api/client.ts`, `src/index.css`, `packages/shared/src/tilesets.ts`, `schemas.ts`, `draftStorage.ts` (não importado) | 🟢 |
| 14 | `interface-web/painel-ao-vivo/` | `requirements.md`, `design.md`, `tasks.md` (3) | `apps/web/src/pages/LiveSessionPage.tsx`, `api/socket.ts`, `api/client.ts`, `App.tsx`, `PixelMapCanvas.tsx`, `packages/shared/src/schemas.ts`, `apps/server/src/modules/sessions/session.gateway.ts` | 🟢 |

### 3.2 Artefatos Globais do Redator e Rastreabilidade Transversal

| Artefato Global (`_reversa_sdd/...`) | Escopo Coberto | Estado no Momento da Geração | Confiança |
|---|---|---|---|
| `traceability/code-spec-matrix.md` | Mapeamento bidirecional completo de todos os 54 arquivos do legado × 14 units SDD | Gerado neste arquivo | 🟢 |
| `traceability/spec-impact-matrix.md` | Matriz de impacto entre specs greenfield, módulos do código e requisitos RF/RN (Arquiteto) | Presente em `_reversa_sdd/traceability/` | 🟢 |
| `openapi/master-api.yaml` | Especificação OpenAPI 3.1.0 consolidada das 24 operações HTTP em 19 paths (`/api/health`, `/uploads/{filename}`, `/api/uploads/scenario-image`, `campaigns`, `characters`, `scenarios`, `sessions`) | Gerado e validado em `_reversa_sdd/openapi/master-api.yaml` | 🟢 |
| `user-stories/preparacao-campanha.md` e `user-stories/sessao-ao-vivo.md` | 19 histórias de usuário transversais (`US-PREP-01..09`, `US-LIVE-01..10`) com critérios Gherkin e rastreabilidade às 14 units | Gerados em `_reversa_sdd/user-stories/` | 🟢 |

---

## 4. Arquivos sem Unit Correspondente (`n/a`) e Candidatos a Análise Adicional

Dos **54 arquivos** inventariados, **11 foram classificados como `n/a`** por não pertencerem a uma unit funcional específica. A tabela abaixo justifica cada classificação e aponta os 2 candidatos que merecem atenção técnica operacional. 🟢

| Arquivo | Categoria | Justificativa de `n/a` | Candidato a Análise / Ação? |
|---|---|---|---|
| `apps/server/tsconfig.json` | Config TS | Configuração mínima de compilação do servidor (`rootDir: "src"`, `outDir: "dist"`), sem regra de negócio. | **Sim (atenção técnica):** `"include": ["src"]` deixa `apps/server/tests/*.test.ts` fora de `npm run typecheck`, permitindo regressões de tipagem nos testes sem falhar no typecheck. 🟢 |
| `package.json` (raiz) | Orquestração monorepo | Define `workspaces` (`packages/*`, `apps/*`) e scripts encadeados (`dev`, `build`, `start`, `test`, `typecheck`), já cobertos em `adrs/001-monorepo-npm-workspaces.md`, `inventory.md` e `dependencies.md`. | **Sim (pipeline/CI):** o script `test` executa apenas `build` de `shared` + testes de `server`; não há testes para `web` nem `shared`, e não existe workflow de CI/CD no repositório. 🟢 |
| `tsconfig.base.json` | Config TS base | Opções de compilação herdadas pelos 3 workspaces (`ES2022`, `strict`, `NodeNext`, etc.). | Não — infraestrutura padrão. 🟢 |
| `package-lock.json` | Lockfile | Árvore de dependências resolvidas gerada pelo npm (4.760 linhas). | Não — artefato gerado; versões principais já inventariadas em `dependencies.md`. 🟢 |
| `.gitignore` | Config Git | Exclusão de `node_modules`, `dist`, `data/`, `.env`. | Não — infraestrutura padrão. 🟢 |
| `README.md` | Documentação | Instruções de setup e uso local do projeto. | Não — documentação auxiliar (verificar consistência se `AUTH_MODE` ou rotas de jogador evoluírem). 🟡 |
| `AGENTS.md` | Governança IA | Contrato de comportamento e proteção do projeto legado pelo framework Reversa. | Não — metadado de processo, fora do domínio do software. 🟢 |
| `CLAUDE.md` | Governança IA | Instruções do ambiente Claude/Reversa. | Não — metadado de processo, fora do domínio do software. 🟢 |
| `data/rpg-game.db` | Runtime SQLite | Banco de dados local gerado em tempo de execução (ignorado pelo Git). | Não — o esquema é coberto por `001_initial_schema.sql` em `nucleo-servidor/` e `erd-complete.md`. 🟢 |
| `data/rpg-game.db-shm` | Runtime SQLite | Memória compartilhada temporária do modo WAL (ignorado pelo Git). | Não — artefato transitório de runtime. 🟢 |
| `data/rpg-game.db-wal` | Runtime SQLite | Log write-ahead temporário do modo WAL (ignorado pelo Git). | Não — artefato transitório de runtime. 🟢 |

---

## 5. Lacunas de Cobertura de Testes

O projeto utiliza exclusivamente `node:test` + `tsx` (`apps/server/package.json`) e **não possui ferramenta de medição de cobertura (c8/istanbul/v8 coverage)** configurada. 🟢 Existem apenas **3 arquivos de teste**, cada um contendo **1 único caso `test()` monolítico** (total de **452 linhas**), todos concentrados em `apps/server/tests/`. 🟢

### 5.1 Panorama por Workspace

| Workspace | Arquivos de Código-Fonte | Linhas de Código | Arquivos de Teste | Casos `test()` | Situação |
|---|---:|---:|---:|---:|---|
| `apps/web` | 12 | 2.835 | **0** | **0** | 🔴 **0% de testes automatizados** |
| `packages/shared` | 3 | 477 | **0** | **0** | 🔴 **0% de testes automatizados** |
| `apps/server` | 18 | 2.702 | 3 | 3 | 🟡 **Cobertura parcial** (apenas fluxos felizes principais + poucos erros) |
| **Total** | **33** | **6.014** | **3** | **3** | 🔴 **Lacuna crítica de garantia de qualidade** |

### 5.2 Lacunas em `apps/web` (0 testes — 12 arquivos / 2.835 linhas) 🔴

- **Sem testes unitários, de componentes ou E2E de browser:** não há Vitest, Jest, Testing Library ou Playwright configurados em `apps/web/package.json`. 🟢
- **`api/client.ts` (197 linhas) e `utils/draftStorage.ts` (25 linhas):** nenhum teste de timeout via `AbortController` (5 s / 15 s), mapeamento de `ApiError`, upload `FormData`, nem persistência/limpeza de rascunhos `rpg_draft:` em `localStorage`. 🔴
- **`CampaignsPage.tsx` (458 linhas) e `CampaignPrepPage.tsx` (769 linhas):** nenhum teste de wizard em 2 etapas, validações de formulário, reordenação de marcos, edição/exclusão de fichas e cenários, nem recuperação de rascunho após falha. 🔴
- **`PixelMapCanvas.tsx` (239 linhas) e `ScenarioEditorCanvas.tsx` (473 linhas):** nenhum teste de conversão de coordenadas de clique/arraste, ferramentas de pintura (`tile`, `obstacle`, `spawn`, `dynamic`), redimensionamento destrutivo (`6..40 × 6..30`) nem pré-validação de upload de 5 MB. 🔴
- **`LiveSessionPage.tsx` (590 linhas) e `api/socket.ts` (13 linhas):** nenhum teste de reconexão Socket.IO, heartbeat a cada 3 s, exibição do banner de desconexão, alternância de modos/permissões, inserção/movimento de NPCs ou encerramento remoto (`session:closed`). 🔴

### 5.3 Lacunas em `packages/shared` (0 testes — 3 arquivos / 477 linhas) 🔴

- **`schemas.ts` (376 linhas):** nenhum teste unitário validando fronteiras exatas dos 23 schemas Zod (tamanhos mínimos/máximos, `.trim()`, valores default perigosos em `PATCH` como ACH-06, enums de dados/modos/atmosferas e coerência de `CreateScenarioSchema`/`UpdateScenarioSchema`). 🔴
- **`tilesets.ts` (99 linhas):** nenhum teste garantindo integridade de `TILESET_THEMES`, flags `solid` usadas na colisão do `SessionEngine`, `SPRITE_CATALOG`, `DYNAMIC_ELEMENT_ICONS` e dimensões retornadas por `createEmptyGroundGrid`. 🔴

### 5.4 Lacunas nos Testes Existentes de `apps/server/tests/` (3 arquivos / 452 linhas) 🟡

Embora os 3 arquivos cubram o fluxo ponta a ponta principal do Mestre, permanecem **sem cobertura automatizada** os seguintes comportamentos confirmados no código do servidor:

1. **Rotas HTTP sem teste em `master-api.test.ts` (215 linhas):**
   - `GET /api/health` (`app.ts`). 🟢
   - `DELETE /campaigns/:id/milestones/:mid` e validações de erro em `PUT .../milestones/reorder` (IDs de outra campanha / array vazio). 🟢
   - `PATCH` e `DELETE` de cenários (`scenario.routes.ts`) e impacto sobre `campaigns.current_scenario_id` / `live_sessions.active_scenario_id`. 🟢
   - `PATCH` e `DELETE` de personagens (`character.routes.ts`), além do broadcast `onCharacterChanged` durante sessão ativa. 🟢
   - `POST /sessions/:sid/participants` e `POST /sessions/:sid/participants/:pid/release` (`session.routes.ts`), incluindo limite máximo de 8 participantes e comportamento de ficha já vinculada. 🟢
   - Rejeição `413 PAYLOAD_TOO_LARGE` (> 5 MB) e rejeição de arquivo com MIME válido (`image/png`) mas magic bytes forjados em `POST /uploads/scenario-image` (`asset-storage.ts`, `errors.ts`). 🟢
   - Isolamento multi-Mestre (`requireOwned` → `404 NOT_FOUND` entre dois usuários distintos) e modo `AUTH_MODE=credentials` (`master-identity.ts`). 🟢
   - Retorno `404` / `400` / `409` em rotas inexistentes ou estados inválidos (ex.: tentar abrir segunda sessão ou encerrar sessão já fechada). 🟢

2. **Comportamentos do motor sem teste em `session-engine.test.ts` (129 linhas):**
   - `updateDynamicScene` (troca de atmosfera, alternância de visibilidade de elementos dinâmicos, adição/remoção de NPCs). 🟢
   - Limite de 8 participantes em `joinParticipant`, duplicidade de personagem e `releaseParticipant`. 🟢
   - Colisão com **tile sólido do tileset** (`TILESET_THEMES[*].tiles[*].solid === true`) e movimento fora dos limites da grade (testado apenas obstáculo explícito em `layers.obstacles` e célula ocupada). 🟢
   - Transição para `FREE_EXPLORATION`, reabertura/reconexão de Mestre (`setMasterConnected(true)`) e geração de snapshot ao encerrar sessão (`closeSession`). 🟢
   - Tipos de dado além de `D20` (`D4`, `D6`, `D8`, `D10`, `D12`) e verificação de auditoria em `session_events`. 🟢

3. **Eventos e segurança sem teste em `realtime-session.test.ts` (108 linhas):**
   - Papel `PLAYER` no handshake Socket.IO e execução real dos eventos `player:move` e `player:roll_dice` via WebSocket (incluindo emissão de `session:dice_rolled` e `session:error`). 🟢
   - Comandos do Mestre via WebSocket: `master:set_player_permissions`, `master:change_scenario`, `master:update_dynamic_scene`, `master:move_token` e renovação de timer via `master:heartbeat`. 🟢
   - Encerramento de sessão via REST propagando evento `session:closed` aos clientes conectados. 🟢
   - Testes de regressão de segurança para os achados de autorização/privacidade identificados na análise (`HOST_MASTER` sem validação criptográfica de token/sessão — ACH-01/ACH-02/ACH-15 documentados em `permissions.md` e `sessoes/questions.md`). 🔴
