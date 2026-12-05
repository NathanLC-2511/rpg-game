# Lacunas e Pontos Inferidos Remanescentes — RPG Game

> Gerado pelo Revisor em 2026-12-04 (`doc_level: completo`).
> Consolidação pós-validação humana de [questions.md](questions.md) (**19/19 perguntas respondidas** pelo stakeholder Nathan).

---

## 1. Lacunas Críticas Não Respondidas (🔴)

**Nenhuma (0 lacunas 🔴 pendentes).**

Todas as **19 lacunas 🔴** consolidadas e deduplicadas a partir das 14 units SDD e dos artefatos globais foram respondidas pelo stakeholder em 2026-12-04 (`questions.md#pergunta-1` a `questions.md#pergunta-19`) e incorporadas in-place nas especificações correspondentes com distinção explícita entre:
- **Estado atual do código legado** (verificado linha a linha em `apps/server`, `apps/web` e `packages/shared`);
- **Decisão validada para evolução/reimplementação** (`[Validado pelo stakeholder em 2026-12-04]`).

---

## 2. Pontos Inferidos e Melhorias Técnicas Secundárias Remanescentes (🟡 — 25 itens)

Estes **25 itens 🟡** permaneceram nas specs canônicas das 14 units após a revisão e a validação humana por representarem decisões de refinamento/implementação secundárias que não bloqueiam o entendimento do legado nem a priorização das próximas features.

### `campanhas/` (3 itens 🟡)
- Inferências secundárias sobre validação de pertencimento de `currentScenarioId` em `PATCH`/`snapshot` (`ACH-07`) e conveniência de eliminar consultas N+1 em `listByOwner` / envolver `create()` em transação SQLite.

### `campanhas/marcos-narrativos/` (3 itens 🟡)
- Exigência mínima de marcos em `create`/`startSession` (hoje 0 marcos aceitos), validação de unicidade de `orderedIds` em `PUT /milestones/reorder` e broadcast WebSocket para mutações REST de marcos feitas fora do Painel Ao Vivo.

### `campanhas/memoria-e-contexto-ia/` (4 itens 🟡)
- Ausência de `.trim()` em `UpdateMemorySchema` (inferida como preservação intencional de formatação), conveniência de broadcast WebSocket em `PUT /memory`, transação em `updateMemory` e pontos de refinamento da integração de IA (Feature 002).

### `personagens/` (1 item 🟡)
- Resiliência de leitura em `mapCharacter` (`JSON.parse` sem `try/catch`) e criação de índice explícito em `characters(campaign_id)`.

### `cenarios/upload-imagens/` (1 item 🟡)
- Detalhes operacionais de `fs.writeFileSync` (eventual migração para I/O assíncrono) e rate limiting específico no endpoint de upload.

### `sessoes/` (3 itens 🟡) + `sessoes/controle-de-turnos/` (1 item 🟡) + `sessoes/tabuleiro-e-dados/` (2 itens 🟡)
- **Rate limiting em `player:move` / `player:roll_dice` (`ACH-04` / `Q-SESS-09`):** hoje cada ação dispara broadcast completo sem throttling.
- **Verificação de `owner_id` em rotas de participante e auto-transição pós-`releaseParticipant` (`Q-SESS-08`):** se `releaseParticipant` do jogador ativo em `PLAYER_TURN` deve auto-transicionar para `LOCKED_NARRATION` e exigir `requireOwned`.
- Herança estrutural `MasterSessionState extends PublicSessionState` (vs. tipos disjuntos) e chaves estrangeiras lógicas em `active_player_id`/`active_scenario_id`.

### `nucleo-servidor/` (2 itens 🟡)
- Registro de hooks de encerramento gracioso (`SIGINT`/`SIGTERM` chamando `close()`) em `apps/server/src/index.ts`, validação de `NaN` em variáveis numéricas (`PORT`, `MASTER_HEARTBEAT_TIMEOUT_MS`) e tratamento dedicado de `SyntaxError`/`PayloadTooLargeError` de `express.json`.

### `interface-web/` (1 item 🟡) + `interface-web/editor-cenarios-2d/` (3 itens 🟡) + `interface-web/painel-ao-vivo/` (1 item 🟡)
- Confirmação e `try/catch` em `deleteScenario`/`deleteCharacter` e `getCampaign`/`releaseParticipant`;
- Proteção contra recorte destrutivo imediato ao digitar valores parciais nos inputs numéricos de `gridWidth`/`gridHeight` no `ScenarioEditorCanvas`, acessibilidade de teclado/touch no `PixelMapCanvas`;
- Cancelamento explícito de seleção de token / desempate de tokens empilhados no canvas do Painel Ao Vivo.

---

## 3. Observações de Regressão Semântica (Feature `001-painel-do-mestre`)

Na verificação do passo 4 (`_reversa_forward/001-painel-do-mestre/regression-watch.md`), 2 itens em observação receberam veredito **🟡 amarelo** (sem nenhum 🔴 vermelho):
- **`W001`:** isolamento por `owner_id` e marcos ordenados estão preservados, mas `snapshot_json` ainda é apenas gravado (`ACH-05`, restauração validada na Pergunta 11) e 0 marcos são permitidos.
- **`W004`:** o método real chama-se `getPublicState` (não `toPublicSessionState`), e apesar de filtrar 100% de `privateNotes`/`loreSummary` na sala `:public`, existem lacunas colaterais de segurança (`ACH-01`, `ACH-02`/`ACH-15`) já endereçadas nas Perguntas 1 e 2.
