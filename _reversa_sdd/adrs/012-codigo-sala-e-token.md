# ADR-012: Código de sala de 6 caracteres e token de jogador

- **Status:** Aceito (retroativo) · **Confiança:** 🟢 CONFIRMADO
- **Data da decisão:** 2026-12-03 (única entrega: commit `5b7ba35`)
- **Fontes:** `session-engine.ts:25-108,270-281`, `session.gateway.ts:139-151`

## Contexto
Entrada rápida pelo celular e reconexão sem cadastro.

## Decisão
Sala identificada por código de 6 chars (alfabeto de 32 símbolos sem ambíguos, `crypto.randomInt`) e link `/join/<codigo>`. Cada participante recebe `player_token` (24 bytes aleatórios, 48 hex) usado como credencial no handshake PLAYER.

## Consequências
(+) 32⁶ ≈ 1,07 bi de combinações com verificação de unicidade; token forte. (−) `/join/<codigo>` não tem cliente (ACH-10). (−) A entrada exige `masterAuth` (ACH-03) e a reentrada devolve o mesmo token a quem chamar (IR-01). (−) Sem expiração do token nem limite de tentativas.
