# Mapa de telas do RPG TERRA

Este documento mostra **onde mora cada tela** do app depois que o `src/app/page.tsx` foi quebrado em partes (Fase 2). Serve para quem precisa mexer numa tela e quer ir direto ao arquivo certo.

Como ler: cada tela tem (1) o que o usuário vê, (2) o arquivo novo, (3) os estados e ações principais e (4) a linha de origem no `app/page.tsx` **antes** da quebra (tag `legado-rpg-terra`, 3.476 linhas; desde a Etapa 5 da renomeação a página mora em `src/app/page.tsx`). Para ver o original: `git show legado-rpg-terra:app/page.tsx`.

## Como as peças se encaixam

- `src/app/page.tsx` (hoje ~150 linhas) só **monta a tela**: chama `useAppController()`, decide quais telas e janelas aparecem e entrega o conjunto de estados e ações (`ctx`) para cada uma.
- `src/app/hooks/use-app-controller.tsx` guarda **toda a lógica** que antes vivia dentro de `RPGTerraApplication` (estados, efeitos e ações), na mesma ordem de antes. Foi movida sem mudança de comportamento. Origem: linhas 712–2.870 do arquivo antigo.
- Cada tela/janela é um componente que recebe `{ ctx }`, pega do `ctx` só o que usa e devolve o mesmo JSX de antes. Os estados continuam no controlador (se morassem dentro da tela, seriam zerados toda vez que a tela fechasse, o que mudaria o comportamento).
- Janelas (em `componentes/` de cada funcionalidade, por exemplo `src/funcionalidades/treinos/componentes/RemocaoTreinoModal.tsx`) decidem sozinhas se aparecem: quando a condição não é verdadeira, devolvem `null`.
- As regras de negócio ficam nos arquivos `*.mjs` de `src/funcionalidades/<área>/` (conquistas, XP, backup…; o acesso por perfil em `src/app/controle-acesso.mjs`). Funções e tipos soltos que ficavam no topo da página estão em `src/compartilhado/` (`armazenamento/`, `utilitarios/`, `tipos/`).

## Visão geral por quem usa

| Quem | Como chega | Telas |
| --- | --- | --- |
| Aluno | Hall → escolhe o nome → PIN (`/aluno/:id`) | Hall, PIN, tela do aluno (4 abas), Treino concluído |
| Administrador / treinador | `/entrar/administrador` ou `/entrar/treinador/:id` (+ PIN administrativo) → `/treinador/...` | Painel do treinador (8 abas), criador de treino, janelas de confirmação |
| Administrador em consulta | Calendário de treinos concluídos → "consulta" (`/treinador/alunos/:id/consulta`) | Consulta somente leitura |
| Crianças (Planeta Terrinha) | Área logada → cartão **Planeta Terrinha** (modo local: endereço da raiz com `#kids`) | PIN, administração (4 abas), "Quem vai jogar agora?", bichinho, dado, mapa, área de zoom, conclusão (seção 6) |

## Endereços (rotas)

O app tem uma página só. O endereço é lido no navegador por `src/app/rotas.mjs`: `lerRota` traduz o caminho novo para os parâmetros internos de sempre (`papel`, `area`, `aba`, `perfil`…) e `escreverRota` faz o caminho inverso. No GitHub Pages tudo fica depois de `/Plataforma-de-treinos`.

| Endereço | Tela |
| --- | --- |
| `/` | Hall (seleção de perfil) |
| `/aluno/:id` (+ `/perfil`, `/treino-de-hoje`, `/registros`, `/conquistas`) | PIN do aluno e, depois, a aba pedida |
| `/entrar/administrador`, `/entrar/treinador/:id` | PIN do administrador / de um treinador |
| `/treinador` (+ `/acompanhamento`, `/treinos`, `/exercicios`, `/treinadores`, `/alunos`, `/conquistas`, `/avatares`, `/seguranca-dados`) `?perfil=administrador` ou `?perfil=<id>` | Painel do treinador na aba pedida |
| `/treinador/treinos/novo`, `/treinador/treinos/:id/editar` | Criador de treino |
| `/treinador/alunos/:id/consulta?chave=<nonce>` | Consulta do administrador (somente leitura) |
| `/administracao` | Reservado: hoje abre o Hall |
| Qualquer outro caminho | Hall |

