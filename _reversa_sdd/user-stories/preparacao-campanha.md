# User Stories — Preparação de Campanha

> Artefato global de User Stories do fluxo de **Preparação de Campanha** (criação, gestão, roteirização, cenários 2D híbridos, personagens, Bíblia da Campanha, contexto para IA e salvamento de progresso).
>
> **Personas envolvidas:** Mestre de Campanha (`_reversa_sdd/personas.md` — Persona 1; perfis de persona marcados como 🟡 PLANEJADO na origem).
> **Units SDD relacionadas:** `campanhas/`, `campanhas/marcos-narrativos/`, `campanhas/memoria-e-contexto-ia/`, `cenarios/`, `cenarios/upload-imagens/`, `personagens/`, `interface-web/`, `interface-web/editor-cenarios-2d/`.
> **Escala de confiança e status:**
> - 🟢 **CONFIRMADO** — Fluxo implementado ponta a ponta e verificado diretamente no código-fonte.
> - 🟡 **INFERIDO / PARCIAL** — Fluxo parcialmente implementado, com limitações relevantes na UI ou comportamento inferido/incompleto no legado.
> - 🔴 **LACUNA** — Fluxo apenas no backend sem interface correspondente, ou capacidade crítica ausente que exige decisão humana.

## Resumo do Fluxo

| ID | Título | Persona | Prioridade (MoSCoW) | Status no Legado | Confiança |
|----|--------|---------|---------------------|------------------|-----------|
| `US-PREP-01` | Criar nova campanha com assistente guiado e memória inicial | Mestre de Campanha | Must | Implementado completo 🟢 | 🟢 |
| `US-PREP-02` | Listar, isolar por Mestre e arquivar/restaurar campanhas | Mestre de Campanha | Must / Should | Implementado completo 🟢 | 🟢 |
| `US-PREP-03` | Gerenciar e reordenar marcos narrativos da história | Mestre de Campanha | Must | Implementado completo 🟢 | 🟢 |
| `US-PREP-04` | Manter a Bíblia da Campanha (lore e notas privadas) com rascunho local | Mestre de Campanha | Must | Implementado completo 🟢 | 🟢 |
| `US-PREP-05` | Criar e editar cenários 2D em grade pixel art (`tilemap`) | Mestre de Campanha | Must | Implementado completo 🟢 | 🟢 |
| `US-PREP-06` | Criar cenários 2D híbridos com imagem personalizada (`image_grid`) | Mestre de Campanha | Must | Implementado completo 🟢 | 🟢 |
| `US-PREP-07` | Cadastrar, ajustar e excluir fichas de personagens | Mestre de Campanha | Must | Parcial 🟡 (UI restrita a HP/campos básicos) | 🟡 |
| `US-PREP-08` | Salvar e retomar progresso via snapshot da campanha (`ACH-05`) | Mestre de Campanha | Should | Parcial 🟡 (gravação 🟢; restauração ausente 🔴) | 🟡 |
| `US-PREP-09` | Consultar contexto estruturado da campanha para o Assistente de IA (Feature 002) | Mestre de Campanha | Must (contrato) / Should (governança) | Apenas backend sem UI 🔴 | 🔴 |

---

## US-PREP-01 — Criar nova campanha com assistente guiado e memória inicial 🟢

**Como** Mestre de Campanha,
**quero** criar uma nova campanha informando título, tema, resumo, regras básicas e um primeiro marco opcional por meio de um assistente simples de 2 etapas,
**para** estruturar rapidamente uma mesa acessível sem perder o que digitei em caso de instabilidade de rede. 🟢

