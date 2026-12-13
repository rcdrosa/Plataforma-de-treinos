# Mapa de telas do RPG TERRA

Este documento mostra **onde mora cada tela** do app depois que o `app/page.tsx` foi quebrado em partes (Fase 2). Serve para quem precisa mexer numa tela e quer ir direto ao arquivo certo.

Como ler: cada tela tem (1) o que o usuário vê, (2) o arquivo novo, (3) os estados e ações principais e (4) a linha de origem no `app/page.tsx` **antes** da quebra (tag `legado-rpg-terra`, 3.476 linhas). Para ver o original: `git show legado-rpg-terra:app/page.tsx`.

## Como as peças se encaixam

- `app/page.tsx` (hoje ~150 linhas) só **monta a tela**: chama `useAppController()`, decide quais telas e janelas aparecem e entrega o conjunto de estados e ações (`ctx`) para cada uma.
- `app/hooks/use-app-controller.tsx` guarda **toda a lógica** que antes vivia dentro de `RPGTerraApplication` (estados, efeitos e ações), na mesma ordem de antes. Foi movida sem mudança de comportamento. Origem: linhas 712–2.870 do arquivo antigo.
- Cada tela/janela é um componente que recebe `{ ctx }`, pega do `ctx` só o que usa e devolve o mesmo JSX de antes. Os estados continuam no controlador (se morassem dentro da tela, seriam zerados toda vez que a tela fechasse, o que mudaria o comportamento).
- Janelas (`components/modals/`) decidem sozinhas se aparecem: quando a condição não é verdadeira, devolvem `null`.
- As regras de negócio continuam nos arquivos `app/*.mjs` (conquistas, XP, backup, acesso por perfil…). Funções e tipos soltos que ficavam no topo da página foram para `lib/`.

## Visão geral por quem usa

| Quem | Como chega | Telas |
| --- | --- | --- |
| Praticante | Hall → escolhe o nome → PIN (`/aluno/:id`) | Hall, PIN, Praticante (4 abas), Treino concluído |
| Mestre / Conselheiro | `/entrar/administrador` ou `/entrar/treinador/:id` (+ PIN administrativo) → `/treinador/...` | Painel do treinador (8 abas), criador de treino, janelas de confirmação |
| Mestre em consulta | Calendário do Mestre → "consulta" (`/treinador/alunos/:id/consulta`) | Consulta somente leitura |

## Endereços (rotas)

O app tem uma página só. O endereço é lido no navegador por `app/rotas.mjs`: `lerRota` traduz o caminho novo para os parâmetros internos de sempre (`papel`, `area`, `aba`, `perfil`…) e `escreverRota` faz o caminho inverso. No GitHub Pages tudo fica depois de `/Plataforma-de-treinos`.

| Endereço | Tela |
| --- | --- |
| `/` | Hall (seleção de perfil) |
| `/aluno/:id` (+ `/perfil`, `/treino-de-hoje`, `/registros`, `/conquistas`) | PIN do praticante e, depois, a aba pedida |
| `/entrar/administrador`, `/entrar/treinador/:id` | PIN do Mestre / de um Conselheiro |
| `/treinador` (+ `/acompanhamento`, `/treinos`, `/exercicios`, `/treinadores`, `/alunos`, `/conquistas`, `/avatares`, `/seguranca-dados`) `?perfil=administrador` ou `?perfil=<id>` | Painel do treinador na aba pedida |
| `/treinador/treinos/novo`, `/treinador/treinos/:id/editar` | Criador de treino |
| `/treinador/alunos/:id/consulta?chave=<nonce>` | Consulta do Mestre (somente leitura) |
| `/administracao` | Reservado: hoje abre o Hall |
| Qualquer outro caminho | Hall |

