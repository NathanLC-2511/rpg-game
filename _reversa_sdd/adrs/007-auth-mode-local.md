# ADR-007: Autenticação do Mestre via AUTH_MODE (local primeiro)

- **Status:** Aceito (retroativo) · **Confiança:** 🟢 CONFIRMADO
- **Data da decisão:** 2026-12-03 (única entrega: commit `5b7ba35`)
- **Fontes:** `master-identity.ts`, `001_initial_schema.sql`, `requirements.md` RN-04/Q2

## Contexto
Mestre iniciante precisa de acesso imediato; login por e-mail/senha deve ser possível depois sem migração de dados (clarificação Q2).

## Decisão
Middleware `createMasterIdentityMiddleware`: em `local` injeta `local-master-1`; em `credentials` exige Bearer e hoje sempre nega. Tabela `users` e `owner_id` desde o dia 1; todas as consultas filtram por dono.

## Consequências
(+) Zero atrito local; dados já isolados por dono. (−) Em `local`, **qualquer cliente da rede** é Mestre (`HOST=0.0.0.0`). (−) `AUTH_MODE` inválido cai em `local` (falha aberta). (−) `credentials` não implementado: a entrada de jogadores (REST) fica inutilizável nesse modo (ACH-03).
