# Guia de Portabilidade: Carnamal Hub → Demologia Hub (Original)

Este documento lista **todas as adições funcionais, melhorias de interface e correções técnicas** feitas no **Carnamal Hub** que devem ser aplicadas ao projeto original **Demologia Hub**, **excluindo**:
- Temas visuais específicos do Carnamal (`/carnamal_bg.svg`, paleta de cores de circo/carnaval, etc.).
- Mudanças nas regras de rolagem e atributos (mantendo no Demologia Hub os atributos originais `VIT, AGL, FOR, OCU, INT, SAN` e suas fórmulas de PV, PE, Sanidade, Iniciativa e Esquiva).
- O bloqueio do Modo Demologia (mantendo no Demologia Hub a alternância livre entre **Modo Demologia** e **Modo Real L / IRL**).

---

## 1. Sistema Completo de Handouts (Arquivos, Pistas e Documentos)

### Novos Arquivos para Copiar Diretamente
1. **`src/types/handouts.ts`**
   - Define os tipos `HandoutType` (`documento`, `imagem`, `texto`, `pista`, `outro`), `HandoutVisibility` (`private`, `all`, `individual`), `HandoutFolder`, `HandoutItem` e `HandoutBroadcastEvent`.
   - Inclui a função `sanitizeHandoutForPlayer(item)` que remove `secretText` e `secretImageUrl` dos registros públicos/individuais enquanto `secretRevealed === false` (garantindo segurança de acesso no banco de dados e não apenas na interface).
2. **`src/services/useHandoutsSync.ts`**
   - Hook de sincronização em tempo real com o Supabase usando a tabela `public.players`:
     - `HANDOUTS_MASTER`: Cofre completo do Mestre (inclui itens privados e segredos ocultos).
     - `HANDOUTS_SHARED`: Itens compartilhados com `all` (segredos não revelados omitidos).
     - `HANDOUTS_INDIV_<playerId>`: Itens compartilhados individualmente com cada jogador específico.
   - Escuta e transmite eventos em tempo real via canal `handouts_realtime_channel` (`postgres_changes` + `broadcast` `handout_event`).
   - Controla contador de não lidos (`unreadCount`) e notificações discretas na tela.
3. **`src/components/HandoutViewerModal.tsx`**
   - Visualizador modal com suporte a:
     - **Zoom de imagem** (`+`, `-`, `100%`, reset).
     - **Modo Tela Cheia** (`Maximize2` / `Minimize2`).
     - **Frente e Verso (Virar Papel)**: botão `"Virar Papel (Ver Costas)" ↔ "Ver Frente"` quando `hasBackSide === true`, exibindo texto e/ou imagem das costas do documento/fotografia.
     - **Revelação de Segredos**: o Mestre sempre vê o bloco secreto e possui o botão **"Revelar para Jogadores" / "Ocultar Segredo"**, que atualiza a tela dos jogadores em tempo real sem precisar recriar o Handout.
4. **`src/components/HandoutFormModal.tsx`**
   - Modal do Mestre para criar/editar Handouts com:
     - Título, tipo, pasta e descrição curta opcional.
     - Frente do documento (texto + URL de imagem ou upload de arquivo local com compressão automática via Canvas para DataURL).
     - Opção **Habilitar Costas do Papel (Virar Handout)** (texto do verso + imagem do verso).
     - Opção **Adicionar Segredo Oculto** (texto secreto + imagem secreta + status de revelação).
     - Configuração de compartilhamento: `Privado`, `Todos` ou `Individual` (seleção por jogador conectado).
5. **`src/components/HandoutsView.tsx`**
   - Biblioteca compacta para Mestre e Jogadores com:
     - Busca por texto/título/descrição.
     - Filtro por Tipo, Visibilidade e barra horizontal de Pastas (com criação/exclusão de pastas pelo Mestre).
     - Controle rápido de compartilhamento (`Privado` / `Todos` / `Individual`) e botão rápido de `Revelar/Ocultar Segredo` direto no card do Handout.
6. **`src/components/HandoutNotificationToast.tsx`**
   - Toast discreto no canto inferior da tela quando o Mestre compartilha um novo Handout ou revela um segredo, com botão **"Abrir"** que abre o `HandoutViewerModal` imediatamente sobre qualquer aba do tabletop.

### Integrações Necessárias em Arquivos Existentes
- **`src/components/NavigationSidebar.tsx`**:
  - Adicionar o item `handouts` (`label: "Handouts"`, ícone `FolderOpen`) na lista `navItems`, com suporte à propriedade `handoutsBadgeCount` para exibir o indicador de novos materiais compartilhados.
- **`src/components/MasterHeaderBar.tsx`** e **`src/components/MasterExtrasView.tsx`**:
  - Adicionar a aba `"handouts"` em `MasterHeaderBar` (`activeTab: "fichas" | "ost" | "extras" | "handouts"`) para que o Mestre também possa acessar os Handouts diretamente pelo painel do Mestre.
- **`src/App.tsx`**:
  - Adicionar nos filtros de registros de sistema (`isSystemRecordId` e `.not("id", ...)` em `fetchPlayersList`):
    - `id.startsWith("HANDOUTS_INDIV_")`
    - `id === "HANDOUTS_MASTER"`
    - `id === "HANDOUTS_SHARED"`
    *(Isso impede que os registros de Handouts no Supabase apareçam como cards de jogadores na aba Iniciativas do Mestre).*
  - Buscar a lista de jogadores (`fetchPlayersList`) quando `(currentPage === "mestre" || isMestreAuth) && userUid`, garantindo que o Mestre tenha a lista de jogadores carregada mesmo quando abrir a aba Handouts pela barra lateral.

