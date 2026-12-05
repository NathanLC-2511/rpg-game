# Fluxogramas — módulo `web`

> Arqueólogo · 2026-12-04 · Fonte: `apps/web/src`. 🟢

## 1. Navegação
```mermaid
stateDiagram-v2
  [*] --> campaigns
  campaigns --> prep: abrir ou criar campanha
  prep --> campaigns: voltar
  prep --> live: iniciar sessão ao vivo
  live --> prep: sessão encerrada ou sair
```
URL `/join/<CODE>` não tem tratamento: cai no fallback da SPA e mostra `campaigns` (ACH-10).

## 2. Cliente HTTP com rascunho local
```mermaid
flowchart TD
  A[Ação do Mestre] --> B[request: timeout 5s / upload 15s]
  B -- ok --> C[clearDraft + atualiza UI]
  B -- timeout 408 / rede 0 / erro --> D[saveDraft em localStorage]
  D --> E[Mensagem: dados preservados localmente]
  F[loadCampaign] --> G{rascunho memory existe?}
  G -- sim --> H[usa rascunho local acima do servidor]
  G -- não --> I[usa memória do servidor]
```

## 3. Painel ao vivo
```mermaid
sequenceDiagram
  participant UI as LiveSessionPage
  participant S as Socket /session
  UI->>S: connect HOST_MASTER sessionId
  S-->>UI: session:master_state
  loop a cada 3 s
    UI->>S: master:heartbeat
  end
  UI->>S: master:* comando + ack
  S-->>UI: ack ok/erro e novo session:master_state
  S-->>UI: session:closed -> onExitSession
```

## 4. Movimento de token pelo Mestre
```mermaid
flowchart TD
  K[Clique no canvas] --> A{Token selecionado?}
  A -- sim --> M[emit master:move_token para a célula e limpa seleção]
  A -- não --> B{Há token na célula?}
  B -- sim --> S[seleciona token]
  B -- não --> N[nada]
```

## 5. Editor de cenário
```mermaid
flowchart TD
  T[Ferramenta] --> A{tile, obstacle, spawn, dynamic}
  A -- tile --> B[pinta ground x,y só em tilemap]
  A -- obstacle --> C[alterna obstáculo, arraste só adiciona]
  A -- spawn --> D[alterna spawn só clique]
  A -- dynamic --> E[alterna elemento oculto com id el-Date.now]
  R[Resize 6-40 x 6-30] --> R1[recorta ground, obstáculos, elementos e spawns fora do grid]
  U[Upload imagem] --> U1{>5 MB?}
  U1 -- sim --> UE[erro local]
  U1 -- não --> U2[POST upload -> mode=image_grid, theme=custom]
  SV[Salvar] --> SV1{nome>=2 e image_grid com imagem?}
  SV1 -- não --> SE[erro]
  SV1 -- sim --> SV2[POST/PATCH cenário]
```

## 6. Renderização (`PixelMapCanvas`)
```mermaid
flowchart TD
  A[1 fundo: tilemap ou imagem] --> B[2 obstáculos]
  B --> C[3 spawns se showHiddenForMaster]
  C --> D[4 elementos dinâmicos: ocultos só para Mestre, alfa 0.45]
  D --> E[5 grade]
  E --> F[6 tokens + nome 8 chars]
  F --> G[7 atmosfera: night, fog, tension]
```
