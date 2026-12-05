# Perguntas para Validação — RPG Game

> Gerado pelo Revisor em 2026-12-04 (nível `completo`, consolidando e deduplicando todas as lacunas 🔴 das 14 units SDD e dos artefatos globais).
> Responda diretamente no chat (modo `chat`) ou preenchendo os campos `**Resposta:**` abaixo.

---

## Bloco A — Segurança, Autenticação e Isolamento

### Pergunta 1

**Contexto:** `apps/server/src/modules/sessions/session.gateway.ts:101-135`, `apps/server/src/modules/sessions/session-engine.ts:722-725`, `apps/web/src/api/socket.ts:3-8` (`ACH-01`)
**Spec afetada:** [`_reversa_sdd/sessoes/requirements.md`], [`_reversa_sdd/sessoes/controle-de-turnos/design.md`], [`_reversa_sdd/campanhas/memoria-e-contexto-ia/requirements.md`], [`_reversa_sdd/contratos-compartilhados/design.md`], [`_reversa_sdd/interface-web/painel-ao-vivo/design.md`]
**Pergunta:** Qual mecanismo de autenticação deve proteger o handshake WebSocket do papel `HOST_MASTER` em `/session` (token efêmero de sessão retornado no `POST /campaigns/:id/sessions`, JWT/cookie HTTPOnly do Mestre, ou ambos dependendo de `AUTH_MODE`), e `sessionId` deve ser removido de `PublicSessionState`?
✅ Respondida
**Resposta:** Proteger o handshake `HOST_MASTER` por autenticação explícita (token efêmero de sessão do Mestre em modo `local`, e autenticação por cookie HTTPOnly/Secure/SameSite ou JWT Bearer validando posse da campanha em `credentials`, alinhado à Pergunta 4) e remover `sessionId` de `PublicSessionState` caso não seja necessário ao cliente público.

---

### Pergunta 2

**Contexto:** `apps/server/src/modules/sessions/session-engine.ts:707-731`, `packages/shared/src/schemas.ts:292-306`, `apps/web/src/components/PixelMapCanvas.tsx:121-122` (`ACH-02` / `ACH-15`)
**Spec afetada:** [`_reversa_sdd/sessoes/requirements.md`], [`_reversa_sdd/sessoes/tabuleiro-e-dados/requirements.md`], [`_reversa_sdd/cenarios/design.md`], [`_reversa_sdd/contratos-compartilhados/design.md`], [`_reversa_sdd/interface-web/editor-cenarios-2d/design.md`]
**Pergunta:** `SessionEngine.getPublicState()` deve filtrar no servidor todos os `activeScenario.layers.dynamicElements` com `visible: false`, omitir `spawnPoints` e filtrar `dynamicOverrides.npcs` com `visible: false`, mantendo o payload completo exclusivamente em `MasterSessionState`?
✅ Respondida
**Resposta:** Sim — filtrar no servidor `activeScenario.layers.dynamicElements` com `visible: false`, `spawnPoints` e `dynamicOverrides.npcs` invisíveis em `getPublicState()`, mantendo os dados completos apenas em `MasterSessionState`.

---

### Pergunta 3

**Contexto:** `apps/server/src/app.ts:63,75`, `apps/server/src/modules/sessions/session.routes.ts:40-53`, `apps/server/src/modules/sessions/session-engine.ts:256-268`, `apps/web/src/App.tsx:6-35` (`ACH-03` / `ACH-10` / `IR-01`)
**Spec afetada:** [`_reversa_sdd/sessoes/requirements.md`], [`_reversa_sdd/nucleo-servidor/requirements.md`], [`_reversa_sdd/interface-web/requirements.md`], [`_reversa_sdd/interface-web/painel-ao-vivo/requirements.md`], [`_reversa_sdd/openapi/master-api.yaml`]
**Pergunta:** (a) A entrada de jogadores deve expor endpoints públicos por `roomCode` fora de `masterAuth`, com as interfaces de **Jogador Mobile (`/join/:roomCode`)** e **Mesa Compartilhada (`TABLETOP_VIEW`)** incorporadas nesta mesma SPA `apps/web` (substituindo o simulador local)? (b) Se um personagem já está vinculado a outro dispositivo, a reentrada deve ser bloqueada até o Mestre acionar `releaseParticipant` para evitar sequestro do `playerToken`?
✅ Respondida
**Resposta:** (a) Sim — criar endpoints públicos por `roomCode` fora de `masterAuth`, incorporando as telas de Jogador Mobile (`/join/:roomCode`) e Mesa Compartilhada (`TABLETOP_VIEW`) na mesma SPA `apps/web` (substituindo o simulador). (b) Sim — bloquear reentrada em personagem já vinculado até `releaseParticipant` pelo Mestre.

