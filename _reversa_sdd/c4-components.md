# C4 — Nível 3: Componentes

> Arquiteto · 2026-12-04 · Containers detalhados: servidor Node e SPA. 🟢 salvo indicação.

## 1. Servidor (`apps/server/src`)
```mermaid
flowchart LR
  subgraph bootstrap
    idx["index.ts"] --> app["app.ts createServerApp"]
    app --> cfg["config/env.ts"]
    app --> dbm["db/database.ts + migrations"]
  end
  subgraph http["Camada HTTP"]
    mid["middleware/master-identity"]
    rc["campaign.routes"]
    rs["scenario.routes"]
    rch["character.routes"]
    rse["session.routes"]
    err["utils/errors errorHandler"]
  end
  subgraph dominio["Domínio"]
    cr["CampaignRepository"]
    sr["ScenarioRepository"]
    chr["CharacterRepository"]
    eng["SessionEngine"]
    st["LocalAssetStorage"]
  end
  subgraph rt["Tempo real"]
    gw["SessionGateway /session"]
  end
  app --> mid
  mid --> rc & rs & rch & rse
  rc --> cr & sr & chr & eng
  rs --> cr & sr & st
  rch --> cr & chr
  rch -. "onCharacterChanged" .-> gw
  rse --> eng & gw
  gw --> eng
  eng --> cr & sr & chr
  cr & sr & chr & eng --> sqlite[("SQLite")]
  rc & rs & rch & rse --> err
  log["utils/logger"] -.-> rc & rse & gw
```

| Componente | Responsabilidade | Acoplamento notável |
|---|---|---|
| `createServerApp` | Composição manual (DI por construtor), retorna `close()` | Aceita `overrides` (usado em testes) |
| `master-identity` | Identidade do Mestre por `AUTH_MODE` | Aplicado a **todas** as rotas `/api`, inclusive entrada de jogador |
| `*.routes` | Parse Zod, `requireOwned`, formato `{entidade}` | `campaign.routes` depende de 4 serviços (monta `CampaignDetail`) |
| `CampaignRepository` | Campanha, marcos, memória, snapshot | `SessionEngine.closeSession` o usa para snapshot |
| `ScenarioRepository` / `CharacterRepository` | CRUD + mapeamento JSON | `SessionEngine` altera posições diretamente (`updatePosition`) |
| `SessionEngine` | Regras da sessão | Escreve também em `campaigns` (`current_scenario_id`) e `characters` — **cruza agregados via SQL direto** 🟡 |
| `SessionGateway` | Papéis de socket, salas, comandos, timers | Recebe `engine` e `io`; expõe `broadcast*` às rotas |

## 2. SPA (`apps/web/src`)
```mermaid
flowchart TB
  main["main.tsx"] --> app["App.tsx ViewState"]
  app --> cp["CampaignsPage"]
  app --> pp["CampaignPrepPage"]
  app --> lp["LiveSessionPage"]
  pp --> sec["ScenarioEditorCanvas"]
  pp --> pmc["PixelMapCanvas"]
  lp --> pmc
  cp & pp & sec & lp --> api["api/client masterApi"]
  lp --> sock["api/socket createMasterSocket"]
  cp & pp --> draft["utils/draftStorage"]
  pmc & sec -.-> shared["@rpg-game/shared tilesets/tipos"]
```

| Componente | Responsabilidade |
|---|---|
| `App` | Máquina de navegação por estado (sem router, sem rota `/join`) |
| `CampaignsPage` | Lista, assistente de criação em 2 passos, arquivar |
| `CampaignPrepPage` | Abas marcos/cenários/memória/personagens, snapshot, iniciar sessão |
| `LiveSessionPage` | Painel ao vivo (socket Mestre, heartbeat, comandos) |
| `PixelMapCanvas` | Renderizador de cenário em 7 camadas (reutilizável para a mesa futura) |
| `ScenarioEditorCanvas` | Editor com 4 pincéis, resize, upload |
| `api/client` | HTTP com timeout e `ApiError`; **sem camada de cache/estado** (cada página mantém o seu) |
