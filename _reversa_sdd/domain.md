# Domínio — RPG Game

> Gerado pelo Detetive em 2026-12-04 · Fontes: código (`apps/`, `packages/`), `_reversa_forward/001-painel-do-mestre/{requirements,investigation}.md`, `_reversa_sdd/prd.md`. Histórico Git: **1 único commit** (`5b7ba35`), sem fix/revert/refactor, logo nenhuma regra veio de "arqueologia de mudanças"; não há TODO/FIXME no código. Escala: 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA.

## 1. Glossário

| Termo | Definição (como o código usa) |
|---|---|
| **Mestre** | Único papel autenticável (`users.role='master'`). Em v1 é sempre `local-master-1`. Dono (`owner_id`) das campanhas. 🟢 |
| **Campanha** | Agregado raiz: título, tema, resumo, regras básicas, status `active/archived`, cenário atual, marcos, memória, cenários, personagens. 🟢 |
| **Marco narrativo** (`StoryMilestone`) | Etapa obrigatória da história, ordenada e marcável como concluída. Existe para evitar que a narrativa "pule" etapas (PRD). 🟢 |
| **Memória / Bíblia da Campanha** (`CampaignMemory`) | `loreSummary` (resumo público do mundo) + `privateNotes` (segredos do Mestre). Base da futura IA. 🟢 |
| **Cenário 2D** (`Scenario2D`) | Mapa em grade (6–40 × 6–30) com camadas `ground`, `obstacles`, `dynamicElements`, `atmosphere`, e `spawnPoints`. Dois modos: `tilemap` (peças pixel art) e `image_grid` (imagem + grade lógica). 🟢 |
| **Tileset / Tile sólido** | Tema visual (`tavern`, `forest`, `dungeon`, `custom`); tile `solid` bloqueia movimento em `tilemap`. 🟢 |
| **Obstáculo** | Célula lógica bloqueada, vale para ambos os modos. 🟢 |
| **Elemento dinâmico** | Objeto revelável (alçapão, baú, portal, pista, fogo); nasce oculto (`visible=false`). 🟢 |
| **Atmosfera** | Filtro de cena `default/night/fog/tension` (overlay no canvas). 🟢 |
| **Spawn point** | Célula de entrada; usada para realocar personagens ao trocar de cenário e para posicionar NPC novo. 🟢 |
| **Personagem** | Ficha jogável da campanha (nome, arquétipo, sprite, atributos, notas, posição). Existe independente de sessão. 🟢 |
| **NPC / token** | Personagem não jogável efêmero, vive só em `dynamic_overrides_json.npcs` da sessão. 🟢 |
| **Sessão ao vivo** (`LiveSession`) | Instância de mesa de uma campanha, com código de sala de 6 caracteres. No máximo uma `active` por campanha. 🟢 |
| **Participante** | Vínculo (sessão × personagem) com `playerName` e `playerToken` (credencial de reconexão). 🟢 |
| **Modo de controle** | `LOCKED_NARRATION` (tudo travado), `PLAYER_TURN` (só o ativo age), `FREE_EXPLORATION` (todos agem). 🟢 |
| **Permissões granulares** | `canMove`, `canRollDice`, `requestedDice` por participante. 🟢 |
| **Mesa / `TABLETOP_VIEW`** | Tela compartilhada pública (só leitura). Servidor pronto, cliente inexistente. 🟢 |
| **Snapshot** | Foto da campanha gravada ao salvar progresso ou encerrar sessão. 🟢 |
| **Rascunho local** | Cópia em `localStorage` (`rpg_draft:*`) quando uma gravação falha. 🟢 |
| **Evento de sessão** | Registro de auditoria em `session_events`. 🟢 |

## 2. Regras de negócio declaradas (RN-01…RN-08) × realidade do código