**Links antigos** (`?papel=guild-master`, `?papel=counselor&perfil-admin=…`, `?area=treinador&aba=…`, `?area=criador-treino&treino=…&retorno-nivel=…`, `?perfil=…`, `?praticante=…`, `?registro=…`, `?consulta-perfil=…&consulta-chave=…`) continuam funcionando: o app abre o mesmo destino e troca o endereço pelo novo sem recarregar (`canonicalizarEndereco`, `history.replaceState`). O nível no endereço usa `iniciante`/`intermediario`/`avancado`; o valor gravado nos dados não muda. Testes: `tests/rotas.test.mjs` (cada link antigo) e `tests/navegador-rotas.test.mjs` (F5 no Chrome).

## Estilo (Grimório)

- Tokens (cores, 7 tamanhos de letra, raios, tempos de movimento) e fontes: `src/tema/grimorio/tokens.css`.
- Estilo de cada tela, por cima do `src/app/globals.css` antigo: `src/tema/grimorio/telas.css` (seções com o nome da tela).
- Antes/depois em `docs/design-grimorio/` (capturas e medições).

## 1. Telas principais

### Barra superior
- **O usuário vê:** o logotipo TERRA (botão que volta ao início) e, à direita, um botão que muda conforme a tela: "Encerrar sessão", "Fechar aba" (painel do treinador em página própria) ou "Fechar criador". No Hall não aparece botão.
- **Arquivo:** `src/app/telas/AppTopBar.tsx`
- **Estados/ações:** `route`, `screen`, `exitSession`, `closeTrainerArea`, `closeWorkoutBuilder`, `administrativeAuthPhase`.
- **Origem:** linhas 2.873–2.884.

### Faixa "Modo administrador no perfil de …"
- **O usuário vê:** aviso no alto quando o administrador está dentro do perfil de um aluno, com botão "Sair do modo administrador".
- **Arquivo:** continua em `src/app/page.tsx` (uma linha).
- **Estados/ações:** `assistedAccessActive`, `student`, `exitSession`.
- **Origem:** linha 2.887.

### Hall (seleção de aluno)
- **O usuário vê:** "Quem está cruzando os Portões da Força?", o campo "LOCALIZAR PERFIL", os cartões de perfil (alunos, administrador e treinadores, cada um com seu avatar; o cargo aparece como "Administrador" e "Treinador"), "Tarefas concluídas" (avisos de ciclos terminados) e o ranking "Dias treinados" do mês (conta os dias com treino concluído no histórico de treinos, a mesma fonte do Perfil: `practitionerMonthlyRanking` em `src/funcionalidades/acompanhamento/frequencia-mensal.mjs`). O aviso "Estação disponível" foi retirado em 14/12/2026.
- **Arquivo:** `src/app/telas/TelaSelecaoPerfil.tsx`
- **Estados/ações:** `hallSearch`/`setHallSearch`, `sortedActiveStudents`, `ranking`, `profileCompletedCyclePlans`, `chooseStudent`.
- **Origem:** linhas 2.889–2.911.

### Validando sessão / Perfil administrativo não encontrado
- **O usuário vê:** "Validando sessão…" enquanto o acesso do administrador/treinador é conferido; ou "Perfil administrativo não encontrado" com botão para voltar ao Hall.
- **Arquivos:** `src/app/telas/AccessLoadingTela.tsx`, `src/app/telas/AccessDeniedTela.tsx` (não usam estado do controlador).
- **Origem:** linhas 2.912 e 2.914.

### Consulta do administrador (somente leitura)
- **O usuário vê:** os registros de um aluno, sem poder editar ("Você continua autenticado como administrador. Nenhuma sessão de aluno foi criada."); ou o aviso "Abra novamente pelo Calendário de treinos concluídos" se o vínculo expirou.
- **Arquivos:** `src/funcionalidades/acompanhamento/componentes/AdministradorReadOnlyConsulta.tsx` (já existia); o aviso de expiração continua em `src/app/page.tsx`.
- **Estados/ações:** `masterConsultation`, `allWorkoutHistory`.
- **Origem:** linhas 2.915–2.918.

### Tela de PIN
- **O usuário vê:** "Olá, NOME — Digite seu PIN", teclado numérico, mensagem de erro e, no acesso assistido, "Acesso do administrador" com o campo "PIN do administrador".
- **Arquivo:** `src/app/telas/PinTela.tsx`
- **Estados/ações:** `pin`/`setPin`, `pinError`, `enterDigit`, `submitProfilePin`, `leavePinScreen`, `masterPin`, `enterAssistedMode`.
- **Origem:** linhas 2.920–2.936.

