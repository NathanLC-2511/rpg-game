# ADR-003: Tempo real com Socket.IO no mesmo servidor HTTP

- **Status:** Aceito (retroativo) · **Confiança:** 🟢 CONFIRMADO
- **Data da decisão:** 2026-12-03 (única entrega: commit `5b7ba35`)
- **Fontes:** `app.ts`, `session.gateway.ts`, `investigation.md` §2.2

## Contexto
Painel do Mestre, mesa e celulares precisam de sincronização bidirecional, salas e reconexão em Wi-Fi doméstico.

## Decisão
Socket.IO acoplado ao servidor Express único, namespace `/session`, salas `session:<id>:public|master|player:<pid>`, *acks* nos comandos. Alternativas descartadas: `ws` cru e SSE+POST.

## Consequências
(+) Reconexão, salas e fallback prontos; mesma porta de API e SPA. (−) O papel do socket é declarado pelo cliente no handshake, sem autenticação do Mestre (ACH-01). (−) Estado de conexão do Mestre é volátil (reinício do servidor o perde).
