# C4 — Nível 2: Containers

> Arquiteto · 2026-12-04 · 🟢 salvo indicação.

```mermaid
flowchart TB
  subgraph browser["Navegador do Mestre"]
    spa["SPA React 19 + Vite 6 + Tailwind 4<br/>apps/web (Canvas 2D)"]
    ls[("localStorage<br/>rascunhos rpg_draft:*")]
  end
  subgraph node["Processo Node.js >= 24 (porta única 3000)"]
    api["API REST Express 5<br/>/api/* + /uploads + SPA estático"]
    rt["Gateway Socket.IO 4<br/>namespace /session"]
    eng["SessionEngine<br/>(regras autoritativas)"]
    repos["Repositórios<br/>campaigns / characters / scenarios"]
    store["LocalAssetStorage"]
    db[("SQLite node:sqlite WAL<br/>data/rpg-game.db")]
    files[("data/uploads/<uuid>.png|jpg|webp")]
  end
  shared["@rpg-game/shared<br/>Zod + tipos + tilesets (biblioteca)"]

  spa -- "HTTP JSON (timeout 5s)" --> api
  spa -- "WebSocket auth HOST_MASTER" --> rt
  spa --> ls
  api --> repos
  api --> eng
  api --> store
  rt --> eng
  eng --> repos
  repos --> db
  eng --> db
  store --> files
  api -. "importa" .-> shared
  rt -. "importa" .-> shared
  spa -. "importa" .-> shared
```

| Container | Tecnologia | Responsabilidade | Dados |
|---|---|---|---|
| SPA do Mestre | React 19, Vite 6, Tailwind 4, socket.io-client | Campanhas, preparação, painel ao vivo, editor de cenário | `localStorage` (rascunhos) |
| API REST | Express 5, multer, cors, Zod | CRUD, upload, entrada/saída de sessão, estáticos, SPA fallback | — |
| Gateway tempo real | Socket.IO 4 | Handshake por papel, salas, comandos, broadcast, timer de auto-lock | `masterSockets`, `masterDropTimers` (memória) |
| SessionEngine | TypeScript puro sobre `DatabaseSync` | Estado de sessão autoritativo | `masterConnectedMap`, `lastRollMap` (memória) |
| Persistência | SQLite (WAL) | 10 tabelas | `data/rpg-game.db` |
| Assets | Sistema de arquivos | Imagens de cenário | `data/uploads/` |
| Shared | TypeScript/Zod | Contratos únicos | build em `dist/` |

**Implantação:** um único processo (`npm start`) serve API, WebSocket e SPA; sem Docker, sem CI/CD. 🟢 Escala horizontal inviável sem trocar SQLite e mover estado volátil/salas para infraestrutura compartilhada (adapter do Socket.IO). 🟡
