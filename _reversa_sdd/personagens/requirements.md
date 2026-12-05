# Personagens

> Especificação de requisitos da unit de módulo `personagens` (módulo legado `apps/server/src/modules/characters`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Visão Geral

Módulo responsável pelo ciclo de vida das fichas de personagens jogáveis vinculadas a uma campanha (`name`, `archetype`, `spriteId`, `attributes`, `notes`, `posX`, `posY`), persistência em SQLite e sincronização reativa de mutações com a sessão ao vivo da campanha via callback `onCharacterChanged`. Os personagens existem independentemente de haver sessão ativa e servem de base para tokens, colisões, snapshots e contexto de IA. 🟢

## Responsabilidades

- Criar, atualizar parcialmente e excluir personagens pertencentes a uma campanha de propriedade do Mestre autenticado. 🟢
- Consultar personagens de uma campanha (ordenados alfabeticamente por `name`) e buscar personagem por ID (com filtro opcional por `campaignId`) para consumo dos módulos `campanhas` e `sessoes`. 🟢
- Aplicar defaults consistentes de atributos (`DEFAULT_ATTRIBUTES`) e metadados tanto na criação quanto na hidratação de leitura do banco. 🟢
- Persistir atualizações diretas de coordenadas `(posX, posY)` acionadas pelo motor de sessão (`SessionEngine`). 🟢
- Atualizar `campaigns.updated_at` em mutações CRUD e notificar a sessão ao vivo ativa sobre alterações via callback `onCharacterChanged`. 🟢

## Regras de Negócio

- **Isolamento por campanha e Mestre (RN-01):** toda mutação HTTP (`POST`, `PATCH`, `DELETE`) exige validação prévia de propriedade da campanha via `campaigns.requireOwned(campaignId, req.master.id)`, além de filtrar operações de atualização/exclusão por `(id, campaign_id)` (`character.routes.ts:15,27,39`, `character.repository.ts:113,127,154`). 🟢
- **Validação de campos e limites:** `name` exige 2–50 caracteres (trimmed); `archetype` exige 2–50 caracteres (trimmed, padrão `'Aventureiro'`); `spriteId` exige string não vazia (padrão `'hero-knight'`); `notes` até 1000 caracteres (padrão `''`); `posX` e `posY` inteiros `>= 0` (padrão `1`); atributos inteiros: `hp` em `[0..999]` (padrão `20`), `maxHp` em `[1..999]` (padrão `20`), `strength`, `agility`, `intelligence` e `charisma` em `[1..30]` (padrão `10`) (`packages/shared/src/schemas.ts:108-132`). 🟢
- **Hidratação e defaults de `attributes`:** na leitura (`mapCharacter`) e na criação (`create`), os atributos são mesclados sobre `DEFAULT_ATTRIBUTES` (`{ hp: 20, maxHp: 20, strength: 10, agility: 10, intelligence: 10, charisma: 10 }`), garantindo que registros com `attributes_json` vazio (`'{}'`) ou parcial retornem o objeto completo (`character.repository.ts:19-26,35,76`). 🟢
- **Merge raso de `attributes` em `update`:** `CharacterRepository.update` realiza merge raso `{ ...existing.attributes, ...data.attributes }` apenas quando `data.attributes` está definido e preserva demais campos omitidos via `??` (`character.repository.ts:119-136`). 🟢
- **Reaplicação de defaults em subcampos de `attributes` no `PATCH` via Zod (ACH-06 / IR-18):** em `UpdateCharacterSchema = CreateCharacterSchema.partial()` (Zod `^3.24.2`), campos de nível raiz omitidos (`archetype`, `spriteId`, `attributes`, `notes`, `posX`, `posY`) retornam `undefined` (`.partial()` envolve `ZodDefault` em `ZodOptional`) e são preservados por `??` em `CharacterRepository.update`; **porém**, quando o payload envia um objeto `attributes` parcial (ex.: `{ attributes: { hp: 5 } }`), `CharacterAttributesSchema` (que não é `.partial()` e define `.default(...)` em todos os 6 campos) preenche os subcampos omitidos com os valores padrão (`maxHp=20`, demais `10`), sobrescrevendo os atributos anteriores no banco e anulando o merge raso de `character.repository.ts:119-121` (`packages/shared/src/schemas.ts:108-115,134`, `character.routes.ts:28-29`). 🟢
- **Ausência de validação `hp <= maxHp` (IR-17):** o schema valida `hp` (`0..999`) e `maxHp` (`1..999`) de forma independente e o repositório não impõe restrição cruzada, permitindo persistir personagens com `hp > maxHp` (`packages/shared/src/schemas.ts:108-115`, `character.repository.ts:62-144`). 🟢
- **Posição inicial `(1,1)` sem validação de grid nem colisão (ACH-08):** novos personagens sem coordenadas nascem em `(1,1)` e tanto `create` quanto `update` aceitam qualquer coordenada inteira `>= 0` sem verificar limites do cenário atual (`gridWidth`/`gridHeight`), obstáculos ou ocupação por outros personagens; colisão só é verificada na movimentação do jogador em sessão (IR-06) e realocação por limites só ocorre na troca de cenário (IR-11) (`packages/shared/src/schemas.ts:130-131`, `character.repository.ts:91-92,135-136`, `session-engine.ts:412-421,567-571`). 🟢
- **Atualização de posição sem validação (`updatePosition`):** o método de repositório usado pelo `SessionEngine` executa `UPDATE characters SET pos_x = ?, pos_y = ?, updated_at = ? WHERE id = ?` sem filtrar `campaign_id`, sem checar existência do personagem, sem validar coordenadas e sem tocar `campaigns.updated_at` (`character.repository.ts:146-150`). 🟢
- **Exclusão em cascata de participante em sessão (IR-15):** excluir um personagem remove silenciosamente qualquer vínculo em `session_participants` via `ON DELETE CASCADE` (habilitado por `PRAGMA foreign_keys = ON`), invalidando o `playerToken` do jogador sem aviso prévio ou bloqueio por sessão ativa (`001_initial_schema.sql:90`, `database.ts:13`, `character.repository.ts:152-161`). 🟢
- **Sincronização em tempo real com sessão ativa:** após criar, editar ou excluir um personagem via HTTP, o callback opcional `onCharacterChanged(campaignId)` dispara `gateway.broadcastCampaignUpdate(campaignId)`, reemitindo `session:state` e `session:master_state` se houver sessão ativa para a campanha (`character.routes.ts:9,18,30,41`, `apps/server/src/app.ts:72`, `session.gateway.ts:63-68`). 🟢
- **Ordenação alfabética implícita na listagem:** `listByCampaign` ordena por `name ASC`, ordem da qual depende a distribuição round-robin de spawn points na troca de cenário (IR-11) (`character.repository.ts:48`, `session-engine.ts:412-416`). 🟢
- **Ausência de leitura HTTP dedicada:** o módulo não expõe rotas `GET`; a leitura de personagens ocorre de forma agregada em `GET /api/campaigns/:campaignId`, `GET /api/campaigns/:campaignId/context` e nos eventos da sessão ao vivo (`character.routes.ts:11-48`, `campaign.routes.ts:111,217`). 🟢
- **Política de validação de `hp <= maxHp`, posição contra grid e exclusão durante sessão ativa (decisão validada para evolução — IR-15 / IR-17 / ACH-08):** no código legado atual, `hp > maxHp` não é bloqueado, `(posX, posY)` não é validado contra o grid e `DELETE` é permitido em sessão ativa via `ON DELETE CASCADE` sem limpar `live_sessions.active_player_id` (`schemas.ts:108-115,130-131`, `character.repository.ts:91-92,135-136,152-161`, `001_initial_schema.sql:79,90`). Decisão validada para evolução/reimplementação: (a) bloquear a exclusão de personagens vinculados a participantes de sessões abertas, permitindo apenas após desvinculação (`releaseParticipant`) ou encerramento da sessão; (b) bloquear `hp > maxHp` no HP normal (mantendo HP temporário em campo separado, se aplicável) e validar `posX`/`posY` contra os limites do grid atual ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-14]). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Criar personagem vinculado a uma campanha pertencente ao Mestre, aplicando defaults de arquétipo, sprite, atributos e posição `(1,1)` 🟢 | Must | `POST /api/campaigns/:campaignId/characters` valida payload via `CreateCharacterSchema`, persiste em `characters`, atualiza `campaigns.updated_at`, aciona `onCharacterChanged` e responde `201` com `{ character }`. |
| RF-02 | Atualizar ficha de personagem existente na campanha (com merge raso de atributos) 🟢 | Must | `PATCH /api/campaigns/:campaignId/characters/:characterId` exige posse da campanha e existência do personagem na campanha, persiste alterações, atualiza `campaigns.updated_at`, aciona `onCharacterChanged` e responde `200` com `{ character }`. |
| RF-03 | Excluir personagem da campanha com remoção em cascata de participações em sessão 🟢 | Must | `DELETE /api/campaigns/:campaignId/characters/:characterId` remove o personagem (e `session_participants` via cascade), atualiza `campaigns.updated_at`, aciona `onCharacterChanged` e responde `200` com `{ deletedId }`. |
| RF-04 | Listar personagens de uma campanha ordenados por nome e buscar por ID para consumo interno dos módulos `campanhas` e `sessoes` 🟢 | Must | `listByCampaign(campaignId)` retorna personagens hidratados com `DEFAULT_ATTRIBUTES` ordenados por `name ASC`; `findById(characterId, campaignId?)` retorna `Character \| null`. |
| RF-05 | Atualizar posição `(posX, posY)` de personagem em tempo de sessão 🟢 | Must | `updatePosition(characterId, posX, posY)` atualiza `pos_x`, `pos_y` e `updated_at` diretamente no SQLite para refletir movimentação de jogador, Mestre ou troca de cenário. |
| RF-06 | Propagar alterações de personagens para a sessão ao vivo ativa da campanha 🟢 | Should | Quando há sessão `active` para `campaignId`, mutações HTTP disparam `onCharacterChanged(campaignId)` -> `gateway.broadcastCampaignUpdate(campaignId)` atualizando tokens e participantes conectados. |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Segurança | Todas as rotas de personagens passam pelo middleware `masterAuth` e verificam propriedade da campanha (`campaigns.requireOwned`) antes de validar corpo ou mutar dados | `apps/server/src/app.ts:66-74`, `apps/server/src/modules/characters/character.routes.ts:15,27,39` | 🟢 |
| Segurança | Entradas HTTP validadas na borda com schemas Zod e limites explícitos de comprimento e faixa numérica; limite global de corpo JSON de `2mb` | `packages/shared/src/schemas.ts:108-134`, `apps/server/src/modules/characters/character.routes.ts:16,28`, `apps/server/src/app.ts:41` | 🟢 |
| Integridade | Integridade referencial SQLite ativada via `PRAGMA foreign_keys = ON`, garantindo `ON DELETE CASCADE` de `campaigns` -> `characters` e `characters` -> `session_participants` | `apps/server/src/db/database.ts:13`, `apps/server/src/db/migrations/001_initial_schema.sql:63,90` | 🟢 |
| Consistência de leitura | Serialização síncrona via `node:sqlite` (`DatabaseSync`) garante visibilidade imediata das alterações para o `broadcastCampaignUpdate` executado logo após cada mutação | `apps/server/src/modules/characters/character.repository.ts:2,44`, `apps/server/src/modules/characters/character.routes.ts:17-18,29-30,40-41` | 🟢 |

