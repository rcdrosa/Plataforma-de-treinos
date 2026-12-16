# Nomenclatura do TERRA (nomes técnicos)

Lista oficial dos nomes técnicos do motor depois da renomeação de 14/12/2026. A fonte da verdade é
`src/compartilhado/armazenamento/mapa-legado.mjs`; um teste (`tests/nomenclatura.test.mjs`) confere que esta página e o mapa são iguais.

Regras dos nomes novos: português do Brasil, sem acento, minúsculas, palavras separadas por hífen, prefixo `terra-`.
A interface (todo texto que aparece na tela) não mudou.

**Nada foi apagado.** Cada navegador, ao abrir o app novo, COPIA as chaves antigas para as novas e grava a marca
`terra-migracao-v1` por último. As chaves antigas ficam no navegador. Backups antigos (`.rpgterra`) continuam
sendo lidos para sempre. Na nuvem, o SQL `supabase/migrations/002_terminologia.sql` copia os documentos para os
nomes novos (mantendo a versão), e as linhas antigas também ficam.

## Chaves do navegador (localStorage)

| Nome antigo | Nome novo | Tipo |
|---|---|---|
| `rpg-terra-master-profile-v1` | `terra-perfil-administrador-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-practitioners` | `terra-alunos` | dado do usuário (backup e nuvem) |
| `rpg-terra-teachers-v1` | `terra-treinadores-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-exercise-catalog` | `terra-exercicios-catalogo` | dado do usuário (backup e nuvem) |
| `rpg-terra-exercise-quarantine-v1` | `terra-exercicios-quarentena-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-exercise-filter-options-v1` | `terra-exercicios-filtros-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-exercise-notes` | `terra-exercicios-notas` | dado do usuário (backup e nuvem) |
| `rpg-terra-workout-library` | `terra-biblioteca-treinos` | dado do usuário (backup e nuvem) |
| `rpg-terra-workout-quarantine-v1` | `terra-treinos-quarentena-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-workout-archive-snapshots-v1` | `terra-treinos-arquivados-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-cycle-plans` | `terra-planos-ciclo` | dado do usuário (backup e nuvem) |
| `rpg-terra-training-log` | `terra-registro-frequencia` | dado do usuário (backup e nuvem) |
| `rpg-terra-workout-history` | `terra-historico-treinos` | dado do usuário (backup e nuvem) |
| `rpg-terra-exercise-loads` | `terra-exercicios-cargas` | dado do usuário (backup e nuvem) |
| `rpg-terra-exercise-substitutions` | `terra-exercicios-substituicoes` | dado do usuário (backup e nuvem) |
| `rpg-terra-achievement-catalog-v1` | `terra-conquistas-catalogo-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-achievement-activations-v1` | `terra-conquistas-ativacoes-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-test-achievement-activations-v1` | `terra-conquistas-ativacoes-teste-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-achievement-inventory-v1` | `terra-conquistas-inventario-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-achievement-notifications-v1` | `terra-conquistas-notificacoes-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-xp-reward-state-v1` | `terra-xp-recompensas-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-demo-practitioners-v44` | `terra-demo-alunos-v44` | dado do usuário (backup e nuvem) |
| `rpg-terra-default-pin-v1` | `terra-pin-padrao-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-demo-sequences-v22` | `terra-demo-sequencias-v22` | dado do usuário (backup e nuvem) |
| `rpg-terra-demo-cycles-v44` | `terra-demo-ciclos-v44` | dado do usuário (backup e nuvem) |
| `rpg-terra-demo-activities-v44` | `terra-demo-atividades-v44` | dado do usuário (backup e nuvem) |
| `rpg-terra-demo-achievements-v44` | `terra-demo-conquistas-v44` | dado do usuário (backup e nuvem) |
| `rpg-terra-privacy-cleanup-v1` | `terra-limpeza-privacidade-v1` | dado do usuário (backup e nuvem) |
| `rpg-terra-pending-workout-library-mutation-v1` | `terra-pendente-biblioteca-treinos-v1` | operação pendente |
| `rpg-terra-pending-workout-completion-v1` | `terra-pendente-conclusao-treino-v1` | operação pendente |
| `rpg-terra-pending-exercise-catalog-transfer-v1` | `terra-pendente-transferencia-exercicios-v1` | operação pendente |
| `rpg-terra-pending-data-restoration-v1` | `terra-pendente-restauracao-dados-v1` | operação pendente; não copiada |
| `rpg-terra-training-sync-pulse` | `terra-sinal-sincronizacao-treino` | técnica, só deste navegador; não copiada |
| `rpg-terra-access-session-v1` | `terra-sessao-acesso-v1` | técnica, só deste navegador; não copiada |
| `rpg-terra-sync-queue-v1` | `terra-nuvem-fila-v1` | técnica, só deste navegador |
| `rpg-terra-sync-base-v1` | `terra-nuvem-base-v1` | técnica, só deste navegador |
| `rpg-terra-local-before-cloud-v1` | `terra-local-antes-da-nuvem-v1` | técnica, só deste navegador |

