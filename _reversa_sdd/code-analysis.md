# Análise Técnica do Código — RPG Game

> Gerado pelo Arqueólogo em 2026-12-04 · `doc_level: completo` · Escala: 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA
> Escopo: 7 módulos (`campaigns`, `characters`, `scenarios`, `sessions`, `server-core`, `shared`, `web`), ≈ 6.440 linhas.
> Dicionário de dados: [data-dictionary.md](data-dictionary.md) · Fluxogramas: [flowcharts/](flowcharts/)

## 0. Resumo executivo

| Item | Resultado |
|---|---|
| Arquitetura | Monólito modular: Express 5 (REST) + Socket.IO (namespace `/session`) + SQLite síncrono (`node:sqlite`), SPA React servida pelo mesmo processo 🟢 |
| Estilo | Repositórios por agregado (`*.repository.ts`) + rotas finas (`*.routes.ts`) + `SessionEngine` autoritativo para o estado de sessão 🟢 |
| Validação | Zod em `@rpg-game/shared`, reutilizada em HTTP e Socket.IO 🟢 |
| Autenticação | `AUTH_MODE=local` injeta `local-master-1` em toda requisição `/api`; modo `credentials` sempre responde 401 🟢 |
| Maior risco | Papel `HOST_MASTER` no WebSocket **não é autenticado** (ver §3.4, ACH-01) 🟢 |
| Lacunas funcionais | Não existe cliente de jogador/tabletop nem rota `/join/:code`; `snapshot_json` é só escrita (ver §6) 🟢 |

Achados numerados (`ACH-xx`) estão consolidados no §6 e alimentam Detetive/Arquiteto/Revisor.

---

## 1. Módulo `server-core` (`apps/server/src/{index,app}.ts`, `config`, `db`, `middleware`, `storage`, `utils`)

### 1.1 Composição (`app.ts → createServerApp(overrides)`) 🟢
Ordem de montagem: `loadConfig` → `mkdir uploadDir` → `openDatabase` → `express()` + `http.createServer` + `Socket.IO({cors:'*'})` → repositórios (`Campaign`, `Scenario`, `Character`) → `LocalAssetStorage` → `SessionEngine` → `SessionGateway` → `cors()` + `express.json({limit:'2mb'})` → `/api/health` → `/uploads` estático (`nosniff`, `max-age=86400`) → 4 routers sob `/api` com `masterAuth` → estático `apps/web/dist` + SPA fallback (regex exclui `/api`, `/uploads`, `/socket.io`) → `errorHandler`. Retorna `{app, httpServer, io, db, config, close()}` (injeção de `overrides` usada nos testes).

### 1.2 Configuração (`config/env.ts`) 🟢
| Variável | Padrão | Observação |
|---|---|---|
| `PORT` | 3000 | `Number()` sem validação de NaN |
| `HOST` | `0.0.0.0` | exposto à LAN por padrão |
| `AUTH_MODE` | `local` | qualquer valor ≠ `credentials` cai em `local` (falha **aberta**) |
| `DATA_DIR` / `UPLOAD_DIR` | `./data` / `<data>/uploads` | resolvidos a partir da raiz do repo (`../../../..` do arquivo) |
| `PUBLIC_BASE_URL` | `http://<IPv4 LAN>:PORT` | `detectLocalLanIp()` pega o 1º IPv4 não interno |
| `MASTER_HEARTBEAT_TIMEOUT_MS` | 10000 | |
| `AI_PROVIDER`, `AI_API_KEY` | — | 🟢 declaradas apenas em `.env.example`; **não lidas** pelo código |
`loadConfig` não lê `LOG_SILENT` (lido direto em `logger`). 🟢

### 1.3 Banco (`db/database.ts`) 🟢
- `openDatabase`: `PRAGMA foreign_keys=ON`; `journal_mode=WAL` exceto `:memory:`; roda migrations.
- `runMigrations`: lê `migrations/*.sql` ordenados lexicograficamente, aplica via `db.exec` os não presentes em `schema_migrations`. **Sem transação por migration** 🟡 (falha parcial deixa schema intermediário).
- Em build, `cp -r src/db/migrations dist/db/migrations` (script `build` do server).

