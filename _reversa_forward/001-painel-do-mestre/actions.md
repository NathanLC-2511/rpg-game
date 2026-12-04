# Actions: Painel e Fluxo do Mestre de Campanha

> Identificador: `001-painel-do-mestre`
> Data: `2026-12-03`
> Roadmap: `_reversa_forward/001-painel-do-mestre/roadmap.md`

## Resumo

| Métrica | Valor |
|---------|-------|
| Total de ações | 20 |
| Paralelizáveis (`[//]`) | 14 |
| Maior cadeia de dependência | 11 |

## Fase 1, Preparação

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T001 | Criar estrutura do monorepo npm workspaces com scripts `dev`, `build`, `start`, `test`, `.env.example`, `.gitignore` e `tsconfig.base.json` | - | - | `package.json` | 🟡 | [X] |
| [//] T002 | Criar pacote compartilhado `packages/shared` com tipos TypeScript, schemas Zod (campanhas, marcos, memória, cenários híbridos, personagens, sessão) e catálogo pixel art base | T001 | `[//]` | `packages/shared/src/index.ts` | 🟡 | [X] |
| [//] T003 | Configurar backend `apps/server` com leitura de variáveis de ambiente, conexão SQLite (`node:sqlite` em modo WAL), runner de migrações e `001_initial_schema.sql` com seed `local-master-1` | T001 | `[//]` | `apps/server/src/db/migrations/001_initial_schema.sql` | 🟡 | [X] |
| [//] T004 | Configurar frontend `apps/web` com React, Vite, Tailwind CSS e cliente base HTTP/Socket.IO tipado | T001 | `[//]` | `apps/web/package.json` | 🟡 | [X] |

## Fase 2, Testes

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| [//] T005 | Criar testes de integração da API HTTP cobrindo CRUD isolado de campanhas, marcos, snapshot, memória/contexto e validação de upload de cenários (MIME e limite de 5 MB) | T002, T003 | `[//]` | `apps/server/tests/master-api.test.ts` | 🟡 | [X] |
| [//] T006 | Criar testes unitários do `SessionEngine` cobrindo estados `LOCKED_NARRATION`, `PLAYER_TURN`, `FREE_EXPLORATION`, rejeição `ACTION_LOCKED`, colisões, `crypto.randomInt` e filtro público sem notas privadas | T002, T003 | `[//]` | `apps/server/tests/session-engine.test.ts` | 🟡 | [X] |
| [//] T007 | Criar testes de integração Socket.IO cobrindo broadcast de turnos/cenários, isolamento da sala privada do mestre e trava automática após timeout de heartbeat de 10 s | T002, T003 | `[//]` | `apps/server/tests/realtime-session.test.ts` | 🟡 | [X] |

## Fase 3, Núcleo

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| [//] T008 | Implementar middlewares `resolveMasterIdentity` (`AUTH_MODE=local` preparado para credenciais), tratamento padronizado de erros e `AssetStorage` local com validação de imagem ≤ 5 MB | T003 | `[//]` | `apps/server/src/middleware/master-identity.ts` | 🟡 | [X] |
| [//] T009 | Implementar repositório e rotas HTTP de Campanhas, Marcos Obrigatórios (CRUD + reordenação transacional), Memória Narrativa, Snapshot e `GET /api/campaigns/:id/context` | T002, T003, T008 | `[//]` | `apps/server/src/modules/campaigns/campaign.routes.ts` | 🟡 | [X] |
| [//] T010 | Implementar repositório e rotas HTTP de Cenários 2D Híbridos (`tilemap` e `image_grid`) e endpoint `POST /api/uploads/scenario-image` | T002, T003, T008 | `[//]` | `apps/server/src/modules/scenarios/scenario.routes.ts` | 🟡 | [X] |
| [//] T011 | Implementar repositório e rotas HTTP de Personagens da Campanha com precedência de edição do mestre | T002, T003, T008 | `[//]` | `apps/server/src/modules/characters/character.routes.ts` | 🟡 | [X] |
| T012 | Implementar `SessionEngine` autoritativo com código único de 6 caracteres, máquina de estados de turnos, permissões granulares, validação de movimento/colisão, rolagens `crypto.randomInt`, `toPublicSessionState` e log `session_events` | T002, T003, T009, T010, T011 | - | `apps/server/src/modules/sessions/session-engine.ts` | 🟡 | [X] |
| T013 | Implementar rotas HTTP de ciclo de vida da sessão (`start`, `close` com snapshot, `release` de participante) e gateway Socket.IO `/session` com heartbeat de 10 s e reconexão full-sync | T012 | - | `apps/server/src/modules/sessions/session.gateway.ts` | 🟡 | [X] |

## Fase 4, Integração

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T014 | Montar servidor unificado Express + Socket.IO em porta única servindo `/api`, `/uploads`, namespace `/session`, build estático de `apps/web` e detecção de endereço local na rede Wi-Fi | T009, T010, T011, T013 | - | `apps/server/src/index.ts` | 🟡 | [X] |
| [//] T015 | Implementar página inicial de Campanhas (ativas/arquivadas) e assistente guiado de criação/edição (máximo 3 campos obrigatórios por etapa, validação inline e fallback de rascunho local) | T002, T004, T014 | `[//]` | `apps/web/src/pages/CampaignsPage.tsx` | 🟡 | [X] |
| [//] T016 | Implementar página de Preparação da Campanha com abas de Marcos Obrigatórios (CRUD, reordenação e conclusão), Bíblia da Campanha (lore e notas privadas), Personagens e botão "Salvar Progresso" com timestamp | T002, T004, T014 | `[//]` | `apps/web/src/pages/CampaignPrepPage.tsx` | 🟡 | [X] |
| [//] T017 | Implementar Editor Híbrido de Cenários 2D em Pixel Art com HTML5 Canvas 2D (`imageSmoothingEnabled = false`) suportando grade de tilesets, upload de imagem de fundo ≤ 5 MB, obstáculos, pontos de entrada e elementos reveláveis | T002, T004, T014 | `[//]` | `apps/web/src/components/ScenarioEditorCanvas.tsx` | 🟡 | [X] |
| T018 | Implementar Painel Ao Vivo da Sessão do Mestre conectado via Socket.IO com código/link de convite, botões de 1 clique para modos de turno, permissões e pedido de dado por jogador, troca dinâmica de cenário/elementos/NPCs, preview 2D e "Salvar e Encerrar Sessão" | T014, T016, T017 | - | `apps/web/src/pages/LiveSessionPage.tsx` | 🟡 | [X] |

## Fase 5, Polimento

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| [//] T019 | Implementar logs estruturados de salvamentos e eventos críticos da sessão no servidor e avisos claros de reconexão/fallback local em português na interface do mestre | T014, T018 | `[//]` | `apps/server/src/utils/logger.ts` | 🟡 | [X] |
| T020 | Executar build unificado (`npm run build`), validar 100% da suíte `npm test` e documentar inicialização rápida em `README.md` alinhada ao `onboarding.md` | T005, T006, T007, T015, T018, T019 | - | `README.md` | 🟡 | [X] |

## Notas de execução

> Reservado para `/reversa-coding` registrar avisos ou observações durante a execução.

## Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-03 | Versão inicial gerada por `/reversa-to-do` (20 ações atômicas em 5 fases) | reversa |