> Inferido a partir do código. Categorias sem evidência no código (ex.: disponibilidade/SLA, métricas de latência, rate limiting) foram omitidas. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Criação de personagem (feliz e falha)
Dado um Mestre autenticado dono da campanha C1
Quando envia POST /api/campaigns/C1/characters com { "name": "Aria", "archetype": "Maga", "spriteId": "hero-mage" }
Então a API responde 201 com o personagem persistido contendo attributes padrão (hp 20, maxHp 20, demais 10), posX 1, posY 1, atualiza campaigns.updated_at e aciona onCharacterChanged("C1")

Dado um Mestre autenticado dono da campanha C1
Quando envia POST /api/campaigns/C1/characters com { "name": "A" } (menor que 2 caracteres) ou { "name": "Aria", "attributes": { "strength": 50 } }
Então a API responde 400 com código VALIDATION_ERROR e nenhum registro é inserido em characters

Dado um Mestre autenticado que não possui a campanha C2 (ou campanha inexistente)
Quando envia POST /api/campaigns/C2/characters com payload válido
Então a API responde 404 com código NOT_FOUND ("Campanha não encontrada.") sem acionar onCharacterChanged

# Fluxo 2: Atualização de personagem (feliz e falha)
Dado um personagem P1 existente na campanha C1 do Mestre autenticado
Quando envia PATCH /api/campaigns/C1/characters/P1 com payload completo válido alterando name para "Aria, a Sábia" e notes para "Portadora do cajado"
Então a API responde 200 com o personagem atualizado, atualiza campaigns.updated_at e aciona onCharacterChanged("C1")