- **Prioridade MoSCoW:** Must 🟢
- **Status no legado:** Implementado completo 🟢 (com ressalvas: risco de duplicação em retry após timeout de 5 s na criação encadeada 🟡 e ausência de tela para editar metadados da campanha após criada 🟡).
- **Units SDD relacionadas:** `campanhas/`, `campanhas/marcos-narrativos/`, `interface-web/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Criação em 2 etapas com inicialização de memória e primeiro marco
Dado um Mestre de Campanha autenticado na visão inicial "campaigns"
Quando abre o assistente "Nova Campanha", informa título "Crônicas de Valória" (>= 3 chars) e tema "Fantasia Medieval" (>= 2 chars), avança para a etapa 2, informa primeiro marco "Chegada à Taverna" (>= 2 chars) e confirma em "Criar Campanha"
Então a UI envia POST /api/campaigns (HTTP 201), cria a campanha com status "active", current_scenario_id nulo e linha vazia em campaign_memory
E envia POST /api/campaigns/:id/milestones criando o marco com orderIndex 0
E limpa o rascunho local rpg_draft:new-campaign e transita o ViewState para CampaignPrepPage da nova campanha

# Cenário de falha: Validação na borda (UI e API)
Dado um Mestre de Campanha na etapa 1 do assistente (ou enviando requisição direta à API)
Quando informa título "Ab" (menor que 3 caracteres) ou tema com 1 caractere
Então a UI bloqueia o avanço exibindo mensagem de validação sem enviar HTTP
E uma chamada direta POST /api/campaigns com title "Ab" retorna 400 VALIDATION_ERROR sem inserir em campaigns nem campaign_memory

# Cenário de borda: Timeout de 5 s e preservação em rascunho local (ADR-011)
Dado que o Mestre confirma a criação na etapa 2 mas o servidor excede 5000 ms (TIMEOUT) ou está indisponível
Quando masterApi.createCampaign lança ApiError(408, "TIMEOUT") ou ApiError(0, "NETWORK_ERROR")
Então a UI persiste o estado digitado em localStorage (rpg_draft:new-campaign), mantém o modal aberto e exibe a mensagem de erro sem descartar o formulário
```

### Rastreabilidade de Código
- `apps/web/src/pages/CampaignsPage.tsx` (`openWizard`, `nextStep`, `handleCreateCampaign`, `WizardDraft`, `L77-L121,L298-L424`) 🟢
- `apps/web/src/utils/draftStorage.ts` (`saveDraft`, `loadDraft`, `clearDraft`, `L1-L25`) 🟢
- `apps/web/src/api/client.ts` (`masterApi.createCampaign`, `DEFAULT_TIMEOUT_MS`, `ApiError`, `L11,L25-L58,L64-L68`) 🟢
- `apps/server/src/modules/campaigns/campaign.routes.ts` (`POST /campaigns`, `buildCampaignDetail`, `L38-L48,L200-L228`) 🟢
- `apps/server/src/modules/campaigns/campaign.repository.ts` (`create`, inicialização de `campaign_memory`, `L117-L139`) 🟢
- `packages/shared/src/schemas.ts` (`CreateCampaignSchema`, `L21-L26`) 🟢

---

## US-PREP-02 — Listar, isolar por Mestre e arquivar/restaurar campanhas 🟢

**Como** Mestre de Campanha,
**quero** visualizar apenas minhas campanhas separadas entre ativas e arquivadas (com contadores de progresso) e arquivar ou restaurar campanhas sem perder seus dados,
**para** organizar múltiplas mesas ao longo do tempo mantendo total isolamento em relação a outros Mestres. 🟢

- **Prioridade MoSCoW:** Must (listagem e isolamento `RN-01`) / Should (arquivamento reversível `IR-08`) 🟢
- **Status no legado:** Implementado completo 🟢 (não existe exclusão física de campanha; campanhas arquivadas ainda podem ser abertas na preparação e iniciadas em sessão — `ACH-12` 🟡).
- **Units SDD relacionadas:** `campanhas/`, `interface-web/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Listagem por aba e arquivamento reversível com confirmação
Dado um Mestre de Campanha com campanhas ativas listadas em GET /api/campaigns?status=active (ordenadas por updated_at DESC com contadores de marcos, cenários e personagens)
Quando clica no ícone de arquivar de uma campanha e confirma no modal "Arquivar campanha?"
Então a UI envia PATCH /api/campaigns/:campaignId com { "status": "archived" }
E a campanha deixa de aparecer na aba "Campanhas Ativas", preserva todos os seus marcos, memória, cenários e personagens, e passa a aparecer em GET /api/campaigns?status=archived podendo ser restaurada para "active"

# Cenário de falha: Isolamento por dono (RN-01)
Dado uma campanha existente pertencente ao Mestre A (ou um campaignId inexistente)
Quando o Mestre B envia GET /api/campaigns/:campaignId ou PATCH /api/campaigns/:campaignId
Então CampaignRepository.requireOwned responde 404 NOT_FOUND ("Campanha não encontrada.") sem distinguir inexistência de acesso não autorizado

# Cenário de borda: Query status inválida com fallback silencioso
Dado uma requisição GET /api/campaigns?status=deletada feita por um Mestre autenticado
Quando a rota aplica CampaignStatusSchema.catch('active')
Então o servidor retorna 200 listando apenas campanhas com status "active" do Mestre
```

