# Arquitetura — RPG Game

> Arquiteto · 2026-12-04 · Síntese de Scout, Arqueólogo e Detetive. 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA.
> Diagramas: [c4-context](c4-context.md) · [c4-containers](c4-containers.md) · [c4-components](c4-components.md) · [erd-complete](erd-complete.md) · Integrações e dívidas: [integrations](integrations.md) · Impacto: [traceability/spec-impact-matrix](traceability/spec-impact-matrix.md)

## 1. Visão

Monólito modular em TypeScript, executado como **um único processo Node** (API REST + WebSocket + SPA estática) sobre SQLite embutido, pensado para rodar no computador do Mestre e ser acessado pela LAN. Hoje só o **lado do Mestre** tem interface; mesa compartilhada e controle de jogador existem apenas como protocolo no servidor. 🟢

```mermaid
flowchart LR
  M[Mestre navegador] -->|HTTP + WS| P[Processo Node unico]
  P --> D[(SQLite WAL)]
  P --> U[(uploads)]
  T[Mesa publica] -.sem cliente.-> P
  J[Jogadores celular] -.sem cliente.-> P
  P -.reservado.-> IA[IA em nuvem]
```

## 2. Camadas e estilos

| Camada | Implementação | Estilo |
|---|---|---|
| Apresentação | React 19 SPA, navegação por estado, Canvas 2D | Páginas grandes com estado local; sem router/store |
| Transporte | Express 5 (rotas finas) + Socket.IO (gateway) | Controladores sem regra de negócio, exceto `campaign.routes` (monta `CampaignDetail`/`Context`) |
| Domínio | `SessionEngine` (regras de sessão) + repositórios por agregado | Engine autoritativo; repositórios com SQL direto |
| Persistência | `node:sqlite` síncrono, migrações SQL | Colunas `*_json` para estruturas aninhadas |
| Contratos | `@rpg-game/shared` (Zod + tipos + catálogo) | Fonte única para cliente e servidor |

Padrões identificados: composição manual por construtor (sem container DI), *Repository*, *State Machine* autoritativa, *Projection* pública/privada, *Ports & Adapters* parcial (`AssetStorage`), *Draft-on-failure* no cliente. 🟢

## 3. Fluxos de ponta a ponta

**Preparação (HTTP):** SPA → `masterApi` → rota → Zod → `requireOwned` → repositório → SQLite → JSON → SPA (timeout 5 s, rascunho local em falha).

**Sessão ao vivo (WS):** SPA abre socket `HOST_MASTER` → gateway envia `master_state` → Mestre emite `master:*` → Zod → `SessionEngine` (transação/validação) → evento em `session_events` → `broadcastState` (público + master) → `ack`.

**Ação de jogador (WS, hoje sem UI):** `PLAYER`+token → `player:move|roll_dice` → engine valida modo/permissões/colisão/dado → broadcast; falhas retornam `ACTION_LOCKED`, `TILE_*`, `OUT_OF_BOUNDS`, `INVALID_DICE`.

**Queda do Mestre:** desconexão → timer 10 s → `LOCKED_NARRATION` + aviso à mesa (ver [state-machines](state-machines.md)).

## 4. Atributos de qualidade

| Atributo | Estado | Evidência |
|---|---|---|
| Segurança | 🔴 Frágil fora de LAN confiável | ACH-01/02/03/15, `HOST=0.0.0.0`, CORS aberto, sem rate limit |
| Integridade de dados | 🟡 Boa em FK/CASCADE; fraca em referências lógicas e enums | ERD §Cardinalidades |
| Testabilidade | 🟡 Engine e API testáveis (injeção de `overrides`, SQLite `:memory:`); front sem testes | 3 testes servidor, 0 web/shared |
| Desempenho | 🔴 Não medido (metas P95 300/500 ms sem verificação); SQLite síncrono e N+1 em `listByOwner` aceitáveis no porte atual | `requirements.md` RNF |
| Escalabilidade | 🔴 Monoprocesso: estado em memória (timers, rolagem, conexão) e salas locais do Socket.IO | `session-engine.ts`, `gateway` |
| Observabilidade | 🟡 Logs JSON de eventos-chave + `session_events`; sem métricas/trace | `logger.ts` |
| Manutenibilidade | 🟡 Módulos claros; arquivos grandes (engine 753, páginas 590–769) | wc |
| Portabilidade | 🟢 Config por env; sem Docker/CI; requer Node ≥ 24 | `.env.example` |

## 5. Decisões de arquitetura
Ver [adrs/](adrs/README.md) (12 ADRs retroativos).

## 6. Riscos arquiteturais priorizados

| Prioridade | Risco | Mitigação sugerida (para o Revisor/forward) |
|---|---|---|
| P0 | Qualquer espectador vira Mestre (ACH-01) | Emitir token de sessão do Mestre via HTTP e exigi-lo no handshake; não expor `sessionId` no estado público (usar `roomCode`) |
| P0 | Estado público vaza segredos de cena (ACH-02/15) | Projeção pública explícita: remover `dynamicElements` ocultos, `spawnPoints` e NPCs `visible=false` do payload |
| P1 | Jornada do jogador inexistente (ACH-10/03) | Endpoint público `join` por `roomCode`+nome (com rate limit) e rota `/join/:code` no SPA |
| P1 | Sem rede de segurança (testes web/shared, CI) | Teste de handshake hostil; CI com `npm test` e `typecheck` |
| P2 | Estado volátil sem recuperação | Persistir `master_connected`/último heartbeat; reavaliar no boot |
| P2 | Referências sem FK / defaults de PATCH | `CHECK`/FK/`UNIQUE` em nova migração; schemas `update` sem defaults |
| P3 | Snapshot não restaurável | Definir se é histórico ou ponto de restauração (decisão de produto) |

## 7. Estado da implementação vs. escopo do PRD

| Capacidade do PRD | Implementado |
|---|---|
| Gestão de múltiplas campanhas, marcos, memória | 🟢 |
| Cenários 2D híbridos + editor | 🟢 |
| Painel do Mestre ao vivo, controle de turnos | 🟢 |
| Sessão em tempo real (servidor) | 🟢 |
| Mesa compartilhada 2D (cliente) | 🔴 |
| Entrada e controle pelo celular (cliente) | 🔴 |
| Seleção/criação guiada de personagem pelo jogador | 🔴 |
| Assistente de IA | 🔴 (contrato de contexto pronto) |