### 1.4 Identidade (`middleware/master-identity.ts`) 🟢
- `local`: `req.master = {id:'local-master-1', name:'Mestre Local', role:'master'}`.
- `credentials`: exige `Authorization: Bearer`, mas sempre devolve 401 (`UNAUTHORIZED`) — provedor inexistente. 🔴 O fluxo de login é reservado, sem implementação.
- O middleware é aplicado a **todas** as rotas `/api` (exceto `/api/health`), inclusive a entrada de jogadores (`POST /sessions/:id/participants`).

### 1.5 Armazenamento (`storage/asset-storage.ts`) 🟢
`LocalAssetStorage.saveScenarioImage(buffer, mime)`: MIME ∈ {png, jpeg, webp} **e** magic bytes coerentes (PNG `89 50 4E 47`; JPEG `FF D8 FF`; WEBP `RIFF….WEBP`) senão `415 UNSUPPORTED_MEDIA_TYPE`; tamanho > 5 MB → `413`; grava `<uuid><ext>` e devolve `/uploads/<arquivo>`. Sem remoção de arquivos órfãos (🟡 ao excluir/trocar cenário o arquivo permanece).

### 1.6 Erros e logs 🟢
`errorHandler`: `HttpError` → `{error:{code,message,details}}`; `ZodError` → 400 `VALIDATION_ERROR` (message = 1ª issue, `details[]` com `field`); `MulterError` `LIMIT_FILE_SIZE` → 413 `PAYLOAD_TOO_LARGE`, demais → 400 `UPLOAD_ERROR`; outros → 500 `INTERNAL_ERROR` **com `err.message` vazado ao cliente** 🟡. `logger`: JSON por linha (`level, ts, service:'rpg-game-server', event, …meta`), silenciável por `LOG_SILENT=true`.

---

## 2. Módulo `shared` (`packages/shared/src`)

### 2.1 Contratos Zod (`schemas.ts`) 🟢
- Enums: `CampaignStatus{active,archived}`, `ScenarioMode{tilemap,image_grid}`, `TilesetTheme{tavern,forest,dungeon,custom}`, `Atmosphere{default,night,fog,tension}`, `ControlMode{LOCKED_NARRATION,PLAYER_TURN,FREE_EXPLORATION}`, `DiceType{D4..D20}`, `MoveDirection`, `ConnectionStatus{online,disconnected}`.
- `DICE_SIDES`: D4=4 … D20=20.
- Limites de validação relevantes: título campanha 3–100; tema 2–60; summary ≤2000; basicRules ≤4000; memória (`loreSummary`/`privateNotes`) ≤20000; marco título 2–120, descrição ≤1000; cenário nome 2–100, grid **6–40 × 6–30**; personagem nome 2–50, atributos `hp 0–999`, `maxHp 1–999`, demais 1–30; notas ≤1000; NPC nome 1–60; elemento dinâmico label 1–80.
- `UpdateScenarioSchema = CreateScenarioSchema.partial()` ⇒ campos com `.default()` **reaplicam defaults** em PATCH parcial (🟡 ex.: PATCH `{name}` reaplica `gridWidth=16`, `gridHeight=12`, `tilesetTheme='tavern'`, `layers` vazio, `spawnPoints=[Entrada]`, `backgroundImageUrl=null` e pode sobrescrever dados existentes e falhar em `image_grid` sem imagem). Idem `UpdateCharacterSchema` (reaplica `archetype`, `spriteId`, `attributes`, `notes`, `posX=1`, `posY=1`). **ACH-06**.
- Interfaces de domínio: `Campaign`, `StoryMilestone`, `CampaignMemory`, `Scenario2D`, `Character`, `PublicSessionState`, `MasterSessionState`, `CampaignDetail`, `CampaignContextPayload` (contrato reservado à IA da feature 002), `DiceRollEvent`, `SessionEventRecord`.
- `PublicSessionState.status` admite `'paused'`, mas **nenhum código jamais define `paused`** 🟢 (valor morto).

### 2.2 Catálogo (`tilesets.ts`) 🟢
4 temas × tiles com flag `solid` (tavern: parede/mesa/lareira sólidos; forest: árvore/água/rocha sólidos; dungeon: muro/abismo/pilar sólidos; custom: `blocked` sólido); 8 sprites (`hero-*` ×5, `npc-*` ×3), 5 ícones de elementos dinâmicos; `createEmptyGroundGrid(w,h,fill)`. Sprites são **paleta de cores + ícone** (renderização procedural, sem arquivos de imagem).

