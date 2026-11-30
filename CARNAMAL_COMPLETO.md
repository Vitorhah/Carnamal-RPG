# Carnamal Hub — Documentação Completa de Funcionalidades e Arquitetura

Documento mestre contendo **todas as funcionalidades, regras mecânicas, identidade visual, integrações de banco de dados, componentes e detalhes técnicos importantes** do **Carnamal Hub**.

---

## 1. Identidade, Tema Visual e Modo de Jogo

- **Nome do Projeto**: **Carnamal Hub** (derivado da arquitetura do Demologia Hub, adaptado exclusivamente para a campanha/edição Carnamal).
- **Modo de Jogo Exclusivo (`Real L` / `rl`)**:
  - O **Modo Demologia** é **bloqueado** no Carnamal (`handleApplyGameMode`, `handleTogglePlayerMode`, `fetchMasterState` e `MasterGameModeModal` mantêm todos os jogadores permanentemente em `"rl"`).
  - Na ficha, a segunda barra do HUD exibe **SM (Sanidade Mental)** junto com **HP (Vida)**, ocultando a barra de PE e a seção tradicional de Skills/Tributos do modo Demologia.
- **Identidade Visual Carnamal (`src/index.css`, `index.html`, `public/carnamal_bg.svg`)**:
  - **Fonte principal**: `'Girassol', serif` (carregada via Google Fonts e aplicada globalmente).
  - **Background padrão**: `/carnamal_bg.svg` (com suporte a troca dinâmica pelo Mestre via `customStyle.backgroundUrl`, incluindo imagem ou vídeo `.mp4`/`.webm`, fade de fundo e efeitos de cutscene cinematográfica com barras pretas, zoom e texto com efeito máquina de escrever).
  - **Paleta oficial**: Fundo escuro (`#0b0b0d`, `#0e0e11`, `#151518`), acento vermelho carmesim/sangue (`--op-red: #8f171c`, `--op-red-bright: #b52a30`, `theme-color: #C8321E`), bordas retas (`rounded-none`), texto branco/cinza claro.
  - **Logo central no HUD**: Exibida grande (`195px`), colorida, com contorno preto e brilho vermelho pulsante (`pulseGlow`).
- **Responsividade Mobile + Desktop (Android WebView & PC)**:
  - Layout mobile-first com suporte a `safe-area-inset-*`, alvos de toque de ~`44×44px`, gaveta lateral deslizável com gesto de arrastar (swipe) no mobile e barra lateral retrátil (colapsável) no desktop.

---

## 2. Ficha do Personagem (HUD, Atributos e Status)

### A. HUD Principal (`renderHud` em `src/App.tsx`)
- **Logo Central + Post-its de Status nas Laterais**:
  - Os efeitos/condições ativos (`statusEffects`) são renderizados em formato de **Post-its coloridos** nas **laterais esquerda e direita da logo** (não embaixo dela), com fita adesiva no topo, dobra no canto inferior direito, leve inclinação orgânica e cor personalizável.
- **Nome Editável**: Campo grande centralizado com contorno preto de alto contraste.
- **Barras de Recursos com Expressões Matemáticas (`StatMathInput`)**:
  - **HP (Vida)** e **SM (Sanidade Mental)**.
  - Os campos de valor aceitam edição direta ou operações matemáticas rápidas como `+20`, `-15`, `*2`.

### B. Status e Atributos (Formato em Lista)
Exibidos em formato de **lista horizontal** (`var-list flex flex-col gap-2.5`):
- **4 Status Padrão Não-Apagáveis**:
  1. **`VIT` (Vitalidade)** — Valor numérico. Define Vida Máxima: `PV = 20 + (VIT × 6)`.
  2. **`SAN` (Sanidade)** — Valor numérico. Define Sanidade Máxima: `SM = 30 + (SAN × 4)` (e `PE = 5 + (SAN × 2)` internamente).
  3. **`FS` (Físico)** — Definido em **dados** (`1d4`, `1d6`, `1d8`, `1d10`, `1d12`, `1d20`), com botão direto **Rolar** na linha do status.
  4. **`MT` (Mental)** — Definido em **dados** (`1d4`, `1d6`, `1d8`, `1d10`, `1d12`, `1d20`), com botão direto **Rolar** na linha do status.
- **Atributos Antigos Removidos**: `AGL`, `OCU`, `INT` e `FOR` são filtrados automaticamente por `sanitizeVariables`.
- **Variáveis Customizadas**: O jogador pode adicionar status extras (`+ ADICIONAR STATUS`), renomeá-los ou removê-los.
- **Badges de Perícias Ativas**: Ao lado de `FS` e `MT`, são exibidas automaticamente badges verdes (`+1D4 (Nome)`) e vermelhas (`-1D4 (Nome)`) das Perícias atualmente ligadas.

