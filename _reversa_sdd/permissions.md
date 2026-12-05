# Matriz de Permissões — RPG Game

> Gerado pelo Detetive em 2026-12-04. Fonte: `master-identity.ts`, `app.ts`, rotas e `session.gateway.ts`. Não há RBAC por `users.role` — apenas um papel (`master`) e papéis de socket. 🟢 salvo indicação.

## 1. Atores
| Ator | Como é determinado | Credencial verificada |
|---|---|---|
| **Cliente HTTP (qualquer um)** | `AUTH_MODE=local`: middleware injeta `local-master-1` | **Nenhuma** |
| Cliente HTTP em `credentials` | exige `Bearer`, sempre 401 | inexistente |
| **Socket `HOST_MASTER`** | `auth.role` do handshake | **Nenhuma** (ACH-01) |
| **Socket `TABLETOP_VIEW`** | `auth.role` | Nenhuma (intencional: público) |
| **Socket `PLAYER` com token** | `auth.role` + `playerToken` validado em `session_participants` | Token de 192 bits |
| **Socket `PLAYER` sem token válido** | idem sem match | — (age como espectador) |

## 2. HTTP `/api` — todas exigem `masterAuth` exceto onde indicado
| Operação | local (v1) | credentials | Verificação de dono da campanha |
|---|---|---|---|
| `GET /api/health` | qualquer um | qualquer um | — |
| `GET /uploads/*` (estático) | qualquer um | qualquer um | — (URL por UUID) |
| `GET/POST /campaigns`, `GET/PATCH /campaigns/:id` | qualquer um | negado | `owner_id` ✅ |
| Marcos, memória, snapshot, context | qualquer um | negado | ✅ |
| Cenários CRUD, personagens CRUD | qualquer um | negado | ✅ (`requireOwned`) |
| `POST /uploads/scenario-image` | qualquer um | negado | — (global) |
| `POST /campaigns/:id/sessions` | qualquer um | negado | ✅ (no engine) |
| `POST /sessions/:id/close` | qualquer um | negado | ✅ |
| `POST /sessions/:id/participants` (**entrada de jogador**) | qualquer um | **ninguém consegue entrar** | ❌ |
| `POST /sessions/:id/participants/:pid/release` | qualquer um | negado | ❌ |

## 3. Socket.IO `/session`
| Evento / recurso | HOST_MASTER | TABLETOP_VIEW | PLAYER c/ token | PLAYER s/ token |
|---|---|---|---|---|
| Receber `session:state` (público) | ✅ | ✅ | ✅ | ✅ |
| Receber `session:master_state` (notas privadas, lore, marcos, eventos) | ✅ | ❌ | ❌ | ❌ |
| `master:set_control_mode` | ✅ | ❌ FORBIDDEN | ❌ | ❌ |
| `master:set_player_permissions` | ✅ | ❌ | ❌ | ❌ |
| `master:change_scenario` | ✅ | ❌ | ❌ | ❌ |
| `master:update_dynamic_scene` | ✅ | ❌ | ❌ | ❌ |
| `master:move_token` | ✅ | ❌ | ❌ | ❌ |
| `master:heartbeat` | ✅ | ignorado | ignorado | ignorado |
| `player:move` | ❌ | ❌ | ✅ se `can_move=1` e modo ≠ LOCKED | ❌ FORBIDDEN |
| `player:roll_dice` | ❌ | ❌ | ✅ se `can_roll_dice=1` (+ dado solicitado) | ❌ FORBIDDEN |
| Receber `session:dice_rolled` | ✅ | ✅ (sala pública) | ✅ | ✅ |

> **Efetivo vs. projetado:** a coluna HOST_MASTER vale para **qualquer cliente que declare o papel**. Dado que `sessionId` está em `PublicSessionState`, qualquer espectador pode escalar para Mestre (ACH-01).

## 4. Restrições de dados (o que cada visão enxerga)
| Dado | Mestre | Público (mesa/jogadores) |
|---|---|---|
| `privateNotes`, `loreSummary`, `milestones`, `recentEvents` | ✅ | ❌ (🟢 filtrado em `getPublicState`) |
| `playerToken` | — (não exposto nem ao Mestre no estado) | ❌ |
| `sessionId` | ✅ | ⚠️ exposto (habilita ACH-01) |
| Elementos dinâmicos ocultos (`visible=false`) e `spawnPoints` | ✅ | ⚠️ **presentes no payload** (ACH-02); ocultos só na renderização |
| NPCs com `visible=false` | ✅ (em `dynamicOverrides.npcs`) | ⚠️ `dynamicOverrides.npcs` completo também vai no público; só `tokens` filtra `visible` 🟢 |
| Notas/atributos de personagem | ✅ via REST | `characterName`/`spriteId` apenas |

> Novo achado **ACH-15 🟢**: `PublicSessionState.dynamicOverrides` devolve o array `npcs` inteiro, **incluindo NPCs `visible=false`**, apesar de `tokens` filtrá-los.

## 5. Matriz resumida por decisão de projeto (RN-06/RN-07)
| Princípio | Status |
|---|---|
| Só o Mestre muda modo/permissões/cena | 🟢 aplicado por papel de socket, 🔴 papel não autenticado |
| Servidor valida movimento e dados | 🟢 |
| Privacidade de notas na visão pública | 🟢 contra clientes legítimos, 🔴 contra clientes hostis |
| Mestre pode agir em campanhas só dele | 🟢 REST; 🟡 socket sem checar dono |
| Jogador só controla o próprio personagem | 🟢 (participantId vem do token, não do payload) |