**Links antigos** (`?papel=guild-master`, `?papel=counselor&perfil-admin=…`, `?area=treinador&aba=…`, `?area=criador-treino&treino=…&retorno-nivel=…`, `?perfil=…`, `?praticante=…`, `?registro=…`, `?consulta-perfil=…&consulta-chave=…`) continuam funcionando: o app abre o mesmo destino e troca o endereço pelo novo sem recarregar (`canonicalizarEndereco`, `history.replaceState`). O nível no endereço usa `iniciante`/`intermediario`/`avancado`; o valor gravado nos dados não muda. Testes: `tests/rotas.test.mjs` (cada link antigo) e `tests/rotas-navegador.test.mjs` (F5 no Chrome).

## Estilo (Grimório)

- Tokens (cores, 7 tamanhos de letra, raios, tempos de movimento) e fontes: `app/styles/grimorio/tokens.css`.
- Estilo de cada tela, por cima do `app/globals.css` antigo: `app/styles/grimorio/telas.css` (seções com o nome da tela).
- Antes/depois em `docs/design-grimorio/` (capturas e medições).

## 1. Telas principais

### Barra superior
- **O usuário vê:** o logotipo TERRA (botão que volta ao início) e, à direita, um botão que muda conforme a tela: "Encerrar sessão", "Fechar aba" (painel do treinador em página própria) ou "Fechar criador". No Hall não aparece botão.
- **Arquivo:** `components/screens/AppTopBar.tsx`
- **Estados/ações:** `route`, `screen`, `exitSession`, `closeTrainerArea`, `closeWorkoutBuilder`, `administrativeAuthPhase`.
- **Origem:** linhas 2.873–2.884.

### Faixa "Modo Mestre no perfil de …"
- **O usuário vê:** aviso no alto quando o Mestre está dentro do perfil de um praticante, com botão "Sair do modo Mestre".
- **Arquivo:** continua em `app/page.tsx` (uma linha).
- **Estados/ações:** `assistedAccessActive`, `student`, `exitSession`.
- **Origem:** linha 2.887.

### Hall (seleção de praticante)
- **O usuário vê:** "Quem está cruzando os Portões da Força?", o campo "LOCALIZAR PERFIL", os cartões de perfil (praticantes, Mestre e Conselheiros, cada um com seu avatar), "Tarefas concluídas" (avisos de ciclos terminados) e o ranking "Dias treinados" do mês (conta os dias com treino concluído no histórico de treinos, a mesma fonte do Perfil: `practitionerMonthlyRanking` em `app/monthly-frequency.mjs`). O aviso "Estação disponível" foi retirado em 14/12/2026.
- **Arquivo:** `components/screens/HallScreen.tsx`
- **Estados/ações:** `hallSearch`/`setHallSearch`, `sortedActiveStudents`, `ranking`, `profileCompletedCyclePlans`, `chooseStudent`.
- **Origem:** linhas 2.889–2.911.

### Validando sessão / Perfil administrativo não encontrado
- **O usuário vê:** "Validando sessão…" enquanto o acesso do Mestre/Conselheiro é conferido; ou "Perfil administrativo não encontrado" com botão para voltar ao Hall.
- **Arquivos:** `components/screens/AccessLoadingScreen.tsx`, `components/screens/AccessDeniedScreen.tsx` (não usam estado do controlador).
- **Origem:** linhas 2.912 e 2.914.

### Consulta do Mestre (somente leitura)
- **O usuário vê:** os registros de um praticante, sem poder editar; ou o aviso "Abra novamente pelo Calendário do Mestre" se o vínculo expirou.
- **Arquivos:** `components/practitioners/MasterReadOnlyConsultation.tsx` (já existia); o aviso de expiração continua em `app/page.tsx`.
- **Estados/ações:** `masterConsultation`, `allWorkoutHistory`.
- **Origem:** linhas 2.915–2.918.

