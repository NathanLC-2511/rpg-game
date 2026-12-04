# Investigation: Painel e Fluxo do Mestre de Campanha

> Identificador: `001-painel-do-mestre`
> Data: `2026-12-03`
> Fonte base: `_reversa_forward/001-painel-do-mestre/requirements.md` e `_reversa_sdd/sdd/*.md`

## 1. Contexto do ambiente verificado

- **Runtime local disponível:** Node.js `v24.22.0` e npm `11.19.1` (verificados no workspace).
- **Suporte nativo verificado:** Módulo embutido `node:sqlite` (`DatabaseSync`) disponível nativamente sem necessidade de compilação C++ (`node-gyp`) ou instalação de serviço externo de banco de dados.
- **Estado do repositório:** Projeto greenfield limpo contendo apenas artefatos do framework Reversa (`.reversa/`, `_reversa_sdd/`, `_reversa_forward/`).

## 2. Alternativas arquiteturais avaliadas

### 2.1 Persistência (Local primeiro + pronto para hospedagem web)

| Opção | Prós | Contras | Veredito |
|-------|------|---------|----------|
| **SQLite nativo (`node:sqlite`) com camada de repositório** | Zero configuração para o mestre local, ACID com modo WAL, P95 < 10 ms, sem dependências nativas quebráveis, roda perfeitamente em VPS/Fly/Render com volume persistente. | Escala horizontal multi-instância exigiria migrar o adaptador para PostgreSQL/LibSQL. | **Escolhida** (interface de repositório desacoplada protege migração futura). |
| PostgreSQL + Docker Compose | Padrão corporativo pronto para nuvem. | Exige Docker ou instalação local complexa para um mestre iniciante em computador/web. | Descartada para v1. |
| Arquivos JSON em disco | Simples no início. | Risco de corrupção em escritas concorrentes e consultas complexas em histórico/marcos. | Descartada. |

### 2.2 Comunicação em tempo real (Painel do Mestre ↔ Mesa ↔ Celulares)

| Opção | Prós | Contras | Veredito |
|-------|------|---------|----------|
| **Socket.IO sobre servidor HTTP Express único** | Reconexão automática com backoff embutida, salas nativas (`room_code`), heartbeat configurável, fallback automático em redes Wi-Fi restritas, mesma porta da API e do frontend. | Pequeno overhead de protocolo em comparação a WebSocket bruto. | **Escolhida** (alta confiabilidade para celulares em Wi-Fi doméstico e deploy web). |
| WebSocket nativo (`ws`) | Protocolo enxuto. | Exige implementar manualmente reconexão, salas, heartbeats e fallback de transporte. | Descartada. |
| Server-Sent Events (SSE) + POST | Simples para leitura unidirecional. | Menos ergonômico para telemetria bidirecional de presença/heartbeat e comandos de baixa latência. | Descartada. |

### 2.3 Renderização e edição de cenários 2D híbridos

| Opção | Prós | Contras | Veredito |
|-------|------|---------|----------|
| **HTML5 Canvas 2D nativo (`imageSmoothingEnabled = false`)** | Zero dependência pesada, controle exato de pixel art nítido, simples de combinar grade de tileset + imagem de fundo + overlays de obstáculos/tokens/elementos dinâmicos. | Animações muito complexas exigiriam utilitários próprios (desnecessários na v1). | **Escolhida** (alinhada ao escopo enxuto e rápido). |
| Phaser 3 / PixiJS | Recursos ricos de jogos complexos. | Bundle maior e complexidade desnecessária para editor de grade/mapa do painel do mestre. | Descartada para v1 (pode ser adotada isoladamente na Mesa Compartilhada futura se necessário). |

### 2.4 Autenticação preparada (`AUTH_MODE`)

| Opção | Prós | Contras | Veredito |
|-------|------|---------|----------|
| **Middleware `resolveMasterIdentity` com `AUTH_MODE=local \| credentials`** | Acesso imediato sem login no computador local (decisão Q2 `2d`), mantendo `users`, `owner_id` e cabeçalho de sessão prontos para ativar e-mail/senha com `scrypt`/JWT ou cookie HTTP-only depois. | Exige disciplina de nunca omitir `owner_id` nas queries desde o dia 1. | **Escolhida**. |

## 3. Padrões aplicáveis

- **State Machine autoritativa no servidor:** Toda transição (`LOCKED_NARRATION` ↔ `PLAYER_TURN` ↔ `FREE_EXPLORATION`) e validação de permissão ocorre em um `SessionEngine` puro e testável, separado da camada de transporte Socket.IO.
- **Projeção pública vs. privada (`MasterView` vs. `PublicTabletopView`):** Tipos distintos no `packages/shared` impedem em tempo de compilação que campos privados (`private_notes`, `hidden_milestones`, `lore_summary`) vazem no broadcast público.
- **Validação de entrada na borda (Zod):** Todo payload HTTP e evento WebSocket passa por schema Zod compartilhado antes de atingir serviços ou banco.
- **Armazenamento abstraído (`AssetStorage`):** Upload de imagem de cenário validado por MIME + tamanho (≤ 5 MB) e gravado sob nome UUID, retornando URL relativa `/uploads/<id>.<ext>`.
- **Preparo explícito para Feature `002` (Assistente de IA):** A tabela `campaign_memory` e o contrato `GET /api/campaigns/:id/context` já entregam o pacote estruturado que a feature `002` enviará para a API de IA em nuvem (via variável de ambiente `AI_API_KEY` / `AI_PROVIDER`).

## 4. Estrutura proposta do repositório

```text
apps/
  server/               # Express + Socket.IO + node:sqlite + AssetStorage
    src/
      config/           # Variáveis de ambiente (.env)
      db/               # Conexão SQLite, runner e migrações SQL
      middleware/       # resolveMasterIdentity, upload, errorHandler
      modules/
        campaigns/      # Campanhas, marcos, memória, contexto e snapshot
        scenarios/      # Cenários 2D híbridos (tilemap + image_grid) e uploads
        characters/     # Gestão de personagens vinculados à campanha
        sessions/       # SessionEngine, salas, turnos, heartbeat e Socket.IO
  web/                  # React + Vite + Tailwind + Canvas 2D (Painel do Mestre)
    src/
      api/              # Cliente HTTP e Socket.IO tipado
      components/       # Wizard de campanha, Editor 2D híbrido, Controles Ao Vivo
      pages/            # Lista de campanhas, Preparação da Campanha, Sessão Ao Vivo
packages/
  shared/               # Tipos TypeScript, schemas Zod e catálogo de tilesets pixel art
data/                   # Runtime (ignorado no git): rpg-game.db e uploads/
```