---

### Pergunta 4

**Contexto:** `apps/server/src/config/env.ts:35-36`, `apps/server/src/middleware/master-identity.ts:30-38`, `apps/server/src/app.ts:29-31,40` (`ACH-13` / `ADR-007`)
**Spec afetada:** [`_reversa_sdd/nucleo-servidor/requirements.md`], [`_reversa_sdd/nucleo-servidor/design.md`], [`_reversa_sdd/nucleo-servidor/tasks.md`]
**Pergunta:** (a) Valores inválidos em `AUTH_MODE` devem falhar fechado abortando o boot (em vez de cair silenciosamente em `'local'`), e devemos adicionar variável `CORS_ORIGIN` (allowlist por ambiente) mantendo `*` apenas em dev/LAN? (b) Qual mecanismo deve implementar `AUTH_MODE=credentials` (JWT Bearer vs. cookie/sessão + `/api/auth/*`) e como migrar campanhas existentes de `local-master-1`?
✅ Respondida
**Resposta:** (a) Sim — falhar fechado em valores inválidos de `AUTH_MODE` e adicionar `CORS_ORIGIN` (allowlist por ambiente, mantendo `*` apenas em dev/LAN). (b) Preferir cookies `HTTPOnly`, `Secure` e `SameSite` com proteção CSRF para a aplicação web; permitir JWT Bearer de curta duração para clientes nativos ou integrações externas; migrar campanhas existentes via processo de associação de proprietário, sem manter `local-master-1` como credencial padrão.

---

### Pergunta 5

**Contexto:** `apps/server/src/utils/errors.ts:62-68`, `apps/server/src/db/database.ts:38-44` (`ACH-14`)
**Spec afetada:** [`_reversa_sdd/nucleo-servidor/requirements.md`], [`_reversa_sdd/nucleo-servidor/design.md`], [`_reversa_sdd/nucleo-servidor/contracts.md`]
**Pergunta:** (a) Em erros `500 INTERNAL_ERROR`, devemos retornar mensagem genérica ao cliente (ocultando `err.message` bruto de SQLite/filesystem) e emitir `logger.error` com stack trace no servidor? (b) Cada arquivo SQL em `runMigrations` deve rodar envolvido em transação (`BEGIN/COMMIT/ROLLBACK`) antes de novas migrations (`002_*.sql`)?
✅ Respondida
**Resposta:** (a) Sim — retornar mensagem genérica em HTTP `500` e logar detalhes/stack trace via `logger.error` no servidor. (b) Sim — executar cada arquivo SQL de `runMigrations` dentro de transação (`BEGIN/COMMIT/ROLLBACK`).

---

## Bloco B — Sessão Ao Vivo, Turnos e Dados

### Pergunta 6

**Contexto:** `apps/server/src/modules/sessions/session-engine.ts:246-256` (`IR-09`)
**Spec afetada:** [`_reversa_sdd/sessoes/requirements.md`], [`_reversa_sdd/sessoes/design.md`], [`_reversa_sdd/sessoes/tasks.md`]
**Pergunta:** Quando a sala já possui 8 participantes (`MAX_PLAYERS_PER_SESSION`), um personagem já vinculado deve poder reentrar via REST (invertendo a ordem das checagens) ou o bloqueio `409 ROOM_FULL` atual deve permanecer exigindo `releaseParticipant` pelo Mestre?
**Impacto:** Define a ordem das validações em `SessionEngine.joinParticipant()` e o fluxo de recuperação em mesa lotada.

✅ Respondida
**Resposta:** Permitir a reentrada de personagem já vinculado quando a solicitação apresentar um `playerToken` válido correspondente ao vínculo existente, realizando a verificação de identidade **antes** da validação do limite de 8 participantes (sem ocupar nova vaga). Não permitir que outro dispositivo assuma o personagem automaticamente; para transferir o vínculo, exigir `releaseParticipant` pelo Mestre.