### Rastreabilidade de Código
- `apps/server/src/modules/campaigns/campaign.repository.ts` (`listByOwner`, `requireOwned`, `update`, `L72-L115,L141-L177`) 🟢
- `apps/server/src/modules/campaigns/campaign.routes.ts` (`GET /campaigns`, `GET /campaigns/:campaignId`, `PATCH /campaigns/:campaignId`, `L27-L68`) 🟢
- `apps/web/src/pages/CampaignsPage.tsx` (`fetchCampaigns`, `handleToggleArchive`, modal de confirmação, `L124-L133,L284-L291,L426-L455`) 🟢
- `apps/server/src/app.ts` (`masterAuth`, `L69-L75`) 🟢

---

## US-PREP-03 — Gerenciar e reordenar marcos narrativos da história 🟢

**Como** Mestre de Campanha,
**quero** criar, concluir/reabrir, reordenar em sequência e excluir marcos narrativos da campanha,
**para** estruturar as etapas essenciais do roteiro e acompanhar o avanço da história durante a preparação e a sessão ao vivo. 🟢

- **Prioridade MoSCoW:** Must 🟢
- **Status no legado:** Implementado completo 🟢 (observação: nenhuma regra bloqueia campanha com 0 marcos — `RN-02` parcial 🟡; conclusão não impõe ordem sequencial estrita 🟢).
- **Units SDD relacionadas:** `campanhas/marcos-narrativos/`, `interface-web/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Criação, conclusão e reordenação atômica em transação
Dado uma campanha pertencente ao Mestre na aba "Marcos da História" em CampaignPrepPage
Quando cria os marcos M1 e M2, marca M1 como concluído e reordena colocando M2 antes de M1 via PUT /api/campaigns/:campaignId/milestones/reorder
Então M1 nasce com orderIndex 0, M2 com orderIndex 1, a conclusão de M1 grava completedAt em ISO-8601 e a reordenação atualiza order_index dentro de transação BEGIN/COMMIT retornando [M2 (0), M1 (1)] e atualizando campaigns.updated_at

# Cenário de falha: ID estrangeiro ou inexistente na reordenação
Dado uma campanha com marcos [M1, M2]
Quando o cliente envia PUT /api/campaigns/:campaignId/milestones/reorder com { "orderedIds": ["M1", "id-de-outra-campanha"] }
Então a API responde 400 VALIDATION_ERROR antes de iniciar mutações e nenhuma posição existente é alterada

# Cenário de borda: Marcos omitidos na reordenação e exclusão sem reindexação
Dado uma campanha com marcos [M1, M2, M3]
Quando o cliente envia PUT /milestones/reorder com { "orderedIds": ["M3", "M1"] }
Então o servidor atribui índices 0 e 1 a M3 e M1 e anexa M2 ao final (índice 2) na sua ordem anterior
E ao excluir um marco inexistente via DELETE /milestones/:id, a API responde 404 NOT_FOUND ("Marco narrativo não encontrado.")
```

### Rastreabilidade de Código
- `apps/server/src/modules/campaigns/campaign.repository.ts` (`listMilestones`, `createMilestone`, `updateMilestone`, `reorderMilestones`, `deleteMilestone`, `L248-L346`) 🟢
- `apps/server/src/modules/campaigns/campaign.routes.ts` (`POST/PUT/PATCH/DELETE /campaigns/:campaignId/milestones*`, `L154-L195`) 🟢
- `apps/web/src/pages/CampaignPrepPage.tsx` (`handleAddMilestone`, `handleToggleMilestone`, `handleMoveMilestone`, `handleDeleteMilestone`) 🟢
- `packages/shared/src/schemas.ts` (`CreateMilestoneSchema`, `UpdateMilestoneSchema`, `ReorderMilestonesSchema`, `StoryMilestone`, `L47-L60,L215-L223`) 🟢
- `apps/server/tests/master-api.test.ts` (testes de criação, conclusão e reordenação de marcos) 🟢

---

## US-PREP-04 — Manter a Bíblia da Campanha (lore e notas privadas) com rascunho local 🟢

**Como** Mestre de Campanha,
**quero** registrar o resumo do universo (`loreSummary`) e minhas notas secretas (`privateNotes`) na Bíblia da Campanha com proteção contra perda por erro de rede,
**para** centralizar segredos e lore que guiarão minha narração sem que os jogadores tenham acesso a essas informações. 🟢