Dado uma campanha C1 do Mestre autenticado e um characterId P999 inexistente (ou pertencente a outra campanha)
Quando envia PATCH /api/campaigns/C1/characters/P999 com { "name": "Outro Nome" }
Então a API responde 404 com código NOT_FOUND ("Personagem não encontrado.") sem acionar onCharacterChanged

# Fluxo 3: Exclusão de personagem e cascata em sessão ativa (feliz e falha)
Dado um personagem P1 existente na campanha C1 vinculado a um participante em session_participants de uma sessão ativa
Quando o Mestre envia DELETE /api/campaigns/C1/characters/P1
Então a API remove P1 de characters, remove automaticamente o vínculo em session_participants via ON DELETE CASCADE, atualiza campaigns.updated_at, aciona onCharacterChanged("C1") e responde 200 com { "deletedId": "P1" }

Dado uma campanha C1 do Mestre autenticado e um characterId P999 inexistente (ou pertencente a outra campanha)
Quando envia DELETE /api/campaigns/C1/characters/P999
Então a API responde 404 com código NOT_FOUND ("Personagem não encontrado.") sem acionar onCharacterChanged

# Fluxo 4: Atualização de posição em sessão (feliz e comportamento de borda confirmado)
Dado um personagem P1 existente com posX 1 e posY 1
Quando SessionEngine invoca CharacterRepository.updatePosition(P1, 3, 4)
Então pos_x e pos_y de P1 são atualizados para 3 e 4 junto com characters.updated_at (sem alterar campaigns.updated_at)