---

### Pergunta 7

**Contexto:** `apps/server/src/modules/sessions/session-engine.ts:83,734`, `apps/server/src/modules/sessions/session.gateway.ts:78-97,224-227,270-276`, `apps/web/src/pages/LiveSessionPage.tsx:64-66` (`ADR-010`)
**Spec afetada:** [`_reversa_sdd/sessoes/controle-de-turnos/requirements.md`], [`_reversa_sdd/sessoes/controle-de-turnos/design.md`], [`_reversa_sdd/sessoes/controle-de-turnos/tasks.md`]
**Pergunta:** (a) Ao reiniciar o servidor com sessões `active` persistidas no SQLite, o sistema deve assumir `masterConnected = false` e forçar `LOCKED_NARRATION` (em vez do fallback atual `?? true`)? (b) O evento `master:heartbeat` (enviado a cada 3 s pelo painel web) deve alimentar um watchdog contínuo no servidor (acionando auto-lock também se a aba travar sem fechar o socket) ou permanecer baseado apenas no evento `disconnect`?
**Impacto:** Garante integridade do auto-lock após crash/restart do processo Node e em travamentos silenciosos do navegador do Mestre.

✅ Respondida
**Resposta:** (a) Sim — assumir `masterConnected = false` e forçar `LOCKED_NARRATION` após reinício do servidor com sessões `active` persistidas. (b) Sim — transformar `master:heartbeat` em watchdog contínuo no servidor para acionar auto-lock também em travamento de aba sem `disconnect`.

---

### Pergunta 8

**Contexto:** `apps/server/src/modules/sessions/session-engine.ts:599-628` (`ACH-11`)
**Spec afetada:** [`_reversa_sdd/sessoes/controle-de-turnos/requirements.md`], [`_reversa_sdd/sessoes/tabuleiro-e-dados/requirements.md`], [`_reversa_sdd/sessoes/tabuleiro-e-dados/tasks.md`]
**Pergunta:** Após um jogador concluir a rolagem do dado solicitado (`requested_dice`), o servidor deve limpar `requested_dice` automaticamente (e/ou revogar `can_roll_dice` quando em `LOCKED_NARRATION`) ou manter a permissão ativa para múltiplas rolagens do mesmo dado?
**Impacto:** Define a máquina de estados de testes de dado sob demanda, UX do controlador mobile e testes de `handlePlayerRollDice`.

✅ Respondida
**Resposta:** Sim — após rolagem bem-sucedida de um dado solicitado (`requested_dice`), limpar `requested_dice` automaticamente (e revogar `can_roll_dice` quando em `LOCKED_NARRATION`).

---

### Pergunta 9

**Contexto:** `packages/shared/src/schemas.ts:298,340`, `apps/server/src/modules/sessions/session-engine.ts:36,72,181-192,375-628,649`, `apps/server/src/modules/sessions/session.gateway.ts:111-151` (`ACH-12` / `DT-16`)
**Spec afetada:** [`_reversa_sdd/contratos-compartilhados/requirements.md`], [`_reversa_sdd/sessoes/requirements.md`], [`_reversa_sdd/sessoes/tabuleiro-e-dados/design.md`]
**Pergunta:** O status não utilizado `'paused'` deve ser removido dos contratos ou receber máquina de estados formal? Adicionalmente, todas as mutações/conexões WS em sessões `'closed'` (incluindo `closeSession` zerar `can_roll_dice`) e `startSession` em campanhas `'archived'` devem ser bloqueadas uniformemente?
**Impacto:** Elimina divergência entre tipos de `@rpg-game/shared` e runtime, e impede rolagens/mutações em sessões encerradas.

✅ Respondida
**Resposta:** (a) Remover `'paused'` dos contratos enquanto não existir funcionalidade definida para esse estado (caso seja necessário futuramente, criar máquina de estados explícita com transições e permissões bem definidas). (b) Sim — bloquear uniformemente todas as mutações e conexões WS em sessões `'closed'` (com `closeSession` zerando permissões) e impedir `startSession` em campanhas `'archived'`.

---

### Pergunta 10