## Nomes técnicos (eventos, canais entre abas, chaves de sessão)

| Nome antigo | Nome novo | Tipo |
|---|---|---|
| `rpg-terra:restoration-lock` | `terra:restauracao-bloqueio` | técnico |
| `rpg-terra:achievement-notifications-changed` | `terra:conquistas-notificacoes-alteradas` | técnico |
| `rpg-terra:special-achievement-grants-changed` | `terra:conquistas-especiais-concessoes-alteradas` | técnico |
| `rpg-terra:master-consultation-ready` | `terra:consulta-administrador-pronta` | técnico |
| `rpg-terra:master-consultation-grant` | `terra:consulta-administrador-permissao` | técnico |
| `rpg-terra:assisted-master-attempts-v1` | `terra:tentativas-acesso-assistido-v1` | técnico |
| `rpg-terra-training-sync` | `terra-sincronizacao-treino` | técnico |
| `rpg-terra-data-restoration-v1` | `terra-restauracao-dados-v1` | técnico |

## Formato do backup

| Nome antigo | Nome novo | Tipo |
|---|---|---|
| `rpg-terra-backup` | `terra-backup` | formato (o antigo continua sendo lido) |
| `rpg-terra-encrypted-backup` | `terra-backup-criptografado` | formato (o antigo continua sendo lido) |
| `rpg-terra-canonical-json-v1` | `terra-json-canonico-v1` | formato (o antigo continua sendo lido) |
| `application/vnd.rpg-terra.backup+json` | `application/vnd.terra.backup+json` | formato (o antigo continua sendo lido) |
| `.rpgterra` | `.terra` | formato (o antigo continua sendo lido) |

## Marca da migração

| Nome | Para que serve |
|---|---|
| `terra-migracao-v1` | Gravada por último quando a cópia deste navegador termina. Sem ela, o app refaz a cópia. Técnica, só deste navegador. |

## Nomes no código (tipos e componentes)

Renomeados pela API do compilador (Etapa 3 da renomeação). A lista completa, com variáveis e funções (1.611 nomes), está em `docs/renomeacao/mapa-identificadores.md`. Palavras genéricas de programação ficam em inglês (`id`, `name`, `props`, `ctx`, `use…`, `set…`, `open…`, `Draft`, `Modal`, `Tab` no nome do arquivo…).