Dado um characterId P999 inexistente
Quando CharacterRepository.updatePosition(P999, 3, 4) é invocado
Então a operação conclui silenciosamente sem lançar erro (0 linhas afetadas)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| CRUD de personagens (`create`, `update`, `delete`) com isolamento por campanha (`requireOwned`) 🟢 | Must | Essencial para preparação da mesa; consumido por `CampaignPrepPage` e base de dados para entrada de jogadores e tokens. |
| Leitura e hidratação de atributos (`listByCampaign`, `findById`, `DEFAULT_ATTRIBUTES`) 🟢 | Must | Chamado diretamente em `buildCampaignDetail`, `POST /snapshot`, `GET /context` e em 6 pontos de `SessionEngine` (join, troca de cenário, movimento, dados, encerramento e estado público). |
| Persistência de coordenadas (`updatePosition`) 🟢 | Must | Caminho crítico de todo movimento de personagem em sessão ao vivo (jogador, Mestre e realocação em troca de cenário). |
| Broadcast de alteração para sessão ativa (`onCharacterChanged`) 🟢 | Should | Mantém tokens e lista de participantes sincronizados em tempo real quando o Mestre edita personagens com a mesa aberta; falha/ausência não corrompe persistência. |
| Correção da reaplicação de defaults em subcampos de `attributes` em `UpdateCharacterSchema` (ACH-06 / IR-18 — decisão validada para evolução) 🟢 | Should | Ainda não corrigida no legado (que sobrescreve subcampos omitidos em `PATCH` com `attributes` parcial, mascarado pela UI em `CampaignPrepPage.tsx:222-226`); decisão validada: implementar `PATCH` parcial profundo em `attributes`, preservando os subcampos omitidos, removendo defaults que causem sobrescrita e validando o objeto final completo antes de salvar ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-13]). |
| Validação de `hp <= maxHp` (IR-17), checagem de `(posX, posY)` contra o grid do cenário (ACH-08) e bloqueio de exclusão em sessão aberta (IR-15) (decisão validada para evolução) 🟢 | Could | Ausentes no legado; decisão validada: bloquear exclusão de personagens vinculados a participantes de sessões abertas (exigindo `releaseParticipant` ou encerramento da sessão), bloquear `hp > maxHp` no HP normal (mantendo HP temporário em campo separado, se aplicável) e validar `posX`/`posY` contra os limites do grid atual ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-14]). |