### Aluno (tela com abas)
- **O usuário vê:** à esquerda o personagem (avatar, classe, nível, barra de experiência, treinos realizados, emblemas); à direita as abas **Perfil**, **Treino de hoje**, **Registros** e **Conquistas**.
- **Arquivos:**
  - `src/funcionalidades/alunos/componentes/TelaAluno.tsx` — a casca com as abas;
  - `src/funcionalidades/alunos/componentes/PainelPersonagemAluno.tsx` — painel do personagem;
  - `src/funcionalidades/alunos/componentes/AbaPerfilAluno.tsx` — aba Perfil (próximo treino, ciclo, frequência anual, cargas, calendário, últimos treinos);
  - `src/funcionalidades/alunos/componentes/AbaTreinoAluno.tsx` — aba Treino de hoje (blocos, exercícios, cargas, observações pessoais, finalizar);
  - Registros e Conquistas usam `src/funcionalidades/treinos/componentes/HistoricoTreinosAlunos.tsx` e `src/funcionalidades/gamificacao/componentes/GaleriaConquistasAlunos.tsx` (já existiam).
- **Estados/ações:** `profileTab`/`setProfileTab`, `student`, `xpView`, `cycleProjection`, `currentBlocks`, `doneBlocks`, `editingLoad`, `loadDraft`, `exerciseNotes`, `historyNotice`, `highlightedHistoryId`.
- **Origem:** linhas 2.938–3.060.

### Treino concluído
- **O usuário vê:** "QUEST CONCLUÍDA — O trabalho foi feito.", XP ganho e botão para continuar.
- **Arquivo:** `src/funcionalidades/alunos/componentes/TelaTreinoConcluido.tsx`
- **Estados/ações:** `lastCompletedWorkout`, `lastXpReward`, `completionPhase`, `advanceWorkoutCompletion`, `completionAchievementItems`.
- **Origem:** linhas 3.062–3.072.

### Avisos de conquista nova
- **O usuário vê:** janela de celebração com as conquistas liberadas (depois do treino, ou ao abrir o perfil).
- **Arquivo:** `src/funcionalidades/gamificacao/componentes/NotificacaoConquistaDialog.tsx` (já existia); as duas chamadas continuam em `src/app/page.tsx`.
- **Origem:** linhas 3.073–3.078.

### Criador de treino
- **O usuário vê:** "BIBLIOTECA DE TREINOS — Novo treino" (ou "Editar treino" / "Duplicar treino"), em janela ou em página própria (`?area=criador-treino`), com nome, blocos e exercícios; antes disso, "Carregando treino selecionado…" quando está editando.
- **Arquivos:** `src/funcionalidades/treinos/componentes/TelaCriadorTreino.tsx`, `src/funcionalidades/treinos/componentes/TreinoEditLoadingTela.tsx`
- **Estados/ações:** `workoutDraft`/`setWorkoutDraft`, `addWorkoutBlock`, `addExerciseToBlock`, `saveGrimoireWorkout`, `closeWorkoutBuilder`, `workoutSaveNotice`.
- **Origem:** linhas 3.126–3.151.

## 2. Painel do treinador (administrador e treinador)

**Aba no endereço (lote modo-base-real, item 6.2):** ao trocar de aba o app escreve `/treinador/<aba>` no endereço (sem recarregar; `enderecoComAba` em `src/app/rotas.mjs`), mantendo `?perfil=…`. Assim o F5 volta para a aba em que estava. Teste: `tests/navegador-painel-abas.test.mjs`.

**Estado vazio (item 1.4):** sem alunos, treinos ou exercícios cadastrados, a escolha de perfil, o Acompanhamento, Alunos, Treinos e Exercícios mostram uma frase dizendo o que fazer («Nenhum aluno cadastrado. Use Novo aluno…»).

**Apagar sem deixar registro (item 2.2):** no menu ⋯ de um aluno que nunca concluiu treino, só para o administrador; pede a frase «apagar sem registro». «Excluir de vez» (arquivados) não mudou.

- **O usuário vê (Grimório):** menu lateral de 256 px com o medalhão do administrador/treinador (abre a escolha de avatar) e as abas em 3 grupos (Dia a dia, Biblioteca, Gestão); a área principal tem título e frase de apoio por aba (mapa `TAB_HEAD`). A aba que abre primeiro é **Acompanhamento**. Cada papel só vê as abas que pode usar (`allowedTrainerTab`). Ações perigosas ficam no menu "⋯" (`src/compartilhado/ui/MoreMenu.tsx`).
- **Arquivo da casca:** `src/funcionalidades/treinadores/componentes/PainelTreinador.tsx`
- **Estados/ações:** `adminTab`, `changeTrainerTab`, `openExerciseAdminTab`, `openWorkoutAdminTab`, `closeTrainerArea`, `currentRole`, `trainerAuthorized`.
- **Origem:** linhas 3.224–3.348 (as abas, 3.243–3.346).