| Antigo | Novo |
|---|---|
| `AccessDeniedScreen` | `AccessDeniedTela` |
| `AccessLoadingScreen` | `AccessLoadingTela` |
| `AchievementCatalog` | `CatalogoConquistas` |
| `AchievementDefinition` | `ConquistaDefinition` |
| `AchievementDefinitionStatus` | `ConquistaDefinitionStatus` |
| `AchievementDefinitionType` | `ConquistaDefinitionType` |
| `AchievementEmblem` | `EmblemaConquista` |
| `AchievementEmblemCollection` | `EmblemaConquistaCollection` |
| `AchievementEmblemModel` | `EmblemaConquistaModel` |
| `AchievementFamilyChoice` | `FamiliaConquistaChoice` |
| `AchievementGalleryModel` | `GaleriaConquistasModel` |
| `AchievementImage` | `ConquistaImage` |
| `AchievementMilestone` | `MarcoConquista` |
| `AchievementNotificationDialog` | `NotificacaoConquistaDialog` |
| `AchievementNotificationView` | `NotificacaoConquistaView` |
| `AchievementShowcaseItem` | `ConquistaShowcaseItem` |
| `AchievementShowcaseModel` | `ConquistaShowcaseModel` |
| `ActiveGalleryFields` | `ActiveGaleriaFields` |
| `AdminExercise` | `AdminExercicio` |
| `AdminExerciseEditModal` | `AdminExercicioEditModal` |
| `AdminStudent` | `AdminAluno` |
| `AutomaticAchievementLibrary` | `AutomaticBibliotecaConquistas` |
| `AvatarLibrary` | `AvatarBiblioteca` |
| `Catalog` | `Catalogo` |
| `CloudHistoryRow` | `CloudHistoricoRow` |
| `CloudPanel` | `CloudPainel` |
| `CloudSpecialAdapter` | `CloudEspecialAdapter` |
| `CompleteScreen` | `TelaTreinoConcluido` |
| `CompletionXp` | `ConclusaoXp` |
| `ControlledProfile` | `ControlledPerfil` |
| `CounselorProfile` | `PerfilTreinador` |
| `CycleCompletion` | `ConclusaoCiclo` |
| `CyclePlan` | `PlanoCiclo` |
| `CyclePlans` | `PlanosCiclo` |
| `DemoPractitionerControl` | `DemoAlunoControl` |
| `EarnedEmblems` | `EarnedEmblemas` |
| `EmblemDetail` | `EmblemaDetail` |
| `ExerciseAutocomplete` | `ExercicioAutocomplete` |
| `ExerciseEditModal` | `ExercicioEditModal` |
| `ExerciseEditState` | `ExercicioEditState` |
| `ExerciseFilterOption` | `ExercicioFilterOption` |
| `ExerciseFilterOptions` | `ExercicioFilterOptions` |
| `ExerciseFilterType` | `ExercicioFilterType` |
| `ExerciseLaterality` | `LateralidadeExercicio` |
| `ExerciseListHeading` | `ExercicioListHeading` |
| `ExerciseLoadHistory` | `HistoricoCargasExercicios` |
| `ExerciseMeasureType` | `ExercicioMeasureType` |
| `ExerciseMovementPattern` | `MovimentoExercicioPattern` |
| `ExercisePermanentDeleteModal` | `ExercicioPermanentDeleteModal` |
| `ExercisePrescriptionEditor` | `PrescricaoExercicioEditor` |
| `ExercisePrescriptionFields` | `PrescricaoExercicioFields` |
| `ExerciseRemovalModal` | `RemocaoExercicioModal` |
| `ExerciseSubstitution` | `SubstituicaoExercicio` |
| `ExerciseSubstitutions` | `SubstituicoesExercicio` |
| `FreeWorkoutSelection` | `FreeTreinoSelection` |
| `GalleryCard` | `GaleriaCard` |
| `GalleryCardView` | `GaleriaCardView` |
| `GalleryItem` | `GaleriaItem` |
| `GalleryMonth` | `GaleriaMonth` |
| `GallerySeason` | `TemporadaGaleria` |
| `GrantModal` | `ConcessaoModal` |
| `GrantPending` | `ConcessaoPending` |
| `HallProfile` | `PerfilSelecao` |
| `HallScreen` | `TelaSelecaoPerfil` |
| `HistoryDeleteModal` | `HistoricoDeleteModal` |
| `HistoryFilters` | `HistoricoFilters` |
| `LoadEntry` | `CargaEntry` |
| `LoadHistory` | `HistoricoCargas` |
| `MasterAchievementLibrary` | `BibliotecaConquistasAdministrador` |
| `MasterCompletionCalendar` | `CalendarioConclusaoAdministrador` |
| `MasterReadOnlyConsultation` | `AdministradorReadOnlyConsulta` |
| `MovementPattern` | `MovimentoPattern` |
| `NewPractitionerModal` | `NewAlunoModal` |
| `ParsedLoad` | `ParsedCarga` |
| `PinScreen` | `PinTela` |
| `PractitionerAchievementGallery` | `GaleriaConquistasAlunos` |
| `PractitionerAnnualFrequency` | `FrequenciaAnualAluno` |
| `PractitionerCharacterPanel` | `PainelPersonagemAluno` |
| `PractitionerDashboard` | `AlunoDashboard` |
| `PractitionerDraft` | `AlunoDraft` |
| `PractitionerEarnedEmblems` | `AlunoEarnedEmblemas` |
| `PractitionerPinModal` | `AlunoPinModal` |
| `PractitionerProfile` | `PerfilAluno` |
| `PractitionerProfileTab` | `AbaPerfilAluno` |
| `PractitionerRemovalModal` | `RemocaoAlunoModal` |
| `PractitionerRemovalState` | `RemocaoAlunoState` |
| `PractitionerScreen` | `TelaAluno` |
| `PractitionerTracking` | `AcompanhamentoAluno` |
| `PractitionerTrainingTab` | `AbaTreinoAluno` |
| `PractitionerWorkoutHistory` | `HistoricoTreinosAlunos` |
| `PrescriptionConfirmationModal` | `PrescricaoConfirmationModal` |
| `PrescriptionMode` | `PrescricaoMode` |
| `PrescriptionUnit` | `PrescricaoUnit` |
| `Profile` | `Perfil` |
| `QuarantinedExercise` | `ExercicioQuarentenado` |
| `QuarantinedWorkout` | `TreinoQuarentenado` |
| `RankedPractitioner` | `RankedAluno` |
| `RegistrationAccess` | `CadastroAccess` |
| `RegistrationResult` | `CadastroResult` |
| `Screen` | `Tela` |
| `SingleExerciseFilterType` | `SingleExercicioFilterType` |
| `SpecialAccess` | `EspecialAccess` |
| `SpecialAchievementBlobImage` | `ConquistaEspecialBlobImage` |
| `SpecialAchievementLibrary` | `BibliotecaConquistasEspecial` |
| `SpecialAchievementSection` | `ConquistaEspecialSection` |
| `SpecialGalleryItem` | `GaleriaEspecialItem` |
| `TeacherActionModal` | `TreinadorActionModal` |
| `TeacherManagementOptions` | `TreinadorManagementOptions` |
| `TeacherProfile` | `PerfilTreinador` |
| `TeamAvatarSelector` | `EquipeAvatarSelector` |
| `TrackingAlert` | `AcompanhamentoAlert` |
| `TrackingAlertReason` | `AcompanhamentoAlertReason` |
| `TrainerAchievementsTab` | `AbaConquistasTreinador` |
| `TrainerExercisesTab` | `AbaExerciciosTreinador` |
| `TrainerPanel` | `PainelTreinador` |
| `TrainerPractitionersTab` | `AbaAlunosTreinador` |
| `TrainerSecurityTab` | `TreinadorSecurityAba` |
| `TrainerTeachersTab` | `AbaTreinadoresTreinador` |
| `TrainerTrackingTab` | `AbaAcompanhamentoTreinador` |
| `TrainerWorkoutsTab` | `AbaTreinosTreinador` |
| `TrainingCalendar` | `CalendarioTreinos` |
| `TrainingLog` | `RegistroFrequencia` |
| `TrainingSyncMessage` | `TreinoSyncMessage` |
| `WeeklyFrequencyChart` | `FrequenciaSemanalChart` |
| `WorkoutBlock` | `BlocoTreino` |
| `WorkoutCompletionConfirmationModal` | `ConclusaoTreinoConfirmationModal` |
| `WorkoutCreatorExitModal` | `CriadorTreinoExitModal` |
| `WorkoutCreatorScreen` | `TelaCriadorTreino` |
| `WorkoutEditLoadingScreen` | `TreinoEditLoadingTela` |
| `WorkoutExercise` | `ExercicioTreino` |
| `WorkoutHistory` | `HistoricoTreinos` |
| `WorkoutHistoryBlock` | `BlocoHistoricoTreino` |
| `WorkoutHistoryEntry` | `RegistroTreino` |
| `WorkoutHistoryExercise` | `ExercicioHistoricoTreino` |
| `WorkoutLetter` | `LetraTreino` |
| `WorkoutLoadHistoryStrip` | `HistoricoCargasTreinosStrip` |
| `WorkoutPermanentDeleteModal` | `TreinoPermanentDeleteModal` |
| `WorkoutPreviewModal` | `TreinoPreviewModal` |
| `WorkoutRemovalModal` | `RemocaoTreinoModal` |
| `WorkoutTemplate` | `ModeloTreino` |
| `WorkoutTier` | `NivelTreino` |
| `XpRewardResult` | `XpRecompensaResult` |