- **Prioridade MoSCoW:** Must 🟢
- **Status no legado:** Implementado completo 🟢 (ressalvas: prevalência incondicional do rascunho local sobre o servidor ao recarregar sem comparar timestamps — `IR-16` 🟡; `PUT /memory` não faz broadcast para sessões ativas 🟡; quebra prática do sigilo no WebSocket via `ACH-01` detalhada em `sessao-ao-vivo.md` 🔴).
- **Units SDD relacionadas:** `campanhas/memoria-e-contexto-ia/`, `interface-web/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Salvamento UPSERT da Bíblia da Campanha e limpeza do rascunho
Dado o Mestre na aba "Bíblia da Campanha" de CampaignPrepPage
Quando edita loreSummary e privateNotes (até 20.000 caracteres cada) e clica em "Salvar Bíblia da Campanha"
Então a UI envia PUT /api/campaigns/:campaignId/memory, o servidor executa UPSERT em campaign_memory, atualiza campaigns.updated_at, emite log estruturado campaign.memory_updated (omitindo o conteúdo das notas) e responde 200 com { memory }
E a UI remove rpg_draft:memory:<campaignId> e exibe o toast "Bíblia da Campanha salva com sucesso."

# Cenário de falha: Limite de 20.000 caracteres ou campo ausente
Dado uma campanha pertencente ao Mestre
Quando envia PUT /api/campaigns/:campaignId/memory com privateNotes de 20.001 caracteres ou omitindo loreSummary
Então a API responde 400 VALIDATION_ERROR sem alterar campaign_memory nem campaigns.updated_at

# Cenário de borda: Falha de rede, prevalência do rascunho local (IR-16) e auto-criação defensiva
Dado que o salvamento via PUT /memory falha por erro de rede ou timeout
Quando handleSaveMemory captura o erro
Então a UI grava { loreSummary, privateNotes } em localStorage (rpg_draft:memory:<campaignId>)
E na próxima carga de CampaignPrepPage esse rascunho sobrescreve os dados retornados pelo servidor até novo salvamento bem-sucedido (IR-16)
E caso uma campanha no banco esteja sem linha em campaign_memory, CampaignRepository.getMemory executa INSERT OR IGNORE devolvendo memória vazia sem erro
```

### Rastreabilidade de Código
- `apps/server/src/modules/campaigns/campaign.repository.ts` (`getMemory`, `updateMemory`, `L201-L237`) 🟢
- `apps/server/src/modules/campaigns/campaign.routes.ts` (`PUT /campaigns/:campaignId/memory`, `L94-L104`) 🟢
- `apps/web/src/pages/CampaignPrepPage.tsx` (aba `memory`, `loadCampaign` draft `memory:<id>`, `handleSaveMemory`, `L83-L85,L187-L202,L553-L556`) 🟢
- `packages/shared/src/schemas.ts` (`UpdateMemorySchema`, `CampaignMemory`, `L42-L45,L225-L230`) 🟢
- `apps/server/tests/master-api.test.ts` (teste de `PUT /memory`, `L104-L123`) 🟢

---

## US-PREP-05 — Criar e editar cenários 2D em grade pixel art (`tilemap`) 🟢

**Como** Mestre de Campanha,
**quero** desenhar e editar cenários 2D em grade pixel art (`tavern`, `forest`, `dungeon`) marcando terreno, obstáculos, pontos de entrada (`spawnPoints`) e elementos reveláveis ocultos,
**para** construir mapas táticos prontos para a sessão ao vivo sem precisar de ferramentas gráficas externas. 🟢

- **Prioridade MoSCoW:** Must 🟢
- **Status no legado:** Implementado completo 🟢 (ressalvas e lacunas conhecidas: `ScenarioEditorCanvas` não usa `draftStorage` apesar da mensagem de timeout prometer preservação local 🔴; `UpdateScenarioSchema` reaplica defaults em `layers` parcial no `PATCH` — `ACH-06` 🟢; exclusão não limpa `live_sessions.active_scenario_id` — `ACH-09` 🟢; digitar no input de largura/altura pode acionar recorte imediato 🟢; sem controle de `atmosphere` nem visibilidade inicial no editor 🟢).
- **Units SDD relacionadas:** `cenarios/`, `interface-web/editor-cenarios-2d/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Criação de cenário tilemap, ferramentas de pintura e promoção automática (IR-03)
Dado uma campanha sem cenário atual (currentScenarioId = null) e ScenarioEditorCanvas aberto em modo "tilemap" (16x12)
Quando o Mestre pinta tiles do tema "tavern", marca obstáculos por clique/arraste, adiciona um elemento dinâmico (que nasce com visible: false), informa nome "Salão da Taverna" e clica em "Salvar Cenário"
Então o editor envia POST /api/campaigns/:campaignId/scenarios (garantindo ao menos [{ x: 1, y: 1, label: "Entrada" }] se spawns estiver vazio)
E o servidor responde 201 com { scenario } e promove automaticamente campaigns.current_scenario_id para scenario.id

# Cenário de falha: Nome curto ou dimensões fora dos limites (6..40 x 6..30)
Dado o Mestre criando ou editando um cenário
Quando informa nome com menos de 2 caracteres no editor (ou envia gridWidth 50 diretamente à API)
Então o editor bloqueia o envio exibindo erro de validação sem chamar HTTP
E a API rejeita dimensões fora de 6..40 x 6..30 com 400 VALIDATION_ERROR

# Cenário de borda: Redimensionamento com recorte e ausência de rascunho local em timeout
Dado um cenário com obstáculos em (10, 8) e (11, 8) no editor
Quando o Mestre redimensiona a largura para 10 via handleResize(10, 12)
Então a matriz ground é ajustada para 12x10 e os obstáculos em x >= 10 são descartados automaticamente
E se o salvamento falhar por timeout (408), o banner de erro é exibido mantendo apenas o estado React em memória sem persistência em localStorage (lacuna 🔴 frente à ADR-011)
```

