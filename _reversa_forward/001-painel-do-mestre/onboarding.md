# Onboarding: Testando o Painel e Fluxo do Mestre de Campanha

> Identificador: `001-painel-do-mestre`
> Data: `2026-12-03`
> Público: humano executando e validando a feature pela primeira vez em ambiente local (e rede Wi-Fi da casa)

## 1. Pré-requisitos

- **Node.js** `>= 24.0.0` (testado com `v24.22.0`) e **npm** `>= 10`.
- Navegador desktop moderno (Chrome, Firefox ou Edge) com largura `>= 1024px`.
- Opcional (para testar convite na rede local): celular conectado à mesma rede Wi-Fi do computador do mestre.

## 2. Configuração inicial e inicialização

1. Na raiz do projeto, instale as dependências do monorepo:
   ```bash
   npm install
   ```
2. Copie o arquivo de exemplo de variáveis de ambiente:
   ```bash
   cp .env.example .env
   ```
   Principais variáveis (já com valores padrão funcionais para rodar localmente):
   - `PORT=3000`
   - `HOST=0.0.0.0` (permite acesso de outros dispositivos na rede Wi-Fi)
   - `AUTH_MODE=local`
   - `DATA_DIR=./data`
   - `UPLOAD_DIR=./data/uploads`
   - `PUBLIC_BASE_URL=` (opcional; em branco usa o IP local detectado ou origem atual)
3. Inicie o servidor e o frontend em modo desenvolvimento (ou build + produção em porta única):
   ```bash
   npm run dev
   ```
   Para validar a execução unificada pronta para deploy (mesma porta `3000`):
   ```bash
   npm run build && npm start
   ```
4. Abra no navegador: `http://localhost:3000` (o banco SQLite `./data/rpg-game.db` e o usuário mestre local padrão são criados automaticamente no primeiro boot).

## 3. Roteiro passo a passo de validação

### Passo 1 — Criar duas campanhas isoladas (`RF-01`)
1. No painel inicial vazio, clique em **"Criar primeira campanha"**.
2. Preencha o assistente guiado (Etapa 1: Título, Tema e Resumo; Etapa 2: Regras básicas e primeiro marco).
3. Tente avançar com o título vazio para confirmar o bloqueio de validação sem perda dos outros campos.
4. Conclua a criação da Campanha A ("A Taverna Sombria") e repita para criar a Campanha B ("Ruínas de Ferro").
5. **Resultado esperado:** ambas aparecem separadas na lista; arquivar a Campanha B remove-a da aba "Ativas" mantendo-a acessível em "Arquivadas".

### Passo 2 — Gerenciar marcos obrigatórios e Bíblia da Campanha (`RF-02`, `RF-05`)
1. Abra a Campanha A na aba **"Marcos da História"**.
2. Cadastre 3 marcos (ex.: "Falar com o taverneiro", "Encontrar a chave", "Abrir a cripta"), reordene o segundo para cima e marque o primeiro como concluído.
3. Abra a aba **"Bíblia da Campanha"**, escreva um resumo de lore e uma nota privada secreta, e salve.
4. Recarregue a página (`F5`) e confirme que marcos, ordem, lore e nota privada permaneceram intactos.

### Passo 3 — Criar cenários 2D híbridos (`RF-04`)
1. Abra a aba **"Cenários 2D"** e clique em **"Novo Cenário (Grade Pixel Art)"**.
2. Escolha o tileset `tavern`, pinte chão/paredes/obstáculos na grade, adicione um ponto de entrada (`spawn`) e um objeto revelável (ex.: alçapão secreto oculto), e salve.
3. Clique em **"Novo Cenário (Imagem Personalizada)"**, tente enviar um arquivo inválido (ou > 5 MB) para confirmar a rejeição clara, e depois suba uma imagem PNG/JPG válida (≤ 5 MB), marque obstáculos na grade sobreposta e salve.

### Passo 4 — Salvar e retomar progresso (`RF-03`)
1. Clique em **"Salvar Progresso"** no topo da campanha e observe o selo de confirmação com data e hora.
2. Feche a aba, reabra `http://localhost:3000` e entre novamente na Campanha A verificando que todos os dados retornaram exatamente iguais.

### Passo 5 — Conduzir Sessão Ao Vivo e controlar turnos (`RF-06`, `RF-07`, `RF-08`, `RF-09`)
1. Clique em **"Iniciar Sessão Ao Vivo"**.
2. **Resultado esperado:** a sessão inicia automaticamente em **`LOCKED_NARRATION` (Narração Travada)** exibindo um **código de 6 caracteres** e o **link de convite**.
3. Adicione um personagem de teste na campanha (ou conecte um cliente simulado/segunda aba no endpoint de sessão) e verifique-o na lista de participantes.
4. Alterne os modos de controle com um clique:
   - Clique em **"Turno Individual"** no personagem e solicite um **D20** → apenas esse participante fica liberado para rolar D20.
   - Clique em **"Exploração Livre"** → movimentação liberada para todos.
   - Clique em **"Travar Tudo (Narração)"** → volta imediatamente para `LOCKED_NARRATION`.
5. No painel ao vivo, troque o cenário ativo do mapa em grade para o cenário com imagem personalizada e alterne a visibilidade do objeto oculto (alçapão).
6. Ajuste um atributo do personagem no painel e verifique que a atualização persiste imediatamente.
7. Clique em **"Salvar e Encerrar Sessão"** e confirme que o último cenário ativo e o progresso ficaram salvos na campanha.

## 4. Testes automatizados

Execute a suíte de testes do projeto:
```bash
npm test
```
Confirme aprovação de todos os testes unitários e de integração (isolamento de campanhas, upload/validação de cenários, `SessionEngine`, rejeição de comandos fora de turno, filtro de notas privadas e trava automática após 10 s de desconexão do mestre).
