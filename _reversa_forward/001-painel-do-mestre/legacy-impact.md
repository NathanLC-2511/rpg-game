# Legacy Impact: Painel e Fluxo do Mestre de Campanha

> Feature greenfield, sem legado pré-existente. Âncora: `prd.md` + specs SDD (`_reversa_sdd/sdd/*.md`).
> Identificador: `001-painel-do-mestre`
> Data: `2026-12-03`
> Política de edição do legado no momento da execução: `allowLegacyEdits: true`, `allowedPaths: []` (liberação irrestrita do projeto pelo usuário).

## Mapa de arquivos criados × componentes das specs SDD

| Arquivo afetado | Componente | Tipo | Severidade | Justificativa |
|---|---|---|---|---|
| `package.json`, `tsconfig.base.json`, `.env.example`, `.gitignore`, `README.md` | Fundação do Projeto (`prd.md`) | `componente-novo` | LOW | Monorepo npm workspaces configurável por variáveis de ambiente para execução local e deploy web |
| `packages/shared/src/schemas.ts`, `packages/shared/src/tilesets.ts`, `packages/shared/src/index.ts` | Contratos Compartilhados (`campaign-character-management`, `realtime-session-turn-control`, `shared-tabletop-2d`) | `componente-novo` | MEDIUM | Tipos TypeScript, schemas Zod compartilhados e catálogo inicial de tilesets/sprites pixel art |
| `apps/server/src/config/env.ts`, `apps/server/src/db/database.ts`, `apps/server/src/db/migrations/001_initial_schema.sql` | Persistência Base (`campaign-character-management`, `realtime-session-turn-control`) | `componente-novo` | HIGH | Esquema SQLite inicial (WAL) com 9 tabelas, índices e usuário mestre local padrão (`local-master-1`) |
| `apps/server/src/middleware/master-identity.ts`, `apps/server/src/storage/asset-storage.ts`, `apps/server/src/utils/errors.ts`, `apps/server/src/utils/logger.ts` | Infraestrutura do Servidor (`campaign-character-management`, `realtime-session-turn-control`) | `componente-novo` | MEDIUM | Identidade do mestre (`AUTH_MODE=local` preparado para credenciais), `AssetStorage` ≤ 5 MB e logs estruturados |
| `apps/server/src/modules/campaigns/campaign.repository.ts`, `apps/server/src/modules/campaigns/campaign.routes.ts` | `campaign-character-management` + `ai-story-scenario-assistant` (memória) | `componente-novo` | HIGH | CRUD isolado de campanhas, marcos ordenados, snapshot de retomada, Bíblia da Campanha e `GET /context` |
| `apps/server/src/modules/scenarios/scenario.repository.ts`, `apps/server/src/modules/scenarios/scenario.routes.ts` | `ai-story-scenario-assistant` (`Scenario2D`) + `shared-tabletop-2d` | `componente-novo` | HIGH | Cenários 2D híbridos (`tilemap` + `image_grid`) e upload validado de imagens de fundo |
| `apps/server/src/modules/characters/character.repository.ts`, `apps/server/src/modules/characters/character.routes.ts` | `campaign-character-management` | `componente-novo` | MEDIUM | CRUD e ajustes de atributos/posição de personagens com precedência do mestre |
| `apps/server/src/modules/sessions/session-engine.ts`, `apps/server/src/modules/sessions/session.routes.ts`, `apps/server/src/modules/sessions/session.gateway.ts` | `realtime-session-turn-control` | `componente-novo` | HIGH | Motor autoritativo de sessões, código de 6 chars, máquina de estados de turno, colisões, `crypto.randomInt`, heartbeat de 10 s e isolamento de notas privadas |
| `apps/server/src/app.ts`, `apps/server/src/index.ts` | Servidor Unificado (`realtime-session-turn-control`) | `componente-novo` | MEDIUM | Servidor único Express + Socket.IO servindo `/api`, `/uploads`, `/session` e frontend estático |
| `apps/server/tests/master-api.test.ts`, `apps/server/tests/session-engine.test.ts`, `apps/server/tests/realtime-session.test.ts` | Verificação Automatizada | `componente-novo` | MEDIUM | Testes de integração HTTP, unitários do motor de turnos e integração Socket.IO com auto-lock |
| `apps/web/src/api/client.ts`, `apps/web/src/api/socket.ts`, `apps/web/src/utils/draftStorage.ts`, `apps/web/src/App.tsx`, `apps/web/src/main.tsx` | Base do Painel Web do Mestre | `componente-novo` | MEDIUM | Cliente HTTP com timeout 5 s, socket do mestre e persistência local de rascunhos |
| `apps/web/src/pages/CampaignsPage.tsx`, `apps/web/src/pages/CampaignPrepPage.tsx` | `campaign-character-management` | `componente-novo` | HIGH | Listagem/wizard guiado de campanhas, gestão de marcos, Bíblia da Campanha, personagens e salvamento com timestamp |
| `apps/web/src/components/PixelMapCanvas.tsx`, `apps/web/src/components/ScenarioEditorCanvas.tsx` | `shared-tabletop-2d` (editor/preview) | `componente-novo` | HIGH | Canvas 2D pixel art (`imageSmoothingEnabled = false`) e editor híbrido de grade/imagem personalizada |
| `apps/web/src/pages/LiveSessionPage.tsx` | `realtime-session-turn-control` | `componente-novo` | HIGH | Painel ao vivo do mestre com controles de 1 clique, troca dinâmica de cenário, elementos reveláveis, NPCs e encerramento com snapshot |

## Diff conceitual por componente

- **`campaign-character-management`:** Materializado do zero com isolamento por `owner_id`, wizard guiado de 2 etapas (máx. 3 campos obrigatórios), gestão ordenada de marcos obrigatórios, snapshots de retomada e ajustes de personagens com precedência do mestre.
- **`ai-story-scenario-assistant` (preparo):** Materializada a persistência da `CampaignMemory` ("Bíblia da Campanha" + notas privadas) e o contrato `GET /api/campaigns/:id/context`, deixando a invocação da API de IA em nuvem para a feature `002`.
- **`shared-tabletop-2d` (editor e contrato):** Criado o renderizador pixel art `PixelMapCanvas` com suporte híbrido (`tilemap` e `image_grid`) e publicado o evento `session:state` estritamente público para consumo pela futura tela da Mesa Compartilhada.
- **`realtime-session-turn-control`:** Implementado o `SessionEngine` autoritativo e gateway Socket.IO `/session` com início obrigatório em `LOCKED_NARRATION`, alternância para `PLAYER_TURN` / `FREE_EXPLORATION`, permissões granulares, rolagem segura no servidor e trava automática em queda do mestre (> 10 s).

## Preservadas

> Feature greenfield, sem legado pré-existente. Nenhuma regra 🟢 de sistema legado a preservar nesta entrega inicial.

## Modificadas

> Feature greenfield, sem legado pré-existente. Nenhuma regra 🟢 de sistema legado modificada nesta entrega inicial.