---

## 3. Módulo `sessions` (`apps/server/src/modules/sessions`) — núcleo do domínio

### 3.1 `SessionEngine` (753 linhas) — fonte de verdade da sessão 🟢
Estado persistido em `live_sessions`, `session_participants`, `session_events`; estado **volátil em memória**: `masterConnectedMap` e `lastRollMap`.

| Método | Regra / algoritmo |
|---|---|
| `startSession(campaignId, ownerId)` | Idempotente: devolve sessão `active` existente da campanha. Cenário inicial = `campaign.currentScenarioId` se ainda existir, senão o 1º cenário, senão `null`. Modo inicial `LOCKED_NARRATION`. Registra `MODE_CHANGED` (`reason: SESSION_STARTED`). |
| `generateUniqueRoomCode` | 6 chars de `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (sem `I,O,0,1`) via `crypto.randomInt`; até 20 tentativas; senão 500 `ROOM_CODE_EXHAUSTED`. |
| `joinParticipant` | Sessão deve ser `active` (409 `SESSION_CLOSED`); máx. **8 participantes** (409 `ROOM_FULL`); personagem deve pertencer à campanha; **reentrada idempotente por personagem** (reutiliza `player_token`, atualiza nome/online); novo participante recebe `player_token = randomBytes(24).hex` e permissões iniciais `can_move=can_roll=1` somente se modo `FREE_EXPLORATION`. |
| `setControlMode(mode, activePlayerId)` | `PLAYER_TURN` exige jogador existente na sessão. Transação `BEGIN/COMMIT/ROLLBACK`: `LOCKED_NARRATION` ⇒ zera todas as permissões; `FREE_EXPLORATION` ⇒ libera mover+rolar a todos e zera `requested_dice`; `PLAYER_TURN` ⇒ zera todos e libera só o ativo (**não zera** `requested_dice` do ativo). Registra `MODE_CHANGED`. Bloqueia sessão `closed`. |
| `setPlayerPermissions` | UPDATE direto de `can_move`, `can_roll_dice`, `requested_dice`; 404 se participante inexistente. **Não valida coerência com o modo atual** (🟡 Mestre pode liberar um jogador durante `LOCKED_NARRATION`, mas ver `handlePlayerMove`). |
| `changeScenario` | Valida cenário da campanha; **reposiciona** personagens fora dos limites do novo grid nos `spawnPoints` (round-robin por índice na lista ordenada por nome, com *clamp*); recria `dynamic_overrides` (visibilidade inicial dos elementos, atmosfera do cenário, `npcs: []`); atualiza `campaigns.current_scenario_id`. Registra `SCENARIO_CHANGED`. |
| `updateDynamicScene(delta)` | *Merge* raso: `elementVisibility` mesclado chave a chave; `atmosphere` e `npcs` substituídos se enviados. Registra `DYNAMIC_UPDATE` (guarda só `atmosphere` e `npcCount`). |
| `moveTokenByMaster` | Fora dos limites do cenário ativo ⇒ 400 `OUT_OF_BOUNDS`; **ignora colisão e obstáculos** (privilégio do Mestre, RN de precedência). NPC é localizado em `overrides.npcs`. |
| `handlePlayerMove` | Ordem de rejeição: participante inexistente → `LOCKED_NARRATION` **ou** `can_move≠1` → `ACTION_LOCKED` → personagem inexistente → limites (`OUT_OF_BOUNDS`) → obstáculo lógico (`TILE_BLOCKED`) → (modo `tilemap`) tile `solid` (`TILE_BLOCKED`) → outro **personagem da campanha** na célula (`TILE_OCCUPIED`). Sem cenário ativo, só rejeita coordenadas negativas. **Não considera NPCs** na colisão nem elementos dinâmicos. |
| `handlePlayerRollDice` | Exige `can_roll_dice=1`; se `requested_dice` definido, só aceita esse tipo (`INVALID_DICE`); resultado `crypto.randomInt(1, sides+1)` **no servidor**; guarda em `lastRollMap`; **não limpa `requested_dice` após a rolagem** (🟡 pode rolar repetidamente). Registra `DICE_ROLL`. |
| `closeSession` | Exige dono; salva snapshot da campanha (`milestones`, `memory`, `characters`, `currentScenarioId`, `sessionId`); marca `closed`, força `LOCKED_NARRATION`, `closed_at`; registra `SESSION_CLOSED`. Idempotente (reaplica snapshot, não reaplica evento). |
| `setMasterConnected(false)` | Se modo ≠ `LOCKED_NARRATION` ⇒ força `LOCKED_NARRATION` (ator `SYSTEM`) e registra `MASTER_DISCONNECTED`. Se já estava travado, apenas marca desconectado. |
| `getPublicState` | Projeção para mesa/jogadores: **nunca inclui** `privateNotes`, `loreSummary`, marcos nem `player_token`. Tokens = todos os personagens da campanha (visíveis sempre) + NPCs `visible`. `masterConnected` padrão `true` quando ausente do mapa. |
| `getMasterState` | `public + privateNotes + loreSummary + milestones + recentEvents(25)`. |
| `releaseParticipant` | Remove participante; limpa `active_player_id` se era ele (**modo permanece `PLAYER_TURN` sem jogador ativo** 🟡). |

Eventos (`session_events.type`): `MODE_CHANGED`, `PERMISSIONS_CHANGED`, `SCENARIO_CHANGED`, `DYNAMIC_UPDATE`, `MOVE`, `DICE_ROLL`, `MASTER_DISCONNECTED`, `SESSION_CLOSED`. Atores: `HOST_MASTER`, `PLAYER`, `SYSTEM`.

### 3.2 `SessionGateway` (Socket.IO namespace `/session`) 🟢
- Handshake `auth: {role: HOST_MASTER|TABLETOP_VIEW|PLAYER, sessionId | roomCode, playerToken?}`. Sem `sessionId`/`role` ⇒ `session:error INVALID_HANDSHAKE` + disconnect.
- Salas: `session:<id>:public`, `session:<id>:master`, `session:<id>:player:<participantId>`.
- `HOST_MASTER`: entra na sala master, marca conectado, limpa timer, envia `session:master_state` ao socket e `master_status`+`state` ao público. **Nenhuma verificação de identidade** (ACH-01).
- `PLAYER`: entra na sala pública; com `playerToken` válido identifica `participantId`, marca `online`; sem token ou token inválido o socket **permanece espectador silenciosamente** (comandos retornam `FORBIDDEN`).
- Comandos Mestre (validados por Zod, com *ack*): `master:set_control_mode`, `master:set_player_permissions`, `master:change_scenario`, `master:update_dynamic_scene`, `master:move_token`. Padrão `safeMasterAction`: valida papel → executa → `broadcastState` → `ack`. Falhas viram `COMMAND_FAILED` (mensagem crua do erro).
- Comandos Jogador: `player:move` (falha ⇒ `ack` de erro + reenvia estado ao próprio socket), `player:roll_dice` (sucesso ⇒ emite `session:dice_rolled` às salas pública **e** master, depois `broadcastState`).
- `broadcastState`: público recebe `session:state`; sala master recebe `session:master_state`.
- **Heartbeat**: o cliente envia `master:heartbeat` a cada 3 s, mas o handler apenas chama `clearMasterTimer`; o timer só é armado em `disconnect` do último socket Mestre. Efeito: a detecção real é por desconexão do socket, não por falta de heartbeat 🟢 (o heartbeat é redundante).
- Timeout (`MASTER_HEARTBEAT_TIMEOUT_MS`, 10 s) após a última desconexão do Mestre ⇒ `setMasterConnected(false,'HEARTBEAT_TIMEOUT')` ⇒ trava a mesa + `session:master_status{connected:false}`.
- `disconnect` de jogador ⇒ `disconnected` + broadcast.
- Sessão fechada: `broadcastSessionClosed` emite `session:closed` às duas salas. Sockets continuam podendo conectar a sessão `closed` (🟡 `findByRoomCode` não filtra status).

### 3.3 Rotas (`session.routes.ts`) 🟢
`POST /campaigns/:id/sessions` (201 nova / 200 existente), `POST /sessions/:id/close`, `POST /sessions/:id/participants` (201), `POST /sessions/:id/participants/:pid/release`. `joinParticipant` e `release` **não verificam propriedade da campanha** pelo Mestre (🟡 irrelevante em modo `local`, relevante com multiusuário).

### 3.4 Segurança — achados do módulo
- **ACH-01 (crítico) 🟢** `auth.role = 'HOST_MASTER'` é aceito sem token. O `sessionId` (UUID) é exposto a qualquer cliente no `PublicSessionState.sessionId`; basta conectar com `{role:'HOST_MASTER', sessionId}` para receber `privateNotes`, `loreSummary`, marcos e eventos, e emitir todos os comandos `master:*`. O isolamento de notas privadas (RN-06) vale só contra clientes honestos.
- **ACH-02 🟢** `getPublicState().activeScenario` entrega o `Scenario2D` completo, incluindo `layers.dynamicElements[]` com `visible` e coordenadas e `spawnPoints`; elementos ocultos (alçapões, baús) **vazam no payload público**, e a ocultação depende do cliente (`showHiddenForMaster`).
- **ACH-03 🟢** Entrada de jogadores via REST exige `masterAuth` ⇒ em `AUTH_MODE=local` qualquer um na LAN passa; em `credentials` ninguém entra. Não há endpoint público "entrar com código + nome".
- **ACH-04 🟡** Anti-spam/rate limit inexistente em `player:move`/`player:roll_dice`.

---

## 4. Módulos `campaigns`, `characters`, `scenarios`

### 4.1 `campaigns` 🟢
- `CampaignRepository`: `listByOwner(owner, status)` (+ contagens por campanha via 3 *prepared statements* em laço — padrão N+1), `findById` (com ou sem dono), `requireOwned` (404 `NOT_FOUND`), `create` (cria `campaign_memory` vazia), `update` (merge campo a campo com `??`), `saveSnapshot`, `getMemory` (cria linha se ausente), `updateMemory` (UPSERT), CRUD de marcos.
- Marcos: `order_index` = `MAX+1` na criação (0 se vazio); `updateMilestone` define `completed_at=now` ao concluir e `NULL` ao reabrir; `reorderMilestones` valida pertencimento, aplica índices em transação e anexa omitidos ao final; `deleteMilestone` **não reindexa** (índices com buracos 🟡 inofensivo, ordenação preservada).
- Rotas: `GET/POST /campaigns`, `GET/PATCH /campaigns/:id`, `POST …/snapshot`, `PUT …/memory`, `GET …/context`, `POST/PATCH/DELETE …/milestones`, `PUT …/milestones/reorder` (declarada **antes** de `/:milestoneId` — ordem necessária para o *reorder* não ser capturado como id 🟢).
- `GET /campaigns?status=` usa `CampaignStatusSchema.catch('active')` ⇒ valor inválido vira `active` silenciosamente.
- `GET /context` monta `CampaignContextPayload` (inclui `privateNotes`) — contrato de entrada da futura IA (feature 002). 🟡 Ao integrar IA em nuvem, `privateNotes` precisa de política de envio.
- `PATCH /campaigns/:id` aceita `currentScenarioId` **sem validar** que o cenário pertence à campanha (**ACH-07 🟡**).
- **ACH-05 🟢** `snapshot_json` é gravado em `saveSnapshot`/`closeSession`, mas **nunca lido**: não existe fluxo de "retomar" a partir do snapshot (a retomada efetiva é apenas `current_scenario_id` + dados vivos).

### 4.2 `characters` 🟢
- CRUD por campanha; atributos mesclados com `DEFAULT_ATTRIBUTES` (hp 20/20, demais 10); `updatePosition(id,x,y)` sem validação (chamado pelo engine); `update` faz merge raso de `attributes`.
- Rotas chamam `onCharacterChanged(campaignId)` ⇒ `gateway.broadcastCampaignUpdate` (rebroadcast à sessão ativa).
- Posição inicial padrão (1,1) para todos ⇒ **vários personagens nascem na mesma célula** 🟡 (colisão só é checada ao mover).
- `DELETE` de personagem em sessão ativa remove o participante via `ON DELETE CASCADE` (jogador perde o token sem aviso) 🟡.
- Não há validação de `posX/posY` contra o grid do cenário ativo na criação/edição (**ACH-08 🟡**).

### 4.3 `scenarios` 🟢
- `ScenarioRepository.create`: `image_grid` exige `backgroundImageUrl`; `ground` só é aceito se `length === gridHeight` (largura **não verificada**) senão gera grade vazia; `spawnPoints` vazio ⇒ `[Entrada(1,1)]`; define `campaigns.current_scenario_id = COALESCE(atual, novo)` (primeiro cenário vira o ativo).
- `update`: reaplica validação de `image_grid`; **não normaliza `layers.ground` ao mudar grid** (o editor web faz o *resize*, a API não) 🟡 ACH-09.
- `delete`: zera `campaigns.current_scenario_id` se for o atual; **`live_sessions.active_scenario_id` fica pendurado** (sem FK) ⇒ `getPublicState` devolve `activeScenario:null` 🟡.
- `scenario.routes`: `POST /uploads/scenario-image` (multer memória, limite 5 MB, campo `image`) é **global** — não pertence a campanha, sem vínculo nem limpeza (arquivos órfãos).
- `layers.ground` valores, `obstacles`/`dynamicElements` não são validados contra limites do grid no backend (🟡).

---

## 5. Módulo `web` (`apps/web/src`)

### 5.1 Estrutura 🟢
SPA sem *router*: `App.tsx` mantém `ViewState = campaigns | prep(campaignId) | live(sessionId, campaignId)` em `useState`. Sem rota `/join/:code` ⇒ o `inviteUrl` (`<base>/join/<ROOM>`) gerado pelo servidor cai no *fallback* da SPA e **renderiza a lista de campanhas** (🔴 jornada do jogador inexistente — **ACH-10**).

| Arquivo | Papel |
|---|---|
| `api/client.ts` | `request<T>` com `AbortController` (timeout padrão **5 s**, upload 15 s), tradução de erros para `ApiError` (408 `TIMEOUT`, 0 `NETWORK_ERROR`); objeto `masterApi` com 21 chamadas. |
| `api/socket.ts` | `createMasterSocket(sessionId)` → `io('/session', {auth:{role:'HOST_MASTER', sessionId}})` com reconexão 1–5 s. |
| `utils/draftStorage.ts` | `localStorage` com prefixo `rpg_draft:`; guarda `{savedAt,value}`; falhas silenciadas. |
| `CampaignsPage` (458) | Lista ativas/arquivadas, assistente de criação em 2 passos (validação local 3/2 chars), rascunho `new-campaign`, 1º marco opcional, arquivar/restaurar com confirmação. |
| `CampaignPrepPage` (769) | Abas `milestones`/`scenarios`/`memory`/`characters`; salvar progresso (snapshot) com rascunho local em falha; memória com rascunho recuperado (**prevalece o rascunho local sobre o servidor** 🟡 pode mascarar edição mais nova); iniciar sessão (`startSession`). |
| `LiveSessionPage` (590) | Painel ao vivo do Mestre: estado via `session:master_state`; heartbeat 3 s; trocar cenário/atmosfera; mover tokens (clique-seleciona, clique-move); adicionar NPC (`npc-guard`, id `npc-<Date.now()>`, no 1º spawn); modos de controle; permissões por jogador e dado solicitado; liberar jogador; **"simular conexão"** (`addTestParticipant`) como único modo de criar participantes na UI. |
| `PixelMapCanvas` (239) | Renderização Canvas 2D em 7 camadas: fundo (tilemap procedural ou imagem) → obstáculos → spawns (só Mestre) → elementos dinâmicos (opacidade 0,45 se ocultos) → grade → tokens → atmosfera (overlay por cor/alfa). `imageSmoothingEnabled=false`. |
| `ScenarioEditorCanvas` (473) | Ferramentas `tile`/`obstacle`/`spawn`/`dynamic`; *resize* 6–40 × 6–30 recorta camadas; upload ≤5 MB com pré-checagem; `image_grid` força `tilesetTheme='custom'`. |

### 5.2 Achados 🟡/🟢
- Efeito de `LiveSessionPage` depende de `onExitSession` (função recriada a cada render do `App`) ⇒ **recria o socket a cada re-render do pai** 🟡 (potencial reconexão espúria; `App` só re-renderiza em mudança de `nav`, risco baixo).
- IDs de NPC/elementos por `Date.now()` ⇒ colisão improvável porém possível em cliques simultâneos 🟡.
- NPC é adicionado enviando **a lista inteira** de NPCs (`npcs: [...atuais, novo]`) ⇒ condição de corrida entre múltiplas abas do Mestre 🟡.
- Sem testes de frontend. Sem tela de jogador/tabletop (TABLETOP_VIEW/PLAYER existem só no servidor).

---

## 6. Achados consolidados

| ID | Sev. | Conf. | Descrição | Local |
|---|---|---|---|---|
| ACH-01 | Crítica | 🟢 | `HOST_MASTER` no WebSocket sem autenticação; `sessionId` público | `session.gateway.ts:125`, `session-engine.ts:722` |
| ACH-02 | Alta | 🟢 | Vazamento de elementos dinâmicos ocultos no estado público | `session-engine.ts:730` |
| ACH-03 | Alta | 🟢 | Entrada de jogador depende de `masterAuth`; sem fluxo público | `app.ts:66`, `session.routes.ts:40` |
| ACH-04 | Média | 🟡 | Sem rate limit em eventos de jogador | `session.gateway.ts:229-268` |
| ACH-05 | Média | 🟢 | `snapshot_json` nunca é lido (retomada não implementada) | `campaign.repository.ts:193` |
| ACH-06 | Média | 🟡 | `Update*Schema = partial()` reaplica defaults em PATCH | `schemas.ts:106,134` |
| ACH-07 | Baixa | 🟡 | `currentScenarioId` não validado contra a campanha | `campaign.repository.ts:141` |
| ACH-08 | Baixa | 🟡 | Posição de personagem sem validação de grid; spawn padrão duplicado (1,1) | `character.repository.ts` |
| ACH-09 | Baixa | 🟡 | API não normaliza `ground` ao redimensionar; `active_scenario_id` órfão ao excluir | `scenario.repository.ts` |
| ACH-10 | Alta | 🟢 | Não há cliente de jogador/mesa nem rota `/join/:code` (feature "controle mobile" sem UI) | `App.tsx`, ausência |
| ACH-11 | Baixa | 🟡 | `requested_dice` não é consumido; `PLAYER_TURN` não zera dado pedido do ativo | `session-engine.ts:348,599` |
| ACH-12 | Baixa | 🟡 | `status='paused'` declarado e nunca usado | `schemas.ts:298` |
| ACH-13 | Baixa | 🟡 | `AUTH_MODE` desconhecido cai em `local` (falha aberta) com `HOST=0.0.0.0` | `env.ts:46` |
| ACH-14 | Baixa | 🟡 | `500` devolve `err.message` ao cliente | `errors.ts:62` |
| ACH-15 | Média | 🟢 | `dynamicOverrides.npcs` (incluindo NPCs `visible=false`) vai completo no estado público; só `tokens` filtra | `session-engine.ts:731` (achado do Detetive) |

## 7. Cobertura de testes por módulo 🟢

| Módulo | Testes | Cobre |
|---|---|---|
| `campaigns`/`characters`/`scenarios`/`server-core` | `master-api.test.ts` (1 cenário E2E HTTP) | CRUD, marcos, memória/contexto, snapshot, cenários híbridos, personagens, sessão |
| `sessions` (engine) | `session-engine.test.ts` (1 cenário) | máquina de estados, colisão `TILE_OCCUPIED`, dados no servidor, isolamento de notas |
| `sessions` (gateway) | `realtime-session.test.ts` (1 cenário) | broadcast, isolamento da sala privada, trava por timeout, `FORBIDDEN` para não-Mestre |
| `shared`, `web` | — | **sem testes** |
Os testes **não cobrem** ACH-01 (o próprio teste realtime conecta como `HOST_MASTER` apenas com `sessionId`, o que confirma o desenho), ACH-02, o limite `ROOM_FULL`, `OUT_OF_BOUNDS`, `TILE_BLOCKED` por tile sólido (só o bloqueio por obstáculo é exercitado) e o upload > 5 MB (413). Cobertos: upload inválido (415) e válido, `TILE_BLOCKED`, `TILE_OCCUPIED`, `FORBIDDEN` para a visão pública e auto-lock por timeout. 🟡

## 8. Divergências preliminares vs. specs greenfield (`_reversa_sdd/sdd/*.md`)

> Verificação **superficial** (nomes de feature e README/legacy-impact). A conciliação detalhada fica com Detetive/Revisor.

- `mobile-player-controller` e `ai-story-scenario-assistant` (IA) são specs de features **sem implementação** no código (AI só reservada em `.env.example`; sem UI de jogador) 🟢.
- `shared-tabletop-2d`: o servidor implementa `TABLETOP_VIEW`, porém **não existe cliente** que o consuma 🟢.
- `realtime-session-turn-control`, `campaign-character-management`: implementados no backend e no painel do Mestre 🟢.