| Aba | O usuário vê | Arquivo | Estados/ações principais | Origem |
| --- | --- | --- | --- | --- |
| Exercícios | Cadastro de exercício, biblioteca com busca/filtros, quarentena e gestão de filtros | `src/funcionalidades/treinadores/componentes/AbaExerciciosTreinador.tsx` | `newExercise`, `addExercise`, `exerciseSearch`, `exerciseLibraryView`, `exerciseQuarantine`, `manageExerciseFilter` | 3.256–3.275 |
| Treinos | Prescrição de sequência para um aluno (A–D), prescrições em andamento, biblioteca de treinos com níveis e quarentena; «+ Novo treino» fica na linha das sub-abas (Prescrever e Biblioteca; some em Treinos ocultos) e o construtor volta sempre para a Biblioteca | `src/funcionalidades/treinadores/componentes/AbaTreinosTreinador.tsx` | `cyclePrescription`, `prescribeCycles`, `prescriptionSearch`, `workoutLibrary`, `removeWorkout`, `duplicateWorkout` | 3.277–3.308 |
| Acompanhamento | Painel de alertas e evolução de cada aluno | `src/funcionalidades/treinadores/componentes/AbaAcompanhamentoTreinador.tsx` (usa `src/funcionalidades/acompanhamento/componentes/AcompanhamentoAluno.tsx`) | `trackingDashboards`, `allWorkoutHistory`, `openTrackedWorkoutRecord` | 3.244–3.254 |
| Treinadores | Cadastro/edição de treinadores, vínculos com alunos, quarentena (só administrador) | `src/funcionalidades/treinadores/componentes/AbaTreinadoresTreinador.tsx` (estados e ações em `src/funcionalidades/treinadores/use-gestao-treinadores.tsx`) | `teacherDraft`, `saveTeacher`, `requestTeacherAction`, `teacherView` | 3.310–3.325 |
| Alunos | Lista, busca, cadastro, PIN, quarentena e remoção de alunos | `src/funcionalidades/treinadores/componentes/AbaAlunosTreinador.tsx` | `visibleAdminStudents`, `practitionerView`, `openPractitionerRegistration`, `requestPractitionerRemoval` | 3.327–3.342 |
| Biblioteca de Conquistas | Catálogo de conquistas do administrador (só administrador) | `src/funcionalidades/treinadores/componentes/AbaConquistasTreinador.tsx` (usa `src/funcionalidades/gamificacao/componentes/BibliotecaConquistasAdministrador.tsx`) | `masterAchievementCatalog`, `changeMasterAchievementCatalog` | 3.243 |
| Avatares | Biblioteca de avatares por classe/gênero/estágio (só administrador) | `src/funcionalidades/gamificacao/componentes/AvatarBiblioteca.tsx` (chamado direto pela casca do painel) | — | 3.344 |
| Segurança dos Dados | Backup, restauração, controle de demonstração e o cartão "Nuvem" (só administrador) | `src/funcionalidades/treinadores/componentes/TreinadorSecurityAba.tsx` (usa `src/funcionalidades/backup/componentes/DataSecurityBackup.tsx` e `src/funcionalidades/nuvem/componentes/CloudPainel.tsx`) | `adminExercises`, `workoutLibrary`, `masterAchievementCatalog` | 3.345 |

## 3. Janelas de confirmação e formulários (`src/funcionalidades/<área>/componentes/`)

Todas decidem sozinhas se aparecem (`return null` quando o estado não pede).