### Tela de PIN
- **O usuário vê:** "Olá, NOME — Digite seu PIN", teclado numérico, mensagem de erro e, no acesso assistido, o campo "PIN do Mestre".
- **Arquivo:** `components/screens/PinScreen.tsx`
- **Estados/ações:** `pin`/`setPin`, `pinError`, `enterDigit`, `submitProfilePin`, `leavePinScreen`, `masterPin`, `enterAssistedMode`.
- **Origem:** linhas 2.920–2.936.

### Praticante (tela com abas)
- **O usuário vê:** à esquerda o personagem (avatar, classe, nível, barra de experiência, treinos realizados, emblemas); à direita as abas **Perfil**, **Treino de hoje**, **Registros** e **Conquistas**.
- **Arquivos:**
  - `components/screens/PractitionerScreen.tsx` — a casca com as abas;
  - `components/screens/PractitionerCharacterPanel.tsx` — painel do personagem;
  - `components/screens/PractitionerProfileTab.tsx` — aba Perfil (próximo treino, ciclo, frequência anual, cargas, calendário, últimos treinos);
  - `components/screens/PractitionerTrainingTab.tsx` — aba Treino de hoje (blocos, exercícios, cargas, observações pessoais, finalizar);
  - Registros e Conquistas usam `components/practitioners/PractitionerWorkoutHistory.tsx` e `components/achievements/PractitionerAchievementGallery.tsx` (já existiam).
- **Estados/ações:** `profileTab`/`setProfileTab`, `student`, `xpView`, `cycleProjection`, `currentBlocks`, `doneBlocks`, `editingLoad`, `loadDraft`, `exerciseNotes`, `historyNotice`, `highlightedHistoryId`.
- **Origem:** linhas 2.938–3.060.

### Treino concluído
- **O usuário vê:** "QUEST CONCLUÍDA — O trabalho foi feito.", XP ganho e botão para continuar.
- **Arquivo:** `components/screens/CompleteScreen.tsx`
- **Estados/ações:** `lastCompletedWorkout`, `lastXpReward`, `completionPhase`, `advanceWorkoutCompletion`, `completionAchievementItems`.
- **Origem:** linhas 3.062–3.072.

### Avisos de conquista nova
- **O usuário vê:** janela de celebração com as conquistas liberadas (depois do treino, ou ao abrir o perfil).
- **Arquivo:** `components/achievements/AchievementNotificationDialog.tsx` (já existia); as duas chamadas continuam em `app/page.tsx`.
- **Origem:** linhas 3.073–3.078.

### Criador de treino
- **O usuário vê:** "BIBLIOTECA DE TREINOS — Novo treino" (ou "Editar treino" / "Duplicar treino"), em janela ou em página própria (`?area=criador-treino`), com nome, blocos e exercícios; antes disso, "Carregando treino selecionado…" quando está editando.
- **Arquivos:** `components/screens/WorkoutCreatorScreen.tsx`, `components/screens/WorkoutEditLoadingScreen.tsx`
- **Estados/ações:** `workoutDraft`/`setWorkoutDraft`, `addWorkoutBlock`, `addExerciseToBlock`, `saveGrimoireWorkout`, `closeWorkoutBuilder`, `workoutSaveNotice`.
- **Origem:** linhas 3.126–3.151.

## 2. Painel do treinador (Mestre e Conselheiro)

- **O usuário vê (Grimório):** menu lateral de 256 px com o medalhão do Mestre/Conselheiro (abre a escolha de avatar) e as abas em 3 grupos (Dia a dia, Biblioteca, Gestão); a área principal tem título e frase de apoio por aba (mapa `TAB_HEAD`). A aba que abre primeiro é **Acompanhamento**. Cada papel só vê as abas que pode usar (`allowedTrainerTab`). Ações perigosas ficam no menu "⋯" (`components/shared/MoreMenu.tsx`).
- **Arquivo da casca:** `components/trainer/TrainerPanel.tsx`
- **Estados/ações:** `adminTab`, `changeTrainerTab`, `openExerciseAdminTab`, `openWorkoutAdminTab`, `closeTrainerArea`, `currentRole`, `trainerAuthorized`.
- **Origem:** linhas 3.224–3.348 (as abas, 3.243–3.346).