### Rastreabilidade de Código
- `apps/web/src/components/ScenarioEditorCanvas.tsx` (`handleResize`, `applyTool`, `handleSave`, `L24-L473`) 🟢
- `apps/web/src/components/PixelMapCanvas.tsx` (pipeline de 7 camadas, `resolveCell`, `L24-L239`) 🟢
- `apps/server/src/modules/scenarios/scenario.routes.ts` (`POST/PATCH/DELETE /campaigns/:campaignId/scenarios*`, `L39-L68`) 🟢
- `apps/server/src/modules/scenarios/scenario.repository.ts` (`create`, `update`, `delete`, promoção `COALESCE(current_scenario_id, ?)`, `L47-L192`) 🟢
- `packages/shared/src/tilesets.ts` (`TILESET_THEMES`, `DYNAMIC_ELEMENT_ICONS`, `createEmptyGroundGrid`) 🟢
- `packages/shared/src/schemas.ts` (`CreateScenarioSchema`, `UpdateScenarioSchema`, `L62-L106`) 🟢

---

## US-PREP-06 — Criar cenários 2D híbridos com imagem personalizada (`image_grid`) 🟢

**Como** Mestre de Campanha,
**quero** enviar uma imagem de mapa personalizada (PNG, JPG ou WEBP de até 5 MB) e sobrepor sobre ela uma grade lógica de obstáculos, spawns e elementos reveláveis,
**para** usar ilustrações próprias na mesa mantendo validação tática de movimento e revelação de segredos. 🟢

- **Prioridade MoSCoW:** Must 🟢
- **Status no legado:** Implementado completo 🟢 (ressalvas: uploads abandonados ou de cenários excluídos permanecem indefinidamente em `UPLOAD_DIR` sem garbage collection — `DT-13` 🟢; leitura estática `/uploads/*` é pública sem política de cota/acesso multi-tenant 🔴).
- **Units SDD relacionadas:** `cenarios/`, `cenarios/upload-imagens/`, `interface-web/editor-cenarios-2d/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Upload validado (MIME + magic bytes) e persistência de cenário image_grid
Dado o Mestre autenticado no ScenarioEditorCanvas selecionando uma imagem PNG válida de 1 MB
Quando masterApi.uploadScenarioImage envia multipart/form-data (campo "image", timeout 15 s) para POST /api/uploads/scenario-image
Então o servidor valida MIME ("image/png"), magic bytes (0x89 0x50 0x4E 0x47) e tamanho <= 5 MB, grava em UPLOAD_DIR/<uuid>.png e responde 201 com { url: "/uploads/<uuid>.png", mimeType, sizeBytes }
E o editor alterna automaticamente para mode "image_grid", tilesetTheme "custom" e tool "obstacle"
E ao salvar, POST /api/campaigns/:campaignId/scenarios persiste o cenário servível via GET /uploads/<uuid>.png com X-Content-Type-Options: nosniff e Cache-Control: public, max-age=86400

# Cenário de falha: Arquivo acima de 5 MB, formato falsificado ou image_grid sem fundo
Dado o Mestre selecionando um arquivo de 6 MB no editor
Quando handleImageUpload valida o arquivo
Então o editor bloqueia antes de enviar HTTP exibindo "A imagem selecionada excede o limite de 5 MB."
E caso um cliente envie > 5 MB diretamente à API, o servidor responde 413 PAYLOAD_TOO_LARGE
E caso envie texto disfarçado de "image/png" (magic bytes inválidos) ou MIME "text/plain", o servidor responde 415 UNSUPPORTED_MEDIA_TYPE sem gravar arquivo em disco
E tentar criar ou atualizar cenário em mode "image_grid" sem backgroundImageUrl responde 400 VALIDATION_ERROR ("Cenários com imagem personalizada exigem uma imagem de fundo enviada.")
```

