# Inventário do Projeto — RPG Game

> Gerado pelo Scout em 2026-12-04. Escala de confiança: 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA.

## 1. Visão geral

Monorepo npm workspaces (`packages/*`, `apps/*`), TypeScript ESM, Node.js ≥ 24 (README). Sistema web de RPG 2D em pixel art: painel do Mestre, cenários híbridos (tilemap + imagem), sessão em tempo real (Socket.IO) e persistência SQLite nativa (`node:sqlite`, WAL). 🟢

Origem: projeto greenfield gerado pelo ciclo `reversa-new` + `reversa-forward` (feature `001-painel-do-mestre`). Único commit: `5b7ba35 feat: initial setup and master panel`. 🟢

## 2. Estrutura de pastas (sem `node_modules`, `dist`, `.git`, `.reversa`, `_reversa_*`)

```
.
├── package.json / tsconfig.base.json / .env.example / README.md
├── data/                      # SQLite runtime (rpg-game.db, -wal, -shm), ignorado pelo git
├── packages/shared/src/       # index.ts, schemas.ts (376 l), tilesets.ts
├── apps/server/
│   ├── src/{index,app}.ts
│   ├── src/config/env.ts
│   ├── src/db/{database.ts, migrations/001_initial_schema.sql}
│   ├── src/middleware/master-identity.ts
│   ├── src/storage/asset-storage.ts
│   ├── src/utils/{errors,logger}.ts
│   ├── src/modules/{campaigns,characters,scenarios,sessions}/
│   └── tests/{master-api,session-engine,realtime-session}.test.ts
└── apps/web/
    ├── index.html, vite.config.ts
    └── src/{main,App}.tsx, api/{client,socket}.ts,
        pages/{CampaignsPage,CampaignPrepPage,LiveSessionPage}.tsx,
        components/{PixelMapCanvas,ScenarioEditorCanvas}.tsx, utils/draftStorage.ts
```

## 3. Linguagens (contagem de arquivos de código-fonte)

| Linguagem | Arquivos | Observação |
|---|---|---|
| TypeScript (`.ts`) | 30 | server + shared + testes + web api |
| TSX (`.tsx`) | 7 | React |
| SQL | 1 | `001_initial_schema.sql` |

Total ≈ 6.440 linhas em `.ts/.tsx/.sql`. Maiores: `session-engine.ts` (753), `CampaignPrepPage.tsx` (769), `LiveSessionPage.tsx` (590), `ScenarioEditorCanvas.tsx` (473), `CampaignsPage.tsx` (458). 🟢

## 4. Tecnologias

- **Backend:** Express 5, Socket.IO 4, Zod, Multer, `node:sqlite`. 🟢
- **Frontend:** React 19, Vite 6, Tailwind CSS 4 (`@tailwindcss/vite`), lucide-react, Canvas 2D (`imageSmoothingEnabled=false`). 🟢
- **Compartilhado:** `@rpg-game/shared` (schemas Zod + catálogo de tilesets), compilado para `dist/`. 🟢
- **Gerenciador de pacotes:** npm (`package-lock.json`). 🟢

Detalhes de versões em [dependencies.md](dependencies.md).

## 5. Pontos de entrada

| Entrada | Arquivo | Papel |
|---|---|---|
| Servidor | `apps/server/src/index.ts` → `createServerApp()` em `app.ts` | HTTP + Socket.IO + estáticos + SPA fallback |
| Frontend | `apps/web/index.html` → `src/main.tsx` → `App.tsx` | Navegação por estado (`campaigns` / `prep` / `live`), sem router |
| Testes | `apps/server/tests/*.test.ts` | `node --import tsx --test` |

### Rotas HTTP (`/api`) 🟢
- `GET /api/health`
- **campaigns:** `GET/POST /campaigns`, `GET/PATCH /campaigns/:id`, `POST /campaigns/:id/snapshot`, `PUT /campaigns/:id/memory`, `GET /campaigns/:id/context`, `POST /campaigns/:id/milestones`, `PUT .../milestones/reorder`, `PATCH/DELETE .../milestones/:mid`
- **scenarios:** `POST /uploads/scenario-image`, `POST /campaigns/:id/scenarios`, `PATCH/DELETE .../scenarios/:sid`
- **characters:** `POST /campaigns/:id/characters`, `PATCH/DELETE .../characters/:cid`
- **sessions:** `POST /campaigns/:id/sessions`, `POST /sessions/:sid/close`, `POST /sessions/:sid/participants`, `POST /sessions/:sid/participants/:pid/release`
- Estáticos: `/uploads` (cabeçalhos `nosniff`, cache 1 dia), SPA fallback para o restante.

### Eventos Socket.IO (gateway `session.gateway.ts`) 🟢
- Cliente→servidor: `master:set_control_mode`, `master:set_player_permissions`, `master:change_scenario`, `master:update_dynamic_scene`, `master:move_token`, `master:heartbeat`, `player:move`, `player:roll_dice`
- Servidor→cliente: `session:state`, `session:master_status`, `session:dice_rolled`, `session:error`
- Salas separadas pública/mestre (isolamento de notas privadas). 🟡 (detalhe a confirmar pelo Arqueólogo)

## 6. Configuração

`.env.example` (`.env` existe localmente, não lido): `PORT`, `HOST`, `AUTH_MODE` (`local`|`credentials`), `DATA_DIR`, `UPLOAD_DIR`, `PUBLIC_BASE_URL`, `MASTER_HEARTBEAT_TIMEOUT_MS`, `AI_PROVIDER`, `AI_API_KEY` (reservadas à Feature 002). 🟢

## 7. Scripts (`package.json` raiz)

`dev` (concurrently server+web), `build` (shared → web → server), `start`, `test` (build shared + testes do server), `typecheck`. 🟢

## 8. CI/CD e containers

Nenhum `.github/workflows`, Jenkinsfile, `.gitlab-ci.yml`, Dockerfile ou docker-compose. 🟢

## 9. Banco de dados (superficial — Data Master detalha)

- `apps/server/src/db/migrations/001_initial_schema.sql`, aplicado por `db/database.ts` (controle via `schema_migrations`).
- Tabelas: `schema_migrations`, `users`, `campaigns`, `story_milestones`, `campaign_memory`, `scenarios_2d`, `characters`, `live_sessions`, `session_participants`, `session_events`.
- Arquivo de runtime: `data/rpg-game.db` (+ wal/shm), fora do git.

## 10. Testes

- Framework: `node:test` (runner nativo) + `tsx`; `socket.io-client` para teste realtime. 🟢
- 3 arquivos (452 linhas): API HTTP do Mestre, `SessionEngine`, Socket.IO realtime.
- **Sem testes no frontend** (`apps/web`) nem no `packages/shared`. Sem cobertura medida. 🟢

## 11. Integrações externas

Nenhuma ativa. IA (`AI_PROVIDER`/`AI_API_KEY`) apenas reservada para a Feature 002. 🟢

## 12. Artefatos do Reversa pré-existentes

`_reversa_sdd/{ideation,newproject-brief,personas,prd}.md`, `_reversa_sdd/sdd/*.md` (5 specs greenfield), `_reversa_sdd/addenda/001-painel-do-mestre.md` e `_reversa_forward/001-painel-do-mestre/`. Foram gerados antes do código; a extração deve **verificar o código real contra eles** e marcar divergências. 🟡

## 13. Módulos identificados

`campaigns`, `characters`, `scenarios`, `sessions`, `server-core` (app, config, db, middleware, storage, utils), `shared` (schemas/tilesets), `web` (pages, components, api).
