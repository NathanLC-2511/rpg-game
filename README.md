# RPG Game — Painel e Fluxo do Mestre de Campanha

Sistema web de RPG 2D em pixel art com suporte a múltiplas campanhas, cenários dinâmicos híbridos (grade pixel art + imagem personalizada), memória narrativa estruturada e controle de sessões em tempo real.

## Requisitos

- **Node.js** `>= 24.0.0` (usa `node:sqlite` nativo, zero setup de banco local)
- **npm** `>= 10`

## Como executar localmente

```bash
# 1. Instalar dependências
npm install

# 2. (Opcional) Copiar variáveis de ambiente
cp .env.example .env

# 3. Rodar em desenvolvimento (backend + frontend com HMR)
npm run dev

# Ou compilar e rodar tudo em uma única porta (pronto para rede Wi-Fi e deploy web)
npm run build
npm start
```

Acesse `http://localhost:3000` (ou o endereço da rede Wi-Fi exibido no terminal ao iniciar).

## Scripts principais

- `npm run dev` — inicia servidor (`:3000`) e frontend Vite (`:5173` com proxy) em paralelo
- `npm run build` — compila `@rpg-game/shared`, `@rpg-game/web` e `@rpg-game/server`
- `npm start` — sobe o servidor unificado servindo API, Socket.IO, uploads e interface web em porta única
- `npm test` — executa toda a suíte de testes automatizados (API HTTP, `SessionEngine` e Socket.IO)
- `npm run typecheck` — verifica tipagem TypeScript em todos os workspaces

## Arquitetura do monorepo

- `packages/shared` — tipos TypeScript, schemas Zod compartilhados e catálogo inicial de tilesets/sprites pixel art
- `apps/server` — Express + Socket.IO + SQLite (`node:sqlite`, WAL) + `AssetStorage` local (até 5 MB) + máquina de estados autoritativa da sessão
- `apps/web` — React + Vite + Tailwind CSS + HTML5 Canvas 2D (`imageSmoothingEnabled = false`)