### Rastreabilidade de Código
- `apps/server/src/storage/asset-storage.ts` (`LocalAssetStorage`, `hasValidMagicBytes`, `MAX_SCENARIO_IMAGE_BYTES`, `ALLOWED_IMAGE_MIMES`, `L1-L66`) 🟢
- `apps/server/src/modules/scenarios/scenario.routes.ts` (`POST /uploads/scenario-image`, `L19-L35`) 🟢
- `apps/server/src/utils/errors.ts` (`errorHandler` para `MulterError` → `413 PAYLOAD_TOO_LARGE`, `L43-L52`) 🟢
- `apps/server/src/app.ts` (`express.static('/uploads')` com `nosniff` e exclusão do fallback SPA, `L52-L60`) 🟢
- `apps/web/src/components/ScenarioEditorCanvas.tsx` (`handleImageUpload`, `L142-L162,L346`) 🟢
- `apps/web/src/api/client.ts` (`masterApi.uploadScenarioImage`, timeout 15 s, `L141-L149`) 🟢
- `apps/server/tests/master-api.test.ts` (testes de upload `415` e `201` PNG + cenário `image_grid`, `L125-L178`) 🟢

---

## US-PREP-07 — Cadastrar, ajustar e excluir fichas de personagens 🟡

**Como** Mestre de Campanha,
**quero** cadastrar, ajustar e excluir as fichas dos personagens da campanha escolhendo arquétipo, sprite, pontos de vida e anotações,
**para** deixar o grupo pronto para entrar na sessão (e refletir ajustes feitos mesmo com a mesa já aberta). 🟡

- **Prioridade MoSCoW:** Must 🟢
- **Status no legado:** Parcial 🟡 — Backend CRUD completo com `DEFAULT_ATTRIBUTES`, ordenação alfabética e broadcast em tempo real via `onCharacterChanged` 🟢; porém a UI em `CampaignPrepPage` só expõe `name`, `archetype`, `spriteId` (5 sprites `character`), `hp` e `notes`, não permite editar `strength`/`agility`/`intelligence`/`charisma` nem reduzir `maxHp` (`Math.max`), e existem fragilidades de domínio (`ACH-06` reaplicação de defaults em `attributes` parcial no `PATCH`, `ACH-08` spawn `(1,1)` sem checar grid/colisão, `IR-17` ausência de checagem `hp <= maxHp`, `IR-15` cascata silenciosa em `session_participants` ao excluir personagem durante sessão ativa 🔴).
- **Units SDD relacionadas:** `personagens/`, `interface-web/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Criação com defaults e sincronização com sessão ativa
Dado o Mestre autenticado na aba "Personagens" de CampaignPrepPage na campanha C1
Quando cria um personagem com name "Aria", archetype "Maga", spriteId "hero-mage" e hp 20
Então POST /api/campaigns/C1/characters persiste o personagem com attributes padrão (hp 20, maxHp 20, strength/agility/intelligence/charisma 10) e posição inicial (1, 1), atualiza campaigns.updated_at, dispara onCharacterChanged("C1") (atualizando eventual sessão ativa) e responde 201

# Cenário de falha: Validação de campos e isolamento por campanha
Dado o Mestre enviando POST /api/campaigns/C1/characters com name "A" (< 2 chars) ou strength 50 (> 30)
Quando o servidor valida via CreateCharacterSchema
Então responde 400 VALIDATION_ERROR sem criar registro
E tentar atualizar ou excluir um characterId inexistente ou de outra campanha responde 404 NOT_FOUND ("Personagem não encontrado.")

# Cenário de borda: Exclusão em cascata durante sessão ativa (IR-15) e limitações de PATCH/UI (ACH-06)
Dado um personagem P1 vinculado a um participante em session_participants de uma sessão ativa
Quando o Mestre envia DELETE /api/campaigns/C1/characters/P1
Então P1 é removido de characters, o vínculo em session_participants é excluído em cascata (ON DELETE CASCADE) invalidando o playerToken sem aviso prévio, e onCharacterChanged("C1") faz broadcast do novo estado
E ao enviar PATCH com objeto `attributes` parcial (ex.: `{ attributes: { hp: 5 } }`), UpdateCharacterSchema reaplica os defaults nos subcampos omitidos de `attributes` sobrescrevendo os demais valores persistidos (ACH-06 🟢)
```