**Contexto:** `apps/web/src/pages/LiveSessionPage.tsx:59-62,115-139,322-373,509-532` vs. `apps/server/src/modules/sessions/session.gateway.ts:117,153`
**Spec afetada:** [`_reversa_sdd/interface-web/painel-ao-vivo/requirements.md`], [`_reversa_sdd/interface-web/painel-ao-vivo/design.md`], [`_reversa_sdd/interface-web/painel-ao-vivo/tasks.md`]
**Pergunta:** (a) Ao receber `session:error` (`INVALID_HANDSHAKE`/`NOT_FOUND`), o Painel Ao Vivo deve exibir uma tela de erro com botão *"Voltar para Preparação"* ou redirecionar automaticamente com toast? (b) Quais controles já suportados pelo backend devem entrar na UI ao vivo: remover/ocultar NPC + escolher sprite (`npc-innkeeper`/`npc-guard`/`npc-monster`), toggle dedicado para revogar `canRollDice`, exibição de `loreSummary` e/ou marcar marcos concluídos ao vivo?
**Impacto:** Elimina loading infinito em erro de handshake e define o escopo de paridade funcional do Painel Ao Vivo com o backend.

✅ Respondida
**Resposta:** (a) Exibir tela de erro explícita na `LiveSessionPage`, tratando `INVALID_HANDSHAKE` e `NOT_FOUND` separadamente, encerrando o estado de loading, limpando conexões/listeners inválidos e oferecendo botão `"Voltar para Preparação"` (evitando redirecionamento automático). (b) Implementar os 4 controles respeitando permissões do Mestre e com feedback visual de sucesso/erro: (1) remover/ocultar NPCs e escolher sprites (`npc-innkeeper`, `npc-guard`, `npc-monster`); (2) toggle individual para revogar/conceder `canRollDice`; (3) exibir `loreSummary` restrito ao Mestre; (4) marcar marcos narrativos como concluídos diretamente durante a sessão.

---

## Bloco C — Campanhas, Personagens, Cenários, Mídia e IA

### Pergunta 11

**Contexto:** `apps/server/src/modules/campaigns/campaign.repository.ts:179-199`, `apps/server/src/modules/campaigns/campaign.routes.ts:70-92`, `apps/server/src/modules/sessions/session-engine.ts:634-645` (`ACH-05`)
**Spec afetada:** [`_reversa_sdd/campanhas/requirements.md`], [`_reversa_sdd/campanhas/design.md`], [`_reversa_sdd/campanhas/tasks.md`]
**Pergunta:** `campaigns.snapshot_json` deve suportar restauração efetiva de estado (sobrescrevendo marcos, memória, personagens e cenário de volta ao ponto salvo) ou foi concebido apenas como registro histórico/checkpoint do último salvamento?
**Impacto:** Define se será criado endpoint/UI de restauração (`POST /campaigns/:id/snapshot/restore`) e eventual histórico de múltiplos snapshots.

✅ Respondida
**Resposta:** Implementar restauração efetiva do snapshot, acionada explicitamente pelo Mestre (nunca automaticamente). Validar versão e estrutura antes de restaurar, executar a operação em transação e preservar o estado anterior para recuperação.

---

### Pergunta 12

**Contexto:** `apps/server/src/modules/campaigns/campaign.routes.ts:106-152`, `packages/shared/src/schemas.ts:42-45,344-376`, `.env.example:20-22` (Feature 002 — IA)
**Spec afetada:** [`_reversa_sdd/campanhas/memoria-e-contexto-ia/requirements.md`], [`_reversa_sdd/campanhas/memoria-e-contexto-ia/design.md`], [`_reversa_sdd/contratos-compartilhados/design.md`], [`_reversa_sdd/openapi/master-api.yaml`]
**Pergunta:** Ao ativar o provedor de IA em nuvem (Feature 002): (a) `memory.privateNotes` pode trafegar por padrão em `GET /api/campaigns/:campaignId/context` ou deve exigir opt-in/filtragem explícita? (b) `CampaignContextPayload` precisará de orçamento/sumarização de tokens e inclusão de `recentEvents` da sessão ao vivo?
**Impacto:** Define governança de privacidade das notas secretas do Mestre (RN-03 vs. RN-06) e evolução do DTO de contexto da IA.

✅ Respondida
**Resposta:** (a) Exigir opt-in explícito para enviar `memory.privateNotes` a provedores de IA em nuvem (não compartilhar informações privadas por padrão). (b) Implementar orçamento de tokens, sumarização automática e inclusão de `recentEvents` da sessão ao vivo no `CampaignContextPayload`.