| Aba | O usuário vê | Arquivo | Estados/ações principais | Origem |
| --- | --- | --- | --- | --- |
| Exercícios | Cadastro de exercício, biblioteca com busca/filtros, quarentena e gestão de filtros | `components/trainer/TrainerExercisesTab.tsx` | `newExercise`, `addExercise`, `exerciseSearch`, `exerciseLibraryView`, `exerciseQuarantine`, `manageExerciseFilter` | 3.256–3.275 |
| Treinos | Prescrição de sequência para um praticante (A–D), prescrições em andamento, biblioteca de treinos com níveis e quarentena | `components/trainer/TrainerWorkoutsTab.tsx` | `cyclePrescription`, `prescribeCycles`, `prescriptionSearch`, `workoutLibrary`, `removeWorkout`, `duplicateWorkout` | 3.277–3.308 |
| Acompanhamento | Painel de alertas e evolução de cada praticante | `components/trainer/TrainerTrackingTab.tsx` (usa `components/practitioners/PractitionerTracking.tsx`) | `trackingDashboards`, `allWorkoutHistory`, `openTrackedWorkoutRecord` | 3.244–3.254 |
| Professores | Cadastro/edição de professores, vínculos com praticantes, quarentena (só Mestre) | `components/trainer/TrainerTeachersTab.tsx` (estados e ações em `app/hooks/use-teacher-management.tsx`) | `teacherDraft`, `saveTeacher`, `requestTeacherAction`, `teacherView` | 3.310–3.325 |
| Praticantes | Lista, busca, cadastro, PIN, quarentena e remoção de praticantes | `components/trainer/TrainerPractitionersTab.tsx` | `visibleAdminStudents`, `practitionerView`, `openPractitionerRegistration`, `requestPractitionerRemoval` | 3.327–3.342 |
| Biblioteca de Conquistas | Catálogo de conquistas do Mestre (só Mestre) | `components/trainer/TrainerAchievementsTab.tsx` (usa `components/achievements/MasterAchievementLibrary.tsx`) | `masterAchievementCatalog`, `changeMasterAchievementCatalog` | 3.243 |
| Avatares | Biblioteca de avatares por classe/gênero/estágio (só Mestre) | `components/avatars/AvatarLibrary.tsx` (chamado direto pela casca do painel) | — | 3.344 |
| Segurança dos Dados | Backup, restauração, controle de demonstração e o cartão "Nuvem" (só Mestre) | `components/trainer/TrainerSecurityTab.tsx` (usa `components/security/DataSecurityBackup.tsx` e `components/cloud/CloudPanel.tsx`) | `adminExercises`, `workoutLibrary`, `masterAchievementCatalog` | 3.345 |

## 3. Janelas de confirmação e formulários (`components/modals/`)

Todas decidem sozinhas se aparecem (`return null` quando o estado não pede).