| RN | Declaração (requirements.md) | Situação | Evidência / observação |
|---|---|---|---|
| RN-01 | Isolamento total dos dados por campanha | 🟢 Atendida | Todo acesso filtra `campaign_id` + `owner_id` (`requireOwned`), FKs `ON DELETE CASCADE`. Exceção: upload de imagem é global (não pertence a campanha). |
| RN-02 | Toda campanha possui lista ordenada de marcos | 🟡 Parcial | Lista ordenada existe; **nada exige ≥1 marco** (o assistente web só pede o 1º como opcional). |
| RN-03 | Contexto estruturado pronto para a IA | 🟢 Atendida | `GET /campaigns/:id/context` → `CampaignContextPayload` (tema, regras, lore, notas, marcos, personagens, cenários). 🟡 inclui `privateNotes` (decidir política ao integrar IA em nuvem). |
| RN-04 | Acesso livre local + estrutura para login futuro | 🟢 Atendida / 🔴 incompleta | `users`, `owner_id`, `AUTH_MODE` existem; `credentials` sempre 401 (sem login). |
| RN-05 | Sessão inicia travada; volta a travar se Mestre cair >10 s | 🟢 Atendida (com ressalvas) | Inicia em `LOCKED_NARRATION`. O gatilho é *desconexão do socket* + timer de 10 s (o `master:heartbeat` não participa). Estado `masterConnected` é volátil (pós-restart assume `true`). |
| RN-06 | Notas privadas/marcos ocultos nunca na visão pública | 🔴 **Violável** | `getPublicState` exclui `privateNotes`, `loreSummary`, marcos e tokens (🟢), **mas** (a) qualquer cliente pode se anunciar `HOST_MASTER` com o `sessionId` público (ACH-01) e (b) `activeScenario.layers.dynamicElements` ocultos viajam no estado público (ACH-02). |
| RN-07 | Validação autoritativa no servidor; Mestre tem precedência | 🟢 Atendida | `SessionEngine` valida tudo; dados com `crypto.randomInt`; Mestre ignora colisões; execução síncrona (SQLite) serializa conflitos. |
| RN-08 | Cenários híbridos (tilemap + imagem) | 🟢 Atendida | `mode` ∈ `tilemap`/`image_grid`, grade lógica comum. |

Requisitos com divergência relevante: **RF-03** ("retomar do ponto salvo") 🟡 — `snapshot_json` nunca é lido (ACH-05); **RF-06** ("link de convite para entrada dos jogadores") 🔴 — o link existe mas aponta para rota sem cliente (ACH-10); **RF-09** ("liberar aparelho para reconexão em novo aparelho") 🟡 — `release` remove o participante; nova entrada gera **novo token**.

## 3. Regras implícitas descobertas no código (não declaradas em requisitos)