---

### Pergunta 13

**Contexto:** `packages/shared/src/schemas.ts:83-134`, `apps/server/src/modules/scenarios/scenario.repository.ts:169`, `apps/server/src/modules/characters/character.repository.ts:119-121` (`ACH-06` / `IR-18`)
**Spec afetada:** [`_reversa_sdd/contratos-compartilhados/requirements.md`], [`_reversa_sdd/personagens/design.md`], [`_reversa_sdd/cenarios/design.md`], [`_reversa_sdd/openapi/master-api.yaml`]
**Pergunta:** Em `UpdateCharacterSchema` e `UpdateScenarioSchema`, os objetos aninhados `attributes` e `layers` devem passar a suportar `PATCH` parcial profundo sem `.default(...)` (preservando subcampos omitidos no banco) ou devem exigir envio integral do objeto aninhado no `PATCH`?
**Impacto:** Corrige sobrescrita silenciosa de atributos (`maxHp`, `strength` etc.) e camadas (`ground`/`obstacles`/`dynamicElements`) em atualizações parciais e evita quebra em futura migração para Zod 4.

✅ Respondida
**Resposta:** Implementar `PATCH` parcial profundo em `attributes` e `layers`, preservando os subcampos omitidos, removendo defaults que causem sobrescrita e validando o objeto final completo antes de salvar.

---

### Pergunta 14

**Contexto:** `packages/shared/src/schemas.ts:108-115,130-131`, `apps/server/src/modules/characters/character.repository.ts:91-92,135-136,152-161`, `apps/server/src/db/migrations/001_initial_schema.sql:79,90` (`IR-15` / `IR-17` / `ACH-08`)
**Spec afetada:** [`_reversa_sdd/personagens/requirements.md`], [`_reversa_sdd/personagens/design.md`], [`_reversa_sdd/personagens/tasks.md`]
**Pergunta:** (a) Excluir um personagem vinculado a participante de sessão ativa deve ser bloqueado enquanto a sessão estiver aberta ou continuar permitido (passando também a limpar `live_sessions.active_player_id` quando coincidir)? (b) O backend deve bloquear `hp > maxHp` (ou permitir HP temporário) e validar `(posX, posY)` contra o grid do cenário atual em vez de empilhar todos em `(1,1)`?
**Impacto:** Evita ponteiro órfão de turno ativo e define invariantes de validação em `CharacterRepository` e `@rpg-game/shared`.

✅ Respondida
**Resposta:** (a) Bloquear a exclusão de personagens vinculados a participantes de sessões abertas, permitindo apenas após desvinculação (`releaseParticipant`) ou encerramento da sessão. (b) Bloquear `hp > maxHp` no HP normal (mantendo HP temporário em campo separado, se aplicável) e validar `posX`/`posY` contra os limites do grid atual.

---

### Pergunta 15

**Contexto:** `apps/server/src/modules/scenarios/scenario.repository.ts:130-191`, `apps/server/src/modules/sessions/session-engine.ts:531-565,642-645,671-673`, `apps/server/src/app.ts:65` (`ACH-09`)
**Spec afetada:** [`_reversa_sdd/cenarios/requirements.md`], [`_reversa_sdd/cenarios/design.md`], [`_reversa_sdd/cenarios/tasks.md`]
**Pergunta:** Ao excluir ou editar um cenário em uso por uma sessão ativa (`live_sessions.active_scenario_id`), o sistema deve bloquear a exclusão, limpar `active_scenario_id` + notificar clientes via WebSocket (`onScenarioChanged`), ou manter o comportamento desacoplado atual?
**Impacto:** Evita referências órfãs em `live_sessions.active_scenario_id` (que hoje removem limites de grid na movimentação e podem regravar o ID excluído em `campaigns.current_scenario_id` no `closeSession`).

✅ Respondida
**Resposta:** Bloquear a exclusão de cenários utilizados por sessões abertas. Permitir edições controladas, notificando os clientes via WebSocket (`onScenarioChanged`) e revalidando/reposicionando posições caso o grid seja alterado.

---

### Pergunta 16