### C. Inventário e Sistema da Ficha
- **Inventário**: 6 slots editáveis em grade (`Slot 1` a `Slot 6`) com feedback háptico (`navigator.vibrate`) no mobile.
- **Sistema**:
  - **Exportar JSON** / **Importar JSON** da ficha completa.
  - **Limpar Histórico** de rolagens (com dupla confirmação).
  - **Resetar Ficha** para o estado padrão (com dupla confirmação).

---

## 3. Sistema de Perícias (Substitui Tributos no Modo Real L)

- **Funcionamento**:
  - Fica na ficha do jogador no lugar da seção de Tributos.
  - Cada perícia possui: `id`, `name`, `desc` (condição de ativação, ex.: *"Quando nas sombras recebe buffs"*), `active` (toggle ON/OFF) e modificadores em dados (`1d4` a `1d20`) para:
    - `fsBuff` (`+Dado` em Físico)
    - `fsDebuff` (`-Dado` em Físico)
    - `mtBuff` (`+Dado` em Mental)
    - `mtDebuff` (`-Dado` em Mental)
- **Controle de Permissões**:
  - **Jogadores**: Podem apenas **ligar ou desligar** o toggle da perícia quando a condição ocorrer em cena.
  - **Mestre**: Único autorizado a criar, editar nome/descrição, configurar os dados de buff/debuff e remover perícias (na própria ficha quando autenticado, no painel `MasterPlayersView` e nas Fichas Extras `MasterExtrasView`).
- **Impacto Automático nas Rolagens**:
  - Ao rolar `FS` ou `MT` (seja pelo botão **Rolar** do status ou por fórmulas no terminal), todas as perícias com `active === true` somam seus dados de buff e subtraem seus dados de debuff automaticamente, exibindo o detalhamento completo por dado e por perícia.

---

## 4. Sistema de Dados, Terminal e Notificações (`Dados / Oráculo`)

