# Roadmap: Painel e Fluxo do Mestre de Campanha

> Identificador: `001-painel-do-mestre`
> Data: `2026-12-03`
> Requirements: `_reversa_forward/001-painel-do-mestre/requirements.md`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA

## 1. Resumo da abordagem

🟡 Como o projeto é greenfield ancorado nas specs SDD de `_reversa_sdd/`, esta feature estabelece a fundação full-stack do **RPG Game** e entrega integralmente a área operacional do Mestre de Campanha (`RF-01` a `RF-09`, excluindo a chamada ativa à IA reservada para a feature `002`). A arquitetura adota um monorepo TypeScript (`packages/shared`, `apps/server`, `apps/web`) servido em uma única porta configurável por variáveis de ambiente: o backend em Node.js + Express + Socket.IO mantém a máquina de estados autoritativa da sessão, a persistência em SQLite nativo (`node:sqlite`) com camada de repositório desacoplada e o armazenamento de uploads de cenários via abstração `AssetStorage`; o frontend em React + Vite + Tailwind + HTML5 Canvas 2D entrega o assistente guiado de campanhas/marcos, o editor híbrido de cenários 2D (grade pixel art + imagem personalizada), a edição da memória narrativa ("Bíblia da Campanha") e o painel ao vivo de controle de turnos e cenários.

## 2. Princípios aplicados

| Princípio | Como a feature se relaciona | Status |
|-----------|------------------------------|--------|
| Princípios do projeto (`.reversa/principles.md`) | Arquivo `.reversa/principles.md` ausente neste repositório; nenhum conflito identificado. | respeita |
| Diretriz SDD: Separação Mestre vs. Visão Pública (`_reversa_sdd/sdd/shared-tabletop-2d.md#15`) | Todo payload enviado aos canais de mesa/jogadores passa por projetor público explícito que remove notas privadas e marcos ocultos. | respeita |
| Diretriz SDD: Validação autoritativa no servidor (`_reversa_sdd/sdd/realtime-session-turn-control.md#15`) | Máquina de estados de turno, colisões e rolagens de dados são validadas e geradas exclusivamente no servidor (`crypto.randomInt`). | respeita |

## 3. Decisões técnicas

| ID | Decisão | Justificativa | Alternativas descartadas | Confidência |
|----|---------|----------------|--------------------------|-------------|
| D-01 | Monorepo TypeScript (`packages/shared`, `apps/server`, `apps/web`) com validação Zod compartilhada | Elimina divergência de contratos REST e WebSocket entre servidor, painel do mestre e futuras telas da mesa e celular. | Repositórios separados; JavaScript sem tipagem | 🟡 |
| D-02 | Servidor único Node.js + Express + Socket.IO servindo API REST, WebSocket, uploads e build estático na mesma porta (`PORT`, padrão `3000`) | Facilita execução local na rede Wi-Fi de casa (uma única URL para os celulares) e simplifica deploy futuro em hospedagem web sem atrito de CORS. | Dois servidores separados em portas distintas; polling HTTP | 🟡 |
| D-03 | Persistência inicial em SQLite usando módulo nativo `node:sqlite` (`DatabaseSync` em modo WAL) atrás de interfaces de repositório | Zero instalação de banco no computador do mestre, P95 < 10ms, 100% compatível com Node v24 instalado e migrável para PostgreSQL sem alterar casos de uso. | PostgreSQL obrigatório no local; JSON em arquivo único sem transação | 🟡 |
| D-04 | Renderização e editor de cenários 2D híbridos em HTML5 Canvas 2D (`imageSmoothingEnabled = false`) | Suporta nativamente grade de tilesets pixel art pré-definidos e sobreposição de grade lógica/obstáculos sobre imagem de fundo enviada pelo mestre com baixo peso de bundle. | Phaser/PixiJS completos nesta v1; DOM com centenas de `<div>` | 🟡 |
| D-05 | Abstração `AssetStorage` gravando uploads em disco local (`data/uploads/`) com validação de MIME e limite de 5 MB | Atende ao cenário local imediato e permite trocar para armazenamento em objeto na nuvem (S3/R2) via variável de ambiente sem mudar a API. | Salvar binários base64 dentro do banco SQLite | 🟡 |
| D-06 | Middleware `resolveMasterIdentity` com `AUTH_MODE=local` padrão vinculando `owner_id` na tabela `users` | Entrega acesso livre local imediato (esclarecimento Q2 `2d`) preservando chave estrangeira e contratos prontos para ativar login por e-mail/senha depois. | Ignorar conceito de usuário/proprietário no schema inicial | 🟡 |
| D-07 | Persistência imediata de `campaign_memory` e endpoint de contexto estruturado (`GET /api/campaigns/:id/context`) | Prepara o contrato exato que o Assistente de IA (feature `002`, API em nuvem via env var) consumirá sem retrabalho de schema. | Adiar modelagem de memória narrativa para a feature `002` | 🟡 |

## 4. Premissas

| Premissa | Origem (`requirements.md` seção) | Risco se errada |
|----------|----------------------------------|-----------------|
| Nenhum marcador `[DÚVIDA]` permanece em aberto após `/reversa-clarify` (`2026-12-03`). | Seção 9 (`Esclarecimentos`) e Seção 10 (`Lacunas`) | Baixo — todas as 5 decisões críticas foram confirmadas pelo usuário. |
| O catálogo inicial de peças pixel art da v1 será composto por tilesets procedurais/SVG/Canvas embutidos (ex.: taverna, floresta, masmorra) sem depender de licenças externas pagas. | `_reversa_sdd/sdd/shared-tabletop-2d.md#14. Open Questions (OQ-02)` | Baixo — arquitetura permite plugar spritesheets PNG externos posteriormente sem alterar o formato do `Scenario2D`. |

