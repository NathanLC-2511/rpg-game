# C4 — Nível 1: Contexto

> Arquiteto · 2026-12-04 · 🟢 salvo indicação.

```mermaid
flowchart TB
  mestre["Mestre de Campanha<br/>(persona 1, navegador desktop)"]
  mesa["Mesa compartilhada (TABLETOP_VIEW)<br/>tela pública do grupo"]
  jogador["Jogadores (iniciante e experiente)<br/>navegador de celular"]
  sistema["RPG Game<br/>Sistema web de RPG 2D pixel art"]
  ia["Provedor de IA em nuvem<br/>(feature 002, NÃO implementado)"]
  fs[("Disco local<br/>data/rpg-game.db + data/uploads")]

  mestre -- "HTTP /api + WebSocket /session" --> sistema
  mesa -. "WebSocket /session (sem cliente implementado)" .-> sistema
  jogador -. "REST entrada + WebSocket PLAYER (sem cliente implementado)" .-> sistema
  sistema -- "SQLite + arquivos" --> fs
  sistema -. "HTTPS + chave AI_API_KEY (reservado)" .-> ia
```

| Ator / sistema | Tipo | Estado | Observação |
|---|---|---|---|
| Mestre | Pessoa | 🟢 Implementado | Único usuário com UI (SPA React). Autenticação: `AUTH_MODE=local` (sem login). |
| Mesa compartilhada | Pessoa/tela | 🔴 Só servidor | `TABLETOP_VIEW` existe no gateway, sem cliente. |
| Jogadores | Pessoa | 🔴 Só servidor | `PLAYER` + token existem; sem tela, sem `/join/:code`. |
| Provedor de IA | Sistema externo | 🔴 Não implementado | `AI_PROVIDER`/`AI_API_KEY` apenas em `.env.example`; contrato de entrada = `GET /campaigns/:id/context`. |
| Disco local | Armazenamento | 🟢 | SQLite WAL + uploads de imagens (UUID). |

Fronteira de rede: o servidor escuta em `HOST=0.0.0.0` (LAN) e publica `PUBLIC_BASE_URL` com o IPv4 detectado; **nenhuma integração externa em operação**.