> Prioridade inferida por frequência de chamada, posição na cadeia de dependências (`campanhas` e `sessoes`) e cobertura de testes (`apps/server/tests/master-api.test.ts`, `apps/server/tests/session-engine.test.ts`).

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `apps/server/src/modules/characters/character.repository.ts` | `DEFAULT_ATTRIBUTES`, `mapCharacter`, `CharacterRepository` (`listByCampaign`, `findById`, `create`, `update`, `updatePosition`, `delete`) | 🟢 |
| `apps/server/src/modules/characters/character.routes.ts` | `createCharacterRoutes` (`POST /campaigns/:campaignId/characters`, `PATCH /campaigns/:campaignId/characters/:characterId`, `DELETE /campaigns/:campaignId/characters/:characterId`) | 🟢 |
| `packages/shared/src/schemas.ts` | `CharacterAttributesSchema`, `CreateCharacterSchema`, `UpdateCharacterSchema`, `CharacterAttributes`, `Character` | 🟢 |
| `apps/server/src/db/migrations/001_initial_schema.sql` | Tabela `characters` (`L61-L72`) e FK `session_participants.character_id ON DELETE CASCADE` (`L90`) | 🟢 |
| `apps/server/src/app.ts` | Instanciação de `CharacterRepository` (`L35`) e montagem de `createCharacterRoutes` com `masterAuth` e `onCharacterChanged` (`L66-L74`) | 🟢 |
| `apps/server/src/modules/sessions/session.gateway.ts` | `SessionGateway.broadcastCampaignUpdate` (`L63-L68`) acionado por `onCharacterChanged` | 🟢 |
| `apps/server/src/modules/sessions/session-engine.ts` | Consumidor de `findById`, `listByCampaign` e `updatePosition` (`L251,412,419,491,493,526,567,573,607,641,675`) | 🟢 |
| `apps/server/tests/master-api.test.ts` | Integração HTTP cobrindo apenas `POST /characters` e listagem via `CampaignDetail` (`L180-L188,L204-L206`, cobertura parcial: sem testes para `PATCH`/`DELETE`) | 🟢 |
| `apps/server/tests/session-engine.test.ts` | Exercita `CharacterRepository.create`, `listByCampaign`, `findById` e `updatePosition` via `SessionEngine` (`L13,L63-L64,L94-L100,L113-L117`) | 🟢 |