### Rastreabilidade de Código
- `apps/server/src/modules/characters/character.routes.ts` (`POST/PATCH/DELETE /campaigns/:campaignId/characters*`, `onCharacterChanged`, `L9-L48`) 🟢
- `apps/server/src/modules/characters/character.repository.ts` (`DEFAULT_ATTRIBUTES`, `listByCampaign`, `create`, `update`, `delete`, `L19-L161`) 🟢
- `apps/server/src/app.ts` (ligação de `onCharacterChanged` → `gateway.broadcastCampaignUpdate`, `L66-L74`) 🟢
- `apps/web/src/pages/CampaignPrepPage.tsx` (`openCharacterModal`, `handleSaveCharacter`, cálculo de `maxHp`, `L204-L240,L674-L766`) 🟢
- `packages/shared/src/schemas.ts` (`CharacterAttributesSchema`, `CreateCharacterSchema`, `UpdateCharacterSchema`, `L108-L134`) 🟢
- `apps/server/src/db/migrations/001_initial_schema.sql` (`characters` e FK `session_participants.character_id ON DELETE CASCADE`, `L61-L72,L90`) 🟢

---

## US-PREP-08 — Salvar e retomar progresso via snapshot da campanha (`ACH-05`) 🟡

**Como** Mestre de Campanha,
**quero** salvar um ponto de progresso (`snapshot`) consolidando marcos, memória, personagens e cenário atual — e poder restaurar esse estado em sessões futuras —,
**para** continuar a campanha exatamente de onde o grupo parou com segurança. 🟡

- **Prioridade MoSCoW:** Should 🟢
- **Status no legado:** Parcial 🟡 — A gravação (`POST /api/campaigns/:campaignId/snapshot` e botão `"Salvar Progresso"`) está implementada e grava `campaigns.snapshot_json` 🟢; porém **nenhum fluxo no backend ou frontend lê ou restaura `snapshot_json` (`ACH-05`)** 🔴, `currentScenarioId` não tem validação de pertencimento à campanha (`ACH-07`) 🟡, e o rascunho de falha `rpg_draft:snapshot:<id>` no frontend nunca é lido para reenvio (`loadDraft` não chamado) 🔴.
- **Units SDD relacionadas:** `campanhas/`, `interface-web/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Gravação de snapshot de progresso
Dado uma campanha pertencente ao Mestre carregada em CampaignPrepPage
Quando o Mestre clica em "Salvar Progresso" (acionando POST /api/campaigns/:campaignId/snapshot com sessionNotes opcional <= 4000 chars)
Então o servidor serializa milestones, memory, characters, currentScenarioId, sessionNotes e savedAt em campaigns.snapshot_json, atualiza campaigns.updated_at e responde 200 com { savedAt, campaignId }
E a UI exibe toast confirmando o horário de salvamento e limpa rpg_draft:snapshot:<campaignId>

# Cenário de falha: Notas de sessão excedendo 4000 caracteres ou erro de rede
Dado uma chamada POST /api/campaigns/:campaignId/snapshot com sessionNotes de 4001 caracteres
Quando o servidor valida via SaveSnapshotSchema
Então responde 400 VALIDATION_ERROR sem alterar campaigns.snapshot_json
E se a requisição falhar por erro de rede/timeout na UI, handleSaveProgress grava rpg_draft:snapshot:<campaignId> em localStorage e exibe alerta de erro

# Cenário de lacuna (ACH-05): Restauração de snapshot não implementada
Dado uma campanha com snapshot_json previamente gravado em campaigns
Quando o Mestre tenta restaurar o estado anterior de marcos, memória ou personagens a partir do snapshot
Então (comportamento legado) não existe endpoint GET/POST de restauração nem ação na UI que leia campaigns.snapshot_json — o campo atua apenas como registro write-only (lacuna 🔴 ACH-05)
```

### Rastreabilidade de Código
- `apps/server/src/modules/campaigns/campaign.routes.ts` (`POST /campaigns/:campaignId/snapshot`, `L70-L92`) 🟢
- `apps/server/src/modules/campaigns/campaign.repository.ts` (`saveSnapshot`, `L179-L199`) 🟢
- `apps/web/src/pages/CampaignPrepPage.tsx` (`handleSaveProgress`, gravação write-only de `rpg_draft:snapshot:<id>`, `L100-L115`) 🟢
- `packages/shared/src/schemas.ts` (`SaveSnapshotSchema`, `L37-L40`) 🟢

---

## US-PREP-09 — Consultar contexto estruturado da campanha para o Assistente de IA (Feature 002) 🔴

**Como** Mestre de Campanha,
**quero** disponibilizar automaticamente o contexto consolidado da minha campanha (metadados, Bíblia, marcos, personagens e cenários) para um futuro Assistente de IA,
**para** gerar sugestões de roteiro, ramificações e cenários coerentes com a história já construída sem reexplicar tudo manualmente. 🔴