**Contexto:** `apps/server/src/storage/asset-storage.ts:20-66`, `apps/server/src/app.ts:52-60` (`DT-13`)
**Spec afetada:** [`_reversa_sdd/cenarios/upload-imagens/requirements.md`], [`_reversa_sdd/cenarios/upload-imagens/design.md`], [`_reversa_sdd/cenarios/upload-imagens/tasks.md`]
**Pergunta:** (a) Qual política adotar para limpeza de imagens órfãs e cota de disco em `UPLOAD_DIR` (`AssetStorage.delete` na exclusão/troca de cenário ou rotina de garbage collection)? (b) Em modo `credentials`, `GET /uploads/*` pode continuar público via UUID v4 não-adivinhável ou exigirá autenticação/URL assinada, e validação apenas por magic bytes (sem re-encode/remoção de EXIF) é suficiente?
**Impacto:** Define se `AssetStorage` ganha exclusão/rastreamento e requisitos de segurança de mídia (ex.: `sharp` ou URLs assinadas).

✅ Respondida
**Resposta:** (a) Combinar exclusão imediata de arquivos não utilizados (`AssetStorage.delete`, verificando referências antes de excluir) com garbage collection periódico e cotas de armazenamento. (b) Em modo `credentials`, exigir autenticação ou URLs assinadas para imagens privadas; implementar validação de formato e dimensões, reprocessamento das imagens e remoção de metadados EXIF (magic bytes isoladamente não são suficientes).

---

## Bloco D — Interface Web, UX e Qualidade/Testes

### Pergunta 17

**Contexto:** `apps/web/src/pages/CampaignPrepPage.tsx:83-85,105-109`, `apps/web/src/components/ScenarioEditorCanvas.tsx:73,134,188,193-202`, `apps/web/src/api/client.ts:52` (`IR-16` / `ADR-011`)
**Spec afetada:** [`_reversa_sdd/interface-web/requirements.md`], [`_reversa_sdd/interface-web/design.md`], [`_reversa_sdd/interface-web/editor-cenarios-2d/requirements.md`]
**Pergunta:** (a) Qual política de rascunhos locais deve vigorar: resolver conflito de `rpg_draft:memory:<id>` por timestamp ou banner de escolha, recuperar ou remover `rpg_draft:snapshot:<id>`, e implementar persistência real em `draftStorage` no `ScenarioEditorCanvas` (ou ajustar a mensagem de timeout em `client.ts:52`)? (b) O editor de cenários deve permitir configurar `layers.atmosphere` padrão e visibilidade inicial (`visible: true/false`) de elementos dinâmicos?
**Impacto:** Evita sobrescrita silenciosa de dados do servidor, remove código morto e alinha a promessa de UX de timeout ao comportamento real do editor.

✅ Respondida
**Resposta:** (a) Implementar resolução de conflitos de `memory:<id>` comparando timestamps e exibindo aviso para o usuário escolher entre versão local e versão do servidor; implementar recuperação de `snapshot:<id>` com opção explícita de restauração; implementar `draftStorage` real no `ScenarioEditorCanvas` e manter a mensagem de timeout somente quando os dados forem efetivamente preservados. (b) Sim — permitir configurar `layers.atmosphere` padrão e visibilidade inicial (`visible: true/false`) dos elementos dinâmicos no editor.

---

### Pergunta 18

**Contexto:** `apps/web/src/App.tsx:6-12`, `apps/web/src/api/client.ts:94-95`, `apps/web/src/pages/CampaignPrepPage.tsx:553-556`
**Spec afetada:** [`_reversa_sdd/interface-web/requirements.md`], [`_reversa_sdd/interface-web/tasks.md`], [`_reversa_sdd/interface-web/questions.md`]
**Pergunta:** (a) Devemos introduzir roteamento baseado em URL (ex.: React Router / History API com `/campaigns/:id`, `/sessions/:id`, `/join/:roomCode`) para preservar contexto ao dar F5, ou manter `ViewState` em estado React? (b) `masterApi.getContext` deve ficar apenas reservado para a Feature 002 ou ganhar visualização/exportação na aba Bíblia da Campanha?
**Impacto:** Define a estrutura de navegação da SPA, resiliência a F5 durante sessões ao vivo e superfície do cliente HTTP.

✅ Respondida
**Resposta:** (a) Implementar roteamento baseado em URL para `/campaigns/:id`, `/sessions/:id` e `/join/:roomCode`, preservando a campanha e a sessão após F5 e permitindo deep links. (b) Expor `masterApi.getContext` na aba Bíblia da Campanha permitindo visualizar e exportar o contexto, exclusivo do Mestre e respeitando permissões e privacidade de `privateNotes`.