## 5. Delta arquitetural

| Componente | Arquivo de origem no legado | Tipo de mudança | Resumo |
|------------|------------------------------|-----------------|--------|
| Gestão de Campanhas e Personagens | `_reversa_sdd/sdd/campaign-character-management.md` | componente-novo | Implementa CRUD isolado de campanhas, marcos ordenados, snapshot de retomada, gestão de personagens pelo mestre e endpoint de contexto estruturado. |
| Memória Narrativa (base para Assistente de IA) | `_reversa_sdd/sdd/ai-story-scenario-assistant.md` | componente-novo | Implementa persistência e edição manual da `CampaignMemory` e estrutura `Scenario2D` híbrida; chamadas à API de IA ficam fora desta entrega (feature `002`). |
| Sessão em Tempo Real e Controle de Turnos | `_reversa_sdd/sdd/realtime-session-turn-control.md` | componente-novo | Implementa motor de salas com código de 6 caracteres, máquina de estados (`LOCKED_NARRATION`, `PLAYER_TURN`, `FREE_EXPLORATION`), permissões granulares, troca dinâmica de cenário, heartbeat de 10 s e encerramento com salvamento. |
| Preview 2D no Painel do Mestre | `_reversa_sdd/sdd/shared-tabletop-2d.md` | contrato-novo | Entrega visualização/editor 2D em pixel art integrado ao Painel do Mestre e publica o evento `tabletop:state` somente leitura que a feature da Mesa Compartilhada consumirá. |

## 6. Delta no modelo de dados

- Resumo das mudanças: Criação inicial (greenfield) de 8 tabelas SQLite normalizadas (`users`, `campaigns`, `story_milestones`, `campaign_memory`, `scenarios_2d`, `characters`, `live_sessions`, `session_participants` e `session_events`) com chaves estrangeiras, `ON DELETE CASCADE`, `owner_id` pronto para autenticação futura e suporte a cenários híbridos (`mode: 'tilemap' | 'image_grid'`).
- Detalhe completo em: `_reversa_forward/001-painel-do-mestre/data-delta.md`

## 7. Delta de contratos externos

| Contrato | Tipo | Arquivo de detalhe |
|----------|------|--------------------|
| API HTTP do Mestre (`http-master-api`) | HTTP | `_reversa_forward/001-painel-do-mestre/interfaces/http-master-api.md` |
| Canal Realtime da Sessão (`realtime-session-ws`) | WebSocket (Socket.IO) | `_reversa_forward/001-painel-do-mestre/interfaces/realtime-session-ws.md` |

## 8. Plano de migração

1. Executar script de inicialização de banco (`apps/server/src/db/migrations/001_initial_schema.sql`) automaticamente no startup do servidor, criando as tabelas e o usuário mestre local padrão (`local-master-1`) de forma idempotente (`CREATE TABLE IF NOT EXISTS` + `INSERT OR IGNORE`).
2. Criar diretório configurável `DATA_DIR` (`./data`) e `UPLOAD_DIR` (`./data/uploads`) automaticamente se ausentes.
3. Registrar tabela `schema_migrations` para que features futuras (`002` Assistente de IA, `003` Mesa Compartilhada / Celular) apliquem novas migrações incrementalmente sem perda de campanhas existentes.

## 9. Riscos e mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|-------|---------|---------------|-----------|
| Interface do mestre ficar carregada demais para perfil iniciante em computador/web | alto | médio | Separar claramente "Preparar Campanha" (wizard de 3 campos por etapa) de "Conduzir Sessão Ao Vivo" (botões grandes de 1 clique com cores semânticas de estado). |
| Perda de trabalho ao editar campanha/cenário em caso de queda do servidor local | alto | baixo | Salvar rascunho temporário em `localStorage` quando uma requisição falhar ou exceder 5 s, exibindo botão "Tentar novamente". |
| Vazamento acidental de notas privadas do mestre no broadcast em tempo real | alto | baixo | Usar função dedicada `toPublicSessionState(session)` testada unitariamente antes de emitir qualquer evento para salas de jogadores ou mesa. |
| Upload de imagem grande ou maliciosa comprometer disco ou renderização | médio | médio | Validar magic bytes/MIME (`png`, `jpeg`, `webp`), impor limite rígido de 5 MB no middleware de upload e servir arquivos com `Content-Disposition` seguro e nomes UUID. |
| Queda de Wi-Fi do mestre travar a sessão em estado aberto | alto | médio | Heartbeat do servidor com timeout de 10 s forçando transição automática para `LOCKED_NARRATION` e restaurando controle ao reconectar. |

## 10. Critério de pronto

- [ ] Todas as ações do `actions.md` marcadas `[X]`
- [ ] Testes automatizados cobrindo CRUD isolado de campanhas, marcos, upload/cenário híbrido, máquina de estados de turno, isolamento de notas privadas e reconexão após queda de 10 s passando 100%
- [ ] Servidor iniciando localmente em porta única (`npm run dev`) acessível pela rede local e configurável via `.env` para deploy web
- [ ] `onboarding.md` validado ponta a ponta sem erros no console
- [ ] `cross-check.md` (se executado) sem CRITICAL nem HIGH
- [ ] `regression-watch.md` e `legacy-impact.md` gerados pelo `/reversa-coding`

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-03 | Versão inicial gerada por `/reversa-plan` | reversa |