| Janela | O usuário vê | Arquivo | Estado que abre | Origem |
| --- | --- | --- | --- | --- |
| Concluir treino | "Concluir treino?" / "Encerrar treino parcial?" com registro opcional de café/chá, ou "Nenhum bloco concluído" (voltar ou abandonar a sessão) | `src/funcionalidades/treinos/componentes/ConclusaoTreinoConfirmationModal.tsx` | `showWorkoutCompletionConfirmation` | 3.044 |
| Excluir registro do histórico | Confirmação em duas etapas | `src/funcionalidades/treinos/componentes/HistoricoDeleteModal.tsx` | `pendingHistoryDelete` | 3.079 |
| Editar exercício da prescrição (só no acesso assistido do administrador; o aluno sozinho não vê o botão no menu "⋯") | "Editar exercício?" → "Digite o PIN do administrador" → escolha do substituto (vale só para a prescrição atual) | `src/funcionalidades/treinos/componentes/ExercicioEditModal.tsx` | `exerciseEdit` | 3.092 |
| Editar exercício da biblioteca | Formulário de edição | `src/funcionalidades/exercicios/componentes/AdminExercicioEditModal.tsx` | `editingAdminExercise` | 3.423 |
| Enviar exercício à quarentena | Confirmação | `src/funcionalidades/exercicios/componentes/RemocaoExercicioModal.tsx` | `pendingExerciseRemoval` | 3.446 |
| Excluir exercício definitivamente | Confirmação digitada | `src/funcionalidades/exercicios/componentes/ExercicioPermanentDeleteModal.tsx` | `pendingExercisePermanentDelete` | 3.459 |
| Novo/editar aluno | Formulário de cadastro | `src/funcionalidades/alunos/componentes/NewAlunoModal.tsx` | `showNewPractitioner` | 3.153 |
| Trocar PIN do aluno | Campos de PIN | `src/funcionalidades/alunos/componentes/AlunoPinModal.tsx` | `pinEditingPractitioner` | 3.178 |
| Sair do criador sem salvar | Confirmação | `src/funcionalidades/treinos/componentes/CriadorTreinoExitModal.tsx` | `workoutCreatorExitConfirmation` | 3.196 |
| Confirmar prescrição | Resumo da sequência antes de gravar | `src/funcionalidades/treinos/componentes/PrescricaoConfirmationModal.tsx` | `pendingPrescriptionConfirmation` | 3.206 |
| Ação de treinador | Quarentena, restauração ou exclusão (2 etapas) | `src/funcionalidades/treinadores/componentes/TreinadorActionModal.tsx` | `pendingTeacherAction` | 3.350 |
| Remover aluno | Mostra o que será afetado e pede confirmação | `src/funcionalidades/alunos/componentes/RemocaoAlunoModal.tsx` | `pendingPractitionerRemoval` | 3.363 |
| Arquivar treino | Confirmação | `src/funcionalidades/treinos/componentes/RemocaoTreinoModal.tsx` | `pendingWorkoutRemoval` | 3.394 |
| Excluir treino definitivamente | Confirmação digitada | `src/funcionalidades/treinos/componentes/TreinoPermanentDeleteModal.tsx` | `pendingWorkoutPermanentDelete` | 3.396 |
| Prévia do treino | Visualização somente leitura | `src/funcionalidades/treinos/componentes/TreinoPreviewModal.tsx` | `previewWorkout` | 3.398 |

## 4. Fora do `RPGTerraApplication`

- **Porta de entrada (`Home`)**: confere se há restauração de backup pendente antes de abrir o app. Mostra "Verificando a integridade dos dados locais…", "RPG TERRA bloqueado" ou "Manutenção local em andamento" quando for o caso. Continua em `src/app/page.tsx` (origem: linhas 3.464–3.476).
- **Portão da nuvem (Fase 3)**: `src/funcionalidades/nuvem/componentes/CloudGate.tsx`, logo depois da porta de entrada. Sem configuração do Supabase, não aparece (modo local). Com configuração: "Conectando à nuvem…", login da equipe (e-mail e senha), "Carregando os dados da equipe…" e, com o app aberto, o aviso no topo quando algo não está sincronizado (sem internet, sessão expirada, conflito, nuvem vazia). O texto dos avisos está em `SYNC_MESSAGES` (`src/funcionalidades/nuvem/sincronizacao-nuvem.mjs`). Cada etapa da carga tem limite de 15 s (`src/funcionalidades/nuvem/limite-carga-nuvem.mjs`); depois de 12 s numa tela de carga aparecem "Está demorando mais que o normal.", "Tentar de novo" e "Abrir com os dados deste computador" (`src/funcionalidades/nuvem/componentes/SlowLoadingActions.tsx`, também na porta de entrada em `src/app/page.tsx`). O console mostra `[nuvem] etapa X concluída em N ms`.
- **Cartão "Nuvem"** (aba Segurança dos Dados, só administrador): `src/funcionalidades/nuvem/componentes/CloudPainel.tsx` — envio inicial dos dados deste computador (resumo, confirmação, conferência) e "Sair da nuvem neste computador".
- **Componentes de uso geral** (já existentes): `src/funcionalidades/gamificacao/componentes/GameAvatar.tsx`, `src/compartilhado/ui/PinFields.tsx`, `src/funcionalidades/acompanhamento/componentes/CalendarioTreinos.tsx`.
- **Componentes extraídos antes das telas**: `src/funcionalidades/exercicios/componentes/{ExercicioListHeading,ExercicioAutocomplete}.tsx`, `src/funcionalidades/gamificacao/componentes/FamiliaConquistaChoice.tsx` e `src/funcionalidades/treinos/componentes/{PrescricaoExercicioEditor,HistoricoCargasTreinosStrip}.tsx`.
- **Telas de bloqueio da porta de entrada** ("RPG TERRA bloqueado" e "Manutenção local em andamento", `src/app/page.tsx`): desde o lote regras-ricardo-lgpd têm a frase "O que está acontecendo: …" e o botão "Tentar de novo" (recarrega).