| ID | Regra | Local | Conf. |
|---|---|---|---|
| IR-01 | Entrada de personagem **já vinculado** é idempotente e devolve o **mesmo `playerToken`** a quem pedir (reconexão = reentrada). Consequência: quem conhece `sessionId` + `characterId` obtém a credencial de outro jogador (ver ACH-03). | `session-engine.ts:256-268` | 🟢 |
| IR-02 | Só existe **uma sessão `active` por campanha**; iniciar de novo devolve a existente (HTTP 200). Garantido por código, não por constraint. | `session-engine.ts:190`, `session.routes.ts:23` | 🟢 |
| IR-03 | O **primeiro cenário** criado vira o cenário atual da campanha; excluir o atual zera `current_scenario_id`. | `scenario.repository.ts:124,188` | 🟢 |
| IR-04 | Código de sala **ignora caixa e espaços** na busca (`trim().toUpperCase()`) e usa alfabeto sem `I,O,0,1`. | `session-engine.ts:25,184` | 🟢 |
| IR-05 | Quem entra com a mesa em `FREE_EXPLORATION` já nasce com mover e rolar liberados; nos demais modos nasce bloqueado. | `session-engine.ts:272` | 🟢 |
| IR-06 | A colisão de jogador considera **todos os personagens da campanha**, não apenas os participantes conectados; NPCs e elementos dinâmicos **não** bloqueiam. | `session-engine.ts:567` | 🟢 |
| IR-07 | Encerrar sessão força `LOCKED_NARRATION` e grava snapshot mesmo se já estava `closed` (idempotente). | `session-engine.ts:630-656` | 🟢 |
| IR-08 | **Arquivar** é reversível e não apaga nada; a lista padrão mostra só `active`. | `campaign.routes.ts:30` | 🟢 |
| IR-09 | Máximo de **8 participantes** por sessão. A checagem de lotação vem **antes** da detecção de reentrada, então um jogador já vinculado **não consegue reconectar via REST com a sala cheia** (`ROOM_FULL`). (Reconexão por WebSocket com token não passa por essa checagem.) | `session-engine.ts:246-256` | 🟢 |
| IR-10 | NPCs somem ao trocar de cenário (`npcs: []`); visibilidade dos elementos dinâmicos é **resetada** para o `visible` original do cenário. | `session-engine.ts:423-432` | 🟢 |
| IR-11 | Personagens fora do novo grid são realocados em **spawns round-robin pela ordem alfabética** (lista ordenada por nome). Dentro do grid, permanecem onde estavam. | `session-engine.ts:411-421`, `character.repository.ts:48` | 🟢 |
| IR-12 | `requestedDice` restringe **o tipo** que o jogador pode rolar; não limita a quantidade de rolagens. | `session-engine.ts:599` | 🟢 |
| IR-13 | Quando o Mestre reconecta após auto-lock, **o modo continua `LOCKED_NARRATION`**; o controle só volta quando ele libera. | `session-engine.ts:223-234` | 🟢 |
| IR-14 | Ao trocar de cenário, o cenário vira o **atual da campanha** (persiste para a próxima sessão). | `session-engine.ts:438` | 🟢 |
| IR-15 | Excluir personagem remove silenciosamente seu participante (cascade) e invalida o token do jogador. | `001_initial_schema.sql:90` | 🟢 |
| IR-16 | Salvar progresso na UI usa o cenário atual; falha de rede guarda rascunho e **o rascunho de memória sempre prevalece** sobre o servidor na próxima abertura. | `CampaignPrepPage.tsx:83` | 🟢 |
| IR-17 | Atributos nunca são validados contra `hp ≤ maxHp`. | `schemas.ts:108` | 🟡 |
| IR-18 | `PATCH` de cenário/personagem reaplica defaults do Zod (risco de sobrescrever dados). | `schemas.ts:106,134` | 🟡 |

## 4. Intenções não implementadas (equivalente a TODO)

| Intenção | Fonte | Estado |
|---|---|---|
| Assistente de IA (feature 002), `AI_PROVIDER`/`AI_API_KEY` | `.env.example`, `requirements.md` §8 | Reservado, sem código 🟢 |
| Login por e-mail/senha (`credentials`, `users.email/password_hash`) | `master-identity.ts:29` (comentário "Reservado…") | Esqueleto que sempre nega 🟢 |
| Entrada de jogadores por celular, escolha/criação guiada de personagem | `prd.md` §4, spec `mobile-player-controller` | Sem cliente 🟢 |
| Mesa compartilhada (`TABLETOP_VIEW`) | spec `shared-tabletop-2d` | Servidor sim, cliente não 🟢 |
| Estado `paused` de sessão | `schemas.ts:298` | Declarado, nunca atribuído 🟢 |
| Tipos distintos `MasterView`/`PublicTabletopView` para impedir vazamento em compilação | `investigation.md` §3 | Parcial: `MasterSessionState extends PublicSessionState`; o compilador não impede incluir campos privados no público 🟡 |
| Desempenho P95 ≤ 300/500 ms | `requirements.md` §6 | Sem medição ou teste 🔴 |

## 5. Lacunas que exigem decisão humana 🔴

1. **Modelo de confiança do WebSocket:** como autenticar o Mestre (token de sessão HTTP → handshake) mesmo no modo local? Como evitar que `sessionId` seja público (usar `roomCode`/id opaco)?
2. **Entrada de jogadores:** endpoint público `POST /join` por `roomCode` (+ nome) com limite de taxa, separado de `masterAuth`?
3. **Retomada por snapshot:** o snapshot deve ser restaurado (campanha/personagens/posições) ou é apenas histórico?
4. **Reentrada com sala cheia** (IR-09): deve ser permitida?
5. **Atributos e posição de personagem:** validar `hp ≤ maxHp` e posição contra o cenário ativo?
6. **Política de dados da IA:** `privateNotes` pode ser enviado ao provedor em nuvem?