---

## 2. Sistema de Status (Post-its de Condições) nas Fichas e Fichas Extras

1. **Posicionamento dos Post-its ao Lado da Logo no HUD (`src/App.tsx` — `renderHud`)**:
   - Em vez de empilhar os Post-its de status (`statusEffects`) abaixo da logo (o que empurrava o nome do personagem e as barras de HP/PE/SM para baixo), os Post-its agora ficam posicionados **nas laterais esquerda e direita da logo** (`leftEffects` e `rightEffects`).
   - Cada Post-it possui cor customizável (`STATUS_COLOR_PALETTE`), leve rotação orgânica, fita adesiva no topo e dobra no canto inferior.
2. **Layout em Lista para Status e Atributos (`src/App.tsx`)**:
   - Exibição dos atributos em formato de linhas horizontais (`var-list flex flex-col gap-2.5`) em vez de grade de quadrados, facilitando a leitura de descrições e controles no mobile e desktop.
   *(Nota: No Demologia Hub original, manter os atributos padrão `VIT, AGL, FOR, OCU, INT, SAN` dentro desse layout de lista, caso deseje o visual em lista).*
3. **Gerenciamento de Status em Fichas Extras / NPCs (`src/components/MasterExtrasView.tsx`)**:
   - Adicionado nas Fichas Extras o mesmo painel de **Status / Condições (Post-its)** que existe para os jogadores em `MasterPlayersView.tsx`:
     - Presets rápidos (`Envenenado`, `Atordoado`, `Sangrando`, `Queimando`, `Amedrontado`, `Exausto`, `Fortalecido`, `Cego`).
     - Criação de status customizado com seletor de cores (`STATUS_COLOR_PALETTE`).
     - Sincronização imediata com o Supabase quando a Ficha Extra está sincronizada na nuvem.

---

## 3. Notificação Flutuante com Auto-Dismiss (`RollNotificationToast`)

- **`src/App.tsx` (`RollNotificationToast`)**:
  - Componente de notificação flutuante (`fixed bottom-5 right-5 z-[200]`) que exibe o resultado de ações/eventos e desaparece automaticamente após `3.8s` (com transição de opacidade e botão de fechar manual), evitando poluir a tela ou exigir cliques extras para fechar modais de resultado.

---

## 4. Correções de Bugs e Estabilidade Aplicadas

1. **Importação e Definição do `NavigationSidebar` (`src/App.tsx`)**:
   - Correção do `ReferenceError: NavigationSidebar is not defined` garantindo a importação explícita `import { NavigationSidebar } from "./components/NavigationSidebar";` no topo de `src/App.tsx`.
2. **Persistência Imediata no `beforeunload` (`src/App.tsx`)**:
   - Adicionado listener `window.addEventListener("beforeunload", flushLocalStorage)` para salvar imediatamente `rpgSheetState` e `local_extra_fichas` antes que o navegador/WebView seja fechado (evitando perda de edições feitas dentro da janela de debounce de 250ms).
3. **Sincronização em Tempo Real de `statusEffects` via Broadcast e Postgres Changes (`src/App.tsx`)**:
   - O canal `global_state_updates` escuta o evento `broadcast` `"status_effects_update"` além do `postgres_changes` na linha do jogador, garantindo que quando o Mestre adiciona ou remove um Post-it de Status, ele apareça instantaneamente no HUD do jogador mesmo se houver `pendingUpdatesRef` ativo na ficha local.
4. **Limpeza de Elementos Desnecessários na Interface (`src/App.tsx`)**:
   - Remoção de botões/badges redundantes de cabeçalho em seções da ficha para manter a interface limpa, clínica e sem poluição visual em telas pequenas (mobile-first).
5. **Configuração de Build no `vite.config.ts`**:
   - Suporte a `base: process.env.VITE_BASE_PATH || '/'` sem erro de sintaxe para compatibilidade tanto com Vercel quanto com subcaminhos.

---

## 5. O Que NÃO Copiar para o Demologia Hub Original

Para preservar a integridade do **Demologia Hub** original, **ignore** os seguintes trechos exclusivos do Carnamal:
1. **Bloqueio do Modo Demologia**:
   - Em `src/App.tsx`, no Carnamal o estado `gameModeConfig` foi forçado para `globalMode: "rl"` em `handleApplyGameMode`, `handleTogglePlayerMode` e `fetchMasterState`. **No Demologia Hub original, mantenha a lógica original** que permite alternar livremente entre `"demologia"` e `"rl"`.
2. **Remoção de `AGL, FOR, OCU, INT` e Dados `FS / MT`**:
   - Em `src/App.tsx`, a função `sanitizeVariables` do Carnamal remove `AGL, OCU, INT, FOR` e adiciona `FS` e `MT` em dados (`1d4` a `1d20`), além de alterar `calculateMaxStats`. **No Demologia Hub original, mantenha os 6 atributos clássicos (`VIT, AGL, FOR, OCU, INT, SAN`) e as fórmulas originais**:
     - `PV = 20 + (VIT × 6)`
     - `PE = 5 + (AGL × 3) + (SAN × 2)`
     - `Sanidade = 30 + (SAN × 4)`
3. **Background e Textos Temáticos do Carnamal**:
   - Em `src/App.tsx` (linha ~2558), manter o background padrão escuro do Demologia Hub em vez de `/carnamal_bg.svg`.