## 5. O que mudou no lote regras-ricardo-lgpd (17/12/2026)

Resumo por tela; o detalhe e os motivos estão em `docs/lote-regras-ricardo/RELATORIO.md`. Desde o lote modo-base-real (22/12/2026) a tela usa só três cargos: "aluno", "treinador" e "administrador" (antes: praticante; professor/Conselheiro; Mestre/professor administrador). Os nomes antigos continuam valendo para os identificadores internos (`practitioner`, `counselor`, `guild-master`); de/para em `docs/VOCABULARIO.md`.

| Onde | O que mudou | Arquivos |
| --- | --- | --- |
| Escolha de perfil e Acompanhamento | Abrir um perfil (aluno, treinador, administrador) abre **em outra aba** do navegador; a aba do portal fica aberta. "Voltar ao Acompanhamento" só aparece quando o perfil foi aberto na mesma aba. | `src/app/navegacao-perfis.mjs`, `src/app/telas/TelaSelecaoPerfil.tsx`, `AcompanhamentoAluno.tsx` |
| `/aluno/:id` com id inexistente | Mostra "Aluno não encontrado" (não abre outro aluno). | `src/funcionalidades/alunos/rota-aluno.mjs` |
| Tela de PIN | Depois de tentativas erradas o PIN fica bloqueado por um tempo, com contagem regressiva (vale entre abas); o administrador com o PIN inicial troca o PIN ("Crie o PIN do administrador") ao entrar por `/entrar/administrador`. | `src/funcionalidades/alunos/conferencia-pin.mjs`, `src/app/telas/TrocaPinAdministrador.tsx`, `src/compartilhado/ui/use-segundos-restantes.ts` |
| Fim do treino | Encerra a sessão e volta para `/?aviso=sessao-encerrada`; a escolha de perfil mostra "Sessão encerrada". | `src/funcionalidades/alunos/fim-sessao.mjs` |
| Menu (área logada) | "← Menu" sem PIN em todas as áreas, inclusive Treinos; ícone Terra e "Encerrar sessão" levam ao menu de 3 cartões; Kids com "Em breve" (desde 21/12/2026 o cartão Kids abre o jogo: seção 6). | `src/funcionalidades/area-logada/componentes/AreaLogada.tsx`, `modulo-ativo.mjs` |
| Aluno (Perfil e Treino de hoje) | Sem prescrição: "Aguardando a prescrição do seu treinador". Prescrição encerrada: "Prescrição concluída" no Perfil (no lugar de "Iniciar treino") e "Fale com seu treinador para uma nova prescrição" nas duas abas. Apelido no cartão. | `src/funcionalidades/treinos/situacao-prescricao.mjs`, `AbaPerfilAluno.tsx`, `AbaTreinoAluno.tsx`, `PainelPersonagemAluno.tsx` |
| Fechar o treino no meio | Os blocos marcados voltam ao reabrir o mesmo treino do mesmo aluno, só neste navegador (não vão para a nuvem nem para o backup). Concluir, trocar de treino ou de aluno, ou mudar a prescrição descarta. Só concluir cria registro. | `src/funcionalidades/treinos/blocos-marcados.mjs`, `src/app/hooks/use-app-controller.tsx` |
| Alterações guardadas | Painel em Segurança dos dados: versão guardada ao lado da versão que vale agora; "Usar esta versão" e "Descartar" pedem duas confirmações, a segunda com o nome digitado. A faixa do alto só aparece na escolha de perfil e para o administrador; em Segurança dos dados ela diz quantas esperam decisão. | `src/funcionalidades/nuvem/componentes/AlteracoesGuardadasPainel.tsx`, `AvisoAlteracoesGuardadas.tsx`, `src/funcionalidades/nuvem/aviso-guardadas.ts` |
| Encerrar treino | Cargas digitadas em blocos não concluídos: pergunta Salvar / Descartar. Abandonar limpa o endereço do treino. | `ConclusaoTreinoConfirmationModal.tsx`, `src/funcionalidades/treinos/conclusao-parcial-treino.mjs` |
| Aviso de conquista | O "×" (e Esc / clique fora) adia o aviso até o próximo treino concluído. | `src/funcionalidades/gamificacao/notificacoes-conquista.mjs` |
| Painel do treinador › Acompanhamento | O treinador vê os próprios alunos; o administrador vê todos. A consulta somente leitura continua só do administrador; aviso "Permita janelas pop-up para abrir a consulta" se o navegador bloquear. | `src/funcionalidades/acompanhamento/escopo-acompanhamento.mjs`, `AbaAcompanhamentoTreinador.tsx` |
| Painel › Alunos | "Arquivar" (único estado fora da lista; "Restaurar") e "Excluir de vez" só dentro dos arquivados (o aluno vira "Aluno removido NNN"). Cadastro sem data de nascimento, com apelido, Avatar 1/2 e aviso "Já existe um aluno com este nome." | `src/funcionalidades/alunos/arquivo-aluno.mjs`, `AbaAlunosTreinador.tsx`, `RemocaoAlunoModal.tsx`, `NewAlunoModal.tsx` |
| Painel › Treinadores | Treinador arquivado guarda a lista de alunos; ao restaurar, voltam os que estão sem outro treinador. | `src/funcionalidades/treinadores/perfis-treinador.mjs`, `use-gestao-treinadores.tsx` |
| Painel › Treinos | Cada treino guarda quem o criou; o treinador só edita os seus ("· criado por outro treinador", use Duplicar); o administrador edita todos. | `src/funcionalidades/treinos/autoria-treino.mjs`, `AbaTreinosTreinador.tsx` |
| Painel › Exercícios | "Aposentar" no lugar de remover; aba "Aposentados (N)" com "Restaurar"; "Excluir de vez" só para exercício nunca usado. | `src/funcionalidades/exercicios/biblioteca-exercicios.mjs`, `AbaExerciciosTreinador.tsx`, `RemocaoExercicioModal.tsx` |
| Painel › Segurança dos Dados | "Baixar cópia de segurança" e "Última cópia: há N dias" (aviso depois de 30 dias); Verificar e Restaurar na seção "Avançado", frase "restaurar dados" e "Confirmar restauração"; com a nuvem ligada, pergunta "Substituir também os dados da nuvem?". | `DataSecurityBackup.tsx`, `src/funcionalidades/backup/ultima-copia.mjs`, `src/funcionalidades/nuvem/sincronizacao-nuvem.mjs` |
| Painel › Segurança dos Dados › Dados guardados pelo nome | Só o administrador. Lista o que ficou guardado pelo nome (`pendentesPorNome`, alunos de nome repetido), por documento e nome: "Atribuir a este aluno" (com plano já existente: "Manter o plano do aluno" ou "Trocar pelo plano guardado") ou "Descartar" com a frase "descartar dados". | `src/funcionalidades/alunos/componentes/PendentesPorNomePainel.tsx`, `src/funcionalidades/alunos/pendentes-por-nome.mjs` |
| Portão da nuvem › versão desatualizada | Quando a nuvem exige uma versão do site mais nova: "Esta versão do site está desatualizada. Feche e abra de novo." e "Tentar de novo"; a aba para de gravar. | `src/funcionalidades/nuvem/componentes/CloudGate.tsx`, `src/compartilhado/armazenamento/versao-minima.mjs` |