| Janela | O usuário vê | Arquivo | Estado que abre | Origem |
| --- | --- | --- | --- | --- |
| Concluir treino | "Concluir treino?" / "Encerrar treino parcial?" com registro opcional de café/chá, ou "Nenhum bloco concluído" (voltar ou abandonar a sessão) | `WorkoutCompletionConfirmationModal.tsx` | `showWorkoutCompletionConfirmation` | 3.044 |
| Excluir registro do histórico | Confirmação em duas etapas | `HistoryDeleteModal.tsx` | `pendingHistoryDelete` | 3.079 |
| Editar exercício da prescrição (só no acesso assistido do Mestre; o praticante sozinho não vê o botão no menu "⋯") | "Editar exercício?" → "Digite o PIN do Mestre" → escolha do substituto (vale só para a prescrição atual) | `ExerciseEditModal.tsx` | `exerciseEdit` | 3.092 |
| Editar exercício da biblioteca | Formulário de edição | `AdminExerciseEditModal.tsx` | `editingAdminExercise` | 3.423 |
| Enviar exercício à quarentena | Confirmação | `ExerciseRemovalModal.tsx` | `pendingExerciseRemoval` | 3.446 |
| Excluir exercício definitivamente | Confirmação digitada | `ExercisePermanentDeleteModal.tsx` | `pendingExercisePermanentDelete` | 3.459 |
| Novo/editar praticante | Formulário de cadastro | `NewPractitionerModal.tsx` | `showNewPractitioner` | 3.153 |
| Trocar PIN do praticante | Campos de PIN | `PractitionerPinModal.tsx` | `pinEditingPractitioner` | 3.178 |
| Sair do criador sem salvar | Confirmação | `WorkoutCreatorExitModal.tsx` | `workoutCreatorExitConfirmation` | 3.196 |
| Confirmar prescrição | Resumo da sequência antes de gravar | `PrescriptionConfirmationModal.tsx` | `pendingPrescriptionConfirmation` | 3.206 |
| Ação de professor | Quarentena, restauração ou exclusão (2 etapas) | `TeacherActionModal.tsx` | `pendingTeacherAction` | 3.350 |
| Remover praticante | Mostra o que será afetado e pede confirmação | `PractitionerRemovalModal.tsx` | `pendingPractitionerRemoval` | 3.363 |
| Arquivar treino | Confirmação | `WorkoutRemovalModal.tsx` | `pendingWorkoutRemoval` | 3.394 |
| Excluir treino definitivamente | Confirmação digitada | `WorkoutPermanentDeleteModal.tsx` | `pendingWorkoutPermanentDelete` | 3.396 |
| Prévia do treino | Visualização somente leitura | `WorkoutPreviewModal.tsx` | `previewWorkout` | 3.398 |

## 4. Fora do `RPGTerraApplication`

- **Porta de entrada (`Home`)**: confere se há restauração de backup pendente antes de abrir o app. Mostra "Verificando a integridade dos dados locais…", "RPG TERRA bloqueado" ou "Manutenção local em andamento" quando for o caso. Continua em `app/page.tsx` (origem: linhas 3.464–3.476).
- **Portão da nuvem (Fase 3)**: `components/cloud/CloudGate.tsx`, logo depois da porta de entrada. Sem configuração do Supabase, não aparece (modo local). Com configuração: "Conectando à nuvem…", login da equipe (e-mail e senha), "Carregando os dados da equipe…" e, com o app aberto, o aviso no topo quando algo não está sincronizado (sem internet, sessão expirada, conflito, nuvem vazia). O texto dos avisos está em `SYNC_MESSAGES` (`app/cloud-sync.mjs`). Cada etapa da carga tem limite de 15 s (`app/cloud-load-guard.mjs`); depois de 12 s numa tela de carga aparecem "Está demorando mais que o normal.", "Tentar de novo" e "Abrir com os dados deste computador" (`components/cloud/SlowLoadingActions.tsx`, também na porta de entrada em `app/page.tsx`). O console mostra `[nuvem] etapa X concluída em N ms`.
- **Cartão "Nuvem"** (aba Segurança dos Dados, só Mestre): `components/cloud/CloudPanel.tsx` — envio inicial dos dados deste computador (resumo, confirmação, conferência) e "Sair da nuvem neste computador".
- **Componentes de uso geral** (já existentes): `components/shared/GameAvatar.tsx`, `components/auth/PinFields.tsx`, `components/workout/TrainingCalendar.tsx`.
- **Componentes extraídos antes das telas**: `components/shared/{ExerciseListHeading,AchievementFamilyChoice}.tsx` e `components/workout/{ExerciseAutocomplete,ExercisePrescriptionEditor,WorkoutLoadHistoryStrip}.tsx`.