---

### Pergunta 19

**Contexto:** `apps/web/package.json:6-11`, `packages/shared/package.json:14-17`, `apps/server/tests/*.test.ts` (`DT-11`)
**Spec afetada:** [`_reversa_sdd/traceability/code-spec-matrix.md`], [`_reversa_sdd/interface-web/tasks.md`], [`_reversa_sdd/contratos-compartilhados/tasks.md`]
**Pergunta:** Qual stack de testes automatizados e meta mínima de cobertura devemos adotar para `apps/web` (hoje 0 testes / 2.835 linhas) e `packages/shared` (0 testes / 477 linhas) — por exemplo, Vitest + React Testing Library (+ Playwright E2E) para `web` e `node:test`/Vitest para `shared`?
**Impacto:** Define dependências de dev, pipeline de testes do monorepo e critérios de aceite das tarefas `TT-*` antes das próximas evoluções.

✅ Respondida
**Resposta:** Adotar Vitest + React Testing Library para `apps/web`, Playwright para E2E dos fluxos críticos (mestre e jogador) e Vitest para `packages/shared` (schemas, validações e tilesets). Cobertura mínima de 70% em `packages/shared` e 60% em `apps/web` (priorizando cobertura de branches nos módulos críticos: autenticação, permissões, navegação, edição de personagens/cenários, conexão/reconexão de sessões, persistência de rascunhos e validações), executando a suíte antes de integrar novas funcionalidades e em cada alteração relevante.

---

## Bloco E — Observações e Diretrizes Adicionais do Stakeholder

### Observação 1

**Data:** 2026-12-04
**Contexto:** `apps/web/src/components/QuickDiceRoller.tsx`, `apps/web/src/components/DiceIcon.tsx`, `apps/web/src/utils/quickDice.ts`, `apps/web/src/pages/LiveSessionPage.tsx` (coluna lateral da Sessão Ao Vivo) e visão dos jogadores (`/join/:roomCode`), além da separação em relação à rolagem autoritativa server-side (`player:roll_dice` em `session-engine.ts:583-628`)
**Spec afetada:** [`_reversa_sdd/interface-web/painel-ao-vivo/requirements.md`], [`_reversa_sdd/interface-web/painel-ao-vivo/design.md`], [`_reversa_sdd/interface-web/painel-ao-vivo/tasks.md`], [`_reversa_sdd/interface-web/tasks.md`], [`_reversa_sdd/sdd/mobile-player-controller.md`], [`_reversa_sdd/sessoes/tabuleiro-e-dados/requirements.md`], [`_reversa_sdd/user-stories/sessao-ao-vivo.md`]
✅ Registrada e atualizada com referências visuais (`Dados Organizados.jpeg` e `Resultado do Dado.jpeg`)
**Diretriz:** **Campo próprio de rolador de dados (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`):**
1. **Layout e experiência visual:** componente isolado com duas abas internas — **`MESA`** (grade 4+3 com ícones SVG poliédricos dos 7 dados + controles inferiores de quantidade `1d..20d` e modificador `-20..+20`) e **`HISTÓRICO`** (aba separada; o histórico não fica visível na tela principal da mesa de dados). Ao tocar em um dado, exibe um card/overlay central sobre o campo de dados mostrando a fórmula (`1d20`, `2d6+3`), o número sorteado em destaque e o detalhamento abaixo, sem animação 3D pesada.
2. **Sorteio:** usa `crypto.getRandomValues()` com *rejection sampling* (e fallback `Math.random()`), mantendo o histórico curto em memória na sessão.
3. **Posicionamento por visão:** na **visão do Mestre** (`LiveSessionPage`), fica como **campo próprio na lateral direita** para melhor aproveitamento do espaço horizontal da página (já implementado); na **visão dos jogadores** (`/join/:roomCode`), fica em uma **aba própria dedicada aos dados**, mantendo a mesma separação `MESA` / `HISTÓRICO`.
4. **Fronteira:** opera localmente no cliente sem substituir a rolagem autoritativa no servidor (`player:roll_dice` via `crypto.randomInt`) para testes solicitados aos jogadores.