## 6. Planeta Terrinha (Jogo Kids, Temporada 1; administração nova em 22/12/2026)

Tudo em `src/funcionalidades/kids/`. Regras do jogo: o `REGRAS-DO-JOGO-v3.md` do pacote. Relatórios:
`docs/kids/RELATORIO.md` e `docs/kids/RELATORIO-PLANETA-TERRINHA.md`. Tela cheia por cima do site; "← Menu" (sem
PIN) volta ao menu dos 3 cartões. A arte e as músicas vêm do depósito privado `kids` do Supabase (com a sessão da
equipe); no modo local, de uma pasta fora do repositório (`TERRA_KIDS_ARQUIVOS` no `.env.local`). Ordem: PIN →
administração (não baixa o jogo) → "▶ Começar o jogo" → "Quem vai jogar agora?" → carregando → bichinho → dado → jogo.
Sem a atualização 006 do banco: faixa amarela e o que é novo (fila, exercícios, editar treinos) desligado.

| Tela | O que aparece | Arquivos |
| --- | --- | --- |
| PIN | PIN do Professor (o do administrador); também para voltar do jogo à administração | `componentes/TelaPinKids.tsx` |
| Administração › Início | Faixa do 006 (quando falta), avisos com "Montar fila", números, um cartão por criança com a fila | `componentes/admin/AdminKids.tsx`, `admin/AbaInicio.tsx`, `fila.mjs` |
| Administração › Crianças | Cadastro (nome ou apelido), fila (pôr, ↑, ↓, ✕ só nos não jogados), frase do dado, histórico | `admin/AbaCriancas.tsx`, `fila.mjs`, `repositorio-kids.mjs` |
| Administração › Treinos Kids | Lista e editor (exercícios da biblioteca, quantidade em repetições ou segundos, ordem, névoa com prévia, «Mapas deste treino» com 1 a 4 mapas e o limite de blocos por mapa), Salvar, Excluir (= arquivar; recusado se está numa fila) | `admin/AbaTreinos.tsx`, `biomas-treino.mjs` |
| Administração › Baús | Lista dos lugares dos baús (senha escondida, «Ver senhas»), «Colar da planilha» ou arquivo .csv/.txt com prévia e erros por linha, «Trocar a lista» (a antiga é aposentada, nunca apagada), «Usar lista de demonstração» | `admin/AbaBaus.tsx`, `lugares-baus.mjs`, `repositorio-kids.mjs`, `dados/lugares-demonstracao.mjs` |
| Administração › Exercícios Kids | Nome e medida; nome repetido recusado; "Aposentar" (sai das escolhas, fica nos treinos antigos) | `admin/AbaExercicios.tsx`, `itens-treino.mjs` |
| Quem vai jogar agora? | Marca uma ou mais crianças (sem treino: apagada); próximo treino; os mapas desta partida (só para ela; não aparecem em «Continuar partida»); "partida salva" com Continuar ou Começar nova | `admin/JanelaQuemJoga.tsx`, `partida-salva.mjs`, `biomas-treino.mjs` |
| Carregando | Planeta girando, barra com o progresso real e frases; falta de arquivo ou sessão caída com "Tentar de novo" e "← Menu" | `componentes/CarregandoKids.tsx`, `arquivos-kids.mjs` |
| Bichinho | Cada criança escolhe o bichinho (vem marcado o da última vez) | `componentes/TelaPersonagem.tsx` |
| Abas no topo | Uma aba por criança (bichinho, nome, tempo ativo), "Tempo total", "+ Adicionar criança" (pede o PIN) | `componentes/KidsJogo.tsx`, `abas.mjs` |
| Dado da missão | Dado animado; "Sua missão: x baús, y monstros e 1 figurinha"; "OK, vamos!" | `componentes/TelaDado.tsx`, `missao.mjs` |
| Mapa | Vila e 4 biomas, setas/WASD, névoa, setas "🏠 Vila", minimapa (mapa fechado com cadeado), «Hoje não vamos por aí!» na saída para um mapa fechado, placar, Professor Terrinha na fonte | `componentes/JogoMapa.tsx`, `motor/motor-mapa.mjs`, `nevoa.mjs`, `mapa.mjs`, `config/temporada-1.mjs` |
| Área de zoom | Baú (charada, teclado, "Quase! Procure de novo", exercício), monstro (exercício, pedra-papel-tesoura, tarefinha), figurinha | `componentes/AreaZoom.tsx`, `componentes/PedraPapelTesoura.tsx`, `motor/cena-zoom.mjs`, `encontros.mjs`, `sessao.mjs` |
| Conclusão | 100% do treino, baús, monstros x de y, figurinha, tempo total; grava a sessão uma vez; "Fechar esta aba" | `componentes/TelaConclusao.tsx`, `registro-sessao.mjs`, `repositorio-kids.mjs` |

Onde trocar: lugares das paradas, exercícios, bichinhos e arquivos obrigatórios em `config/temporada-1.mjs`;
artes que faltam em `docs/kids/ARTES.md`; os lugares de verdade dos baús (charada e senha) NÃO ficam no código: a equipe cola a lista na aba Baús (tabela `kids_lugares_reais`, migração 009). Testes: `tests/kids-*.test.mjs`, `tests/navegador-kids.test.mjs` e
`tests/navegador-kids-admin.test.mjs` (administração com o Supabase falso, com e sem o 006).