- **Rolagem Rápida (`QuickDiceSection`)**: Seleção de quantidade de dados e rolagem rápida (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`).
- **Terminal de Rolagem (`RollingTerminal`)**: Entrada manual de fórmulas complexas (ex.: `1d20 + 2`, `FS + 1d4`, `MT`), com histórico colorido e destaque de crítico (`20`) / falha crítica (`1`) em `1d20`.
- **Atalhos de Fórmulas (`FormulaShortcutsSection`)**: Botões rápidos para fórmulas recorrentes.
- **Notificação Flutuante com Auto-Dismiss (`RollNotificationToast`)**:
  - Todo resultado de rolagem aparece como uma notificação discreta flutuante que **desaparece automaticamente após 3,8 segundos** (ou ao clicar para fechar).

---

## 5. Sistema Completo de Handouts (Arquivos, Pistas e Documentos)

Integrado tanto na **barra lateral principal (`Handouts`)** para jogadores e Mestre quanto em uma **aba dedicada no Painel do Mestre**.

- **Tipos de Handouts (`src/types/handouts.ts`)**:
  - `documento` (Documentos e Cartas)
  - `imagem` (Imagens e Fotografias)
  - `texto` (Textos e Anotações)
  - `pista` (Pistas e Evidências)
  - `outro` (Outros Materiais)
- **Biblioteca Compacta (`src/components/HandoutsView.tsx`)**:
  - Pesquisa em tempo real por título, descrição e conteúdo.
  - Filtros por **Tipo**, **Pasta** e **Visibilidade** (`Todos`, `Compartilhados`, `Privados`).
  - Criação e exclusão de **Pastas** pelo Mestre.
- **Editor do Mestre (`src/components/HandoutFormModal.tsx`)**:
  - Título, tipo, pasta, descrição curta opcional, texto principal e imagem (por URL ou upload direto do dispositivo com compressão automática em Canvas para DataURL).
  - **Frente e Verso (Virar Papel)**: Checkbox opcional `"Habilitar Costas do Papel (Virar Handout)"`, permitindo definir texto e/ou imagem nas costas do documento/fotografia.
  - **Segredo Oculto**: Campos opcionais para texto secreto e/ou imagem secreta, com estado `secretRevealed`.
- **Visualizador Responsivo (`src/components/HandoutViewerModal.tsx`)**:
  - Suporte a **Zoom de Imagem** (`-`, `100%`, `+`, reset) e **Modo Tela Cheia**.
  - Botão **Virar Papel (Ver Costas) ↔ Ver Frente** quando o verso está habilitado.
  - **Revelação de Segredos em Tempo Real**: O Mestre visualiza sempre o conteúdo normal e o secreto e pode clicar em **"Revelar para Jogadores" / "Ocultar Segredo"** no visualizador ou no card, atualizando a tela dos jogadores instantaneamente sem recriar o Handout.
- **Compartilhamento e Segurança no Banco (`src/services/useHandoutsSync.ts`)**:
  - 3 níveis de visibilidade: **Privado** (só Mestre), **Todos** (toda a mesa) e **Individual** (jogadores específicos selecionados).
  - Separação de registros no Supabase:
    - `HANDOUTS_MASTER`: cofre completo do Mestre.
    - `HANDOUTS_SHARED`: apenas Handouts `"all"`, sanitizados (`secretText`/`secretImageUrl` removidos enquanto não revelados).
    - `HANDOUTS_INDIV_<playerId>`: apenas Handouts `"individual"` daquele jogador, também sanitizados.
- **Notificações Discretas (`src/components/HandoutNotificationToast.tsx`)**:
  - Toast flutuante para os jogadores quando um Handout é compartilhado ou um segredo é revelado, com botão **"Abrir"** imediato e contador de não lidos na barra lateral.

---

## 6. Painel do Mestre (`currentPage === "mestre"`)

Protegido por autenticação de senha (`PasswordAuthModal`), com barra superior (`MasterHeaderBar`) contendo 4 abas:

1. **Iniciativas / Jogadores (`MasterPlayersView.tsx`)**:
   - Alternância entre visualização em **Grade** e **Lista**.
   - Monitoramento e edição em tempo real de **HP** e **SM** dos jogadores conectados e das fichas extras sincronizadas.
   - Rolagem de iniciativa em massa.
   - Gerenciamento em tempo real dos **Post-its de Status (`statusEffects`)** com presets rápidos e cores customizadas.
   - Gerenciamento completo das **Perícias** de cada jogador (criar, editar buffs/debuffs, ligar/desligar, excluir).
   - Ação para desconectar/remover jogador da sessão (`playerToKick`) e limpar histórico do chat.
2. **Trilhas Sonoras / OST (`MasterOstPanel.tsx` + `src/services/musicSync.ts`)**:
   - Sistema sincronizado de áudio para toda a mesa usando **Web Audio API + Supabase + sincronização de relógio (`server_now` RPC)**.
   - Suporte a upload de arquivos de áudio e links externos, play/pause sincronizado com posição exata, controle de volume/fader e loop.
   - Botão invisível de desbloqueio automático de áudio (`handleUnlockOstAudio`) na primeira interação do usuário para compatibilidade com políticas de autoplay de navegadores e Android WebView.
3. **Fichas Extras / NPCs (`MasterExtrasView.tsx`)**:
   - Criação, duplicação, edição interativa (`ficha_extra`) e exclusão de NPCs e ameaças.
   - Suporte completo a **Status / Condições (Post-its)** e **Perícias editáveis pelo Mestre** em cada ficha extra.
   - Botão de **Sincronização na Nuvem** (`EXTRA_FICHA_<id>`) para integrar o NPC em tempo real à aba de Iniciativas e dispositivos conectados.
4. **Handouts (`HandoutsView.tsx`)**:
   - Acesso direto à biblioteca completa de Handouts dentro do painel do Mestre.

---

## 7. Chat da Mesa, Conexão e Módulos Auxiliares

- **Chat em Tempo Real (`src/components/chat/*`)**:
  - Salas de chat sincronizadas via Supabase (`CHAT_*`), agrupamento de mensagens (`MessageGroup`), identificação de Mestre vs. Jogadores, contador online e limpeza de histórico pelo Mestre.
- **Tela de Conexão (`currentPage === "conexao"`)**:
  - Conectar/desconectar a ficha da sessão online em tempo real.
  - **Diagnóstico do Servidor Supabase**: testa automaticamente variáveis de ambiente, tabela `public.players`, tabela `public.playback_state`, tabela `public.tracks` e função RPC `public.server_now()`, exibindo latência e status de cada item.
  - Modal de guia passo a passo de configuração SQL caso haja erro de credenciais ou tabelas ausentes.
- **Módulos Auxiliares Presentes no Código**:
  - **Caderno de Campo (`CadernoDeCampoView.tsx`)**: dossiê investigativo compartilhado (`CADERNO_CAMPO_SHARED`).
  - **Grid Tático (`TabletopGrid.tsx`)**: mapa/grid compartilhado em tempo real (`TABLETOP_GRID`).

---

## 8. Arquitetura Técnica, Supabase e Persistência

### Stack
- **Frontend**: React 19 + TypeScript + Vite 6 + Tailwind CSS v4 (`@tailwindcss/vite`) + `lucide-react` + `motion`.
- **Backend / Realtime**: Supabase (`@supabase/supabase-js`) com Postgres Changes e Broadcast Channels.
- **Deploy**: Configurado para Vercel (`vercel.json`, `vite.config.ts` com `base: process.env.VITE_BASE_PATH || '/'`) e Android WebView.

### Tabelas e Registros no Supabase
- **`public.players`** (`id TEXT PRIMARY KEY`, `data JSONB`, `updated_at TIMESTAMPTZ`):
  - Fichas de jogadores: `id = <userUid>`
  - Registros de sistema (filtrados de `fetchPlayersList` por `isSystemRecordId`):
    - `MASTER_STATE` (estado global / modo de jogo)
    - `MASTER_EVENTS` (eventos/cutscenes do mestre)
    - `TABLETOP_GRID` (estado do grid)
    - `CADERNO_CAMPO_SHARED` (caderno investigativo)
    - `HANDOUTS_MASTER`, `HANDOUTS_SHARED`, `HANDOUTS_INDIV_<uid>` (sistema de handouts)
    - `EXTRA_FICHA_<id>` (fichas extras sincronizadas)
    - `CHAT_<room>` (mensagens do chat)
    - `OST_FILE_*`, `OST_STATE_*`, `OST_TRACKS_*` (fallbacks de áudio)
- **`public.playback_state`** e **`public.tracks`**: tabelas dedicadas para o sistema de OST sincronizado (`supabase_music_sync.sql`).
- **`public.server_now()`**: função RPC para sincronia de relógio (NTP) do áudio.

### Canais Realtime Ativos
- `player_changes_<uid>`: sincroniza atualizações e remoção da ficha do próprio jogador.
- `global_state_updates`: escuta `MASTER_STATE`, `TABLETOP_GRID` e eventos broadcast (`mode_update`, `grid_broadcast`, `status_effects_update`, `pericias_update`).
- `global_extra_fichas_channel`: sincroniza fichas extras na nuvem.
- `players_list_channel`: mantém a lista de jogadores atualizada para o Mestre.
- `handouts_realtime_channel`: sincroniza Handouts e dispara notificações imediatas de compartilhamento e revelação de segredos (`handout_event`).

### Persistência Local (`localStorage`)
- `rpgSheetState`: estado da ficha principal (salvo com debounce de 250ms e flush imediato no evento `beforeunload`).
- `local_extra_fichas`: fichas extras locais (também salvas no `beforeunload`).
- `localUid`: identificador único persistente do jogador sem necessidade de login obrigatório.
- `demologia_handouts_master_v1` / `demologia_handouts_seen_v1`: cache local de Handouts do Mestre e controle de itens já vistos pelo jogador.

---

## 9. Mapa dos Principais Arquivos do Projeto

| Caminho | Responsabilidade |
| :--- | :--- |
| `src/App.tsx` | Núcleo do aplicativo, HUD, atributos, perícias, rolagens, notificações, roteamento de páginas e sincronização Supabase |
| `src/types.ts` | Tipos de personagem, `GameMode`, `StatusEffectItem`, `PericiaItem` e normalizadores |
| `src/types/handouts.ts` | Tipos de Handouts, pastas, visibilidade e sanitização para jogadores |
| `src/services/useHandoutsSync.ts` | Hook completo de CRUD, segurança de registros e sync em tempo real dos Handouts |
| `src/services/musicSync.ts` | Motor de sincronização de trilha sonora (Web Audio API + Supabase) |
| `src/components/NavigationSidebar.tsx` | Barra lateral responsiva (desktop retrátil / mobile drawer) com indicador de conexão e badge de Handouts |
| `src/components/MasterHeaderBar.tsx` | Cabeçalho fixo do painel do Mestre (Iniciativas, Trilhas, Extras, Handouts) |
| `src/components/MasterPlayersView.tsx` | Gestão de jogadores, iniciativas, HP/SM, Post-its de status e perícias |
| `src/components/MasterExtrasView.tsx` | Gestão de Fichas Extras (NPCs), status, perícias e sincronização |
| `src/components/MasterOstPanel.tsx` | Controle de trilhas sonoras da sessão |
| `src/components/MasterGameModeModal.tsx` | Modal de modo de jogo (Real L ativo / Demologia bloqueado) |
| `src/components/HandoutsView.tsx` | Biblioteca de Handouts com busca, filtros, pastas e compartilhamento rápido |
| `src/components/HandoutFormModal.tsx` | Formulário de criação/edição de Handouts (frente, verso, segredo, visibilidade) |
| `src/components/HandoutViewerModal.tsx` | Visualizador de Handouts com zoom, tela cheia, virar papel e revelar segredo |
| `src/components/HandoutNotificationToast.tsx` | Notificação discreta de novo Handout ou segredo revelado |
| `src/components/chat/*` | Sistema completo de chat em tempo real |
| `src/lib/supabase.ts` | Cliente Supabase com sanitização automática de URL e chaves de ambiente |
| `src/index.css` | Estilos globais, fonte `Girassol`, tokens visuais e tema `theme-rl` (Carnamal) |
| `public/carnamal_bg.svg` | Arte vetorial de fundo oficial do Carnamal Hub |