- **Prioridade MoSCoW:** Must (contrato estruturado `RN-03`) / Should (governança de privacidade antes de ativar IA em nuvem) 🟡
- **Status no legado:** Apenas backend sem UI 🔴 — O endpoint `GET /api/campaigns/:campaignId/context` (`CampaignContextPayload`, latência testada `< 300 ms`) e o método cliente `masterApi.getContext` existem 🟢, e `.env.example` reserva `AI_PROVIDER`/`AI_API_KEY` 🟢, porém **nenhuma tela consome o endpoint**, nenhuma integração de IA está implementada 🔴, e **não há política de privacidade definida** sobre enviar `memory.privateNotes` incondicionalmente para provedores de IA em nuvem 🔴.
- **Units SDD relacionadas:** `campanhas/memoria-e-contexto-ia/`, `interface-web/`

### Critérios de Aceitação

```gherkin
# Cenário feliz (contrato backend): Montagem rápida de CampaignContextPayload
Dado uma campanha pertencente ao Mestre com memória, 2 marcos narrativos, 1 personagem e 2 cenários cadastrados
Quando um consumidor autorizado envia GET /api/campaigns/:campaignId/context
Então a API responde 200 (validado em teste local < 300 ms) diretamente com CampaignContextPayload contendo campaign (id, title, theme, summary, basicRules), memory (loreSummary, privateNotes), milestones ordenados por order_index ASC, characters (id, name, archetype, attributes, notes) e scenarios (id, name, mode, tilesetTheme)

# Cenário de falha: Campanha inexistente ou de outro Mestre
Dado um campaignId inexistente ou pertencente a outro Mestre
Quando envia GET /api/campaigns/:campaignId/context
Então a API executa requireOwned antes de getMemory e responde 404 NOT_FOUND ("Campanha não encontrada.") sem criar linha órfã em campaign_memory

# Cenário de lacuna: Ausência de UI/IA e governança de privateNotes
Dado o Mestre na aba "Bíblia da Campanha" de CampaignPrepPage
Quando procura acionar o Assistente de IA para gerar roteiro ou cenários
Então a interface exibe apenas o selo estático "Contrato pronto para IA (Feature 002)" sem botão nem fluxo ativo (masterApi.getContext possui 0 chamadores na UI)
E o payload de GET /context inclui memory.privateNotes sem filtro ou consentimento explícito para envio externo (lacuna 🔴 de governança)
```

### Rastreabilidade de Código
- `apps/server/src/modules/campaigns/campaign.routes.ts` (`GET /campaigns/:campaignId/context`, `L106-L152`) 🟢
- `packages/shared/src/schemas.ts` (`CampaignContextPayload`, `L344-L376`) 🟢
- `apps/web/src/api/client.ts` (`masterApi.getContext` sem chamadores, `L94-L95`) 🟢
- `apps/web/src/pages/CampaignPrepPage.tsx` (selo informativo Feature 002, `L553-L556`) 🟢
- `.env.example` (variáveis reservadas `AI_PROVIDER` e `AI_API_KEY`, `L20-L22`) 🟢
- `apps/server/tests/master-api.test.ts` (teste de contrato e latência `< 300 ms`, `L115-L123`) 🟢

---

## Lacunas Pendentes no Fluxo de Preparação (🔴)

1. **`ACH-05` (Restauração de snapshot):** `campaigns.snapshot_json` é gravado mas nunca lido/restaurado; falta decisão se deve restaurar estado completo ou operar como histórico (`US-PREP-08`). 🔴
2. **Feature 002 (IA e privacidade de `privateNotes`):** `GET /context` não tem consumidor na UI nem integração de IA, e transmite `privateNotes` sem regra de opt-in/filtragem para nuvem (`US-PREP-09`). 🔴
3. **Ausência de `draftStorage` no editor de cenários:** `ScenarioEditorCanvas` exibe mensagem prometendo preservação local em timeout de 5 s, mas não salva em `localStorage` (`US-PREP-05`). 🔴
4. **Limpeza de imagens órfãs e política de `/uploads/*` (`DT-13`):** arquivos enviados e abandonados ou de cenários excluídos nunca são removidos de `UPLOAD_DIR`, e não há cota ou controle de acesso em modo `credentials` (`US-PREP-06`). 🔴
5. **Regras pendentes de personagens (`IR-15` / `IR-17` / `ACH-08`):** falta definir bloqueio de `hp > maxHp`, validação de `(posX, posY)` contra o grid e proteção contra exclusão de personagem vinculado a sessão ativa (`US-PREP-07`). 🔴