## O que NÃO mudou de nome (de propósito)

| Nome | Por quê |
|---|---|
| `rpg-terra-special-achievements-v1` (IndexedDB) | Banco das conquistas especiais com imagens. Renomear exigiria copiar imagens entre bancos; fica como está. |
| `rpg-terra-data-recovery-v1` (IndexedDB) | Banco de recuperação de restaurações; precisa ser achado por restaurações antigas. |
| `rpg-terra-menstrual-settings`, `rpg-terra-demo-menstrual-v44`, `rpg-terra-achievements` | Chaves antigas proibidas, removidas pela limpeza de privacidade; o nome antigo é o que a limpeza procura. |
| IDs de registros (praticantes, exercícios, treinos, conquistas, avatares) | Regra do projeto: IDs reais não se renomeiam. |
| Campos e valores dentro dos documentos (JSON) | Nesta entrega o conteúdo é copiado byte a byte. |
| Tabelas, colunas e views do Supabase (`app_documents`, `workout_history_entries`, `v_*`) | O site no ar usa esses nomes até o merge; mudar quebraria a transição. |
| `RPG TERRA` (nome do produto na tela e no backup; a frase de restauração era "RESTAURAR RPG TERRA" e passou a "restaurar dados" no C17) | É texto visível; a interface não muda. |
| Campos dos dados salvos (`tier`, `studentName`, `workoutId`, `catalogExerciseId`, `role`…) e valores fixos (`"guild-master"`, `"counselor"`, `"escudeiro"`…) | São o formato gravado no navegador, no backup e na nuvem (as views do SQL 002 leem `tier`). Renomear exige uma segunda migração em todas as camadas; ficou fora desta entrega (ver RELATORIO). |
| 23 nomes de código genéricos (`workout`, `student`, `profile`, `tier`, `load`, `history`, `teacher`…) | O nome novo já existia no mesmo arquivo (colisão); renomear à mão um a um ficou fora desta entrega (ver RELATORIO). |
