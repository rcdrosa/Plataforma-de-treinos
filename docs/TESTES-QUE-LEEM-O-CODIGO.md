# Testes que leem o texto do app

Vários testes não executam o app: eles leem o código-fonte e conferem trechos por expressão regular.
Para que continuem valendo depois de a página ser dividida em vários arquivos, todos usam
`readAppSource()` (em `tests/helpers/app-source.mjs`), que devolve `src/app/page.tsx` mais o texto do controlador,
das telas, das janelas e dos utilitários, concatenados numa ordem fixa (a lista `DENTRO` do helper).

Desde a Etapa 5 da renomeação (arquivos em `src/`), a lista é **explícita** e mantém a mesma ordem de antes
(o que antes estava em `lib/`, `components/shared/`, `components/workout/`, `app/hooks/`, `components/screens/`,
`components/trainer/`, `components/cloud/`, `components/modals/` e, por último, a página). Todo `.ts`/`.tsx` de `src/` precisa
estar em `DENTRO` ou em `FORA`; um arquivo novo sem classificação faz `readAppSource()` falhar dizendo qual é.

Quando um trecho muda de arquivo, o texto concatenado continua achando o trecho. O que pode quebrar é a
**ordem** (um trecho que antes vinha antes de outro) e a **contagem** (quantas vezes algo aparece).

## Regra de correção

Se um teste de ordem/contagem reclamar depois de uma extração, a correção certa é **apontar a asserção
para o arquivo novo onde o trecho passou a morar** (lendo aquele arquivo), nunca afrouxar a asserção.

## Testes que afirmam ORDEM (indexOf / split) ou CONTAGEM

| Teste | O que afirma |
|---|---|
| achievement-family-exercises | `split` em `function ExerciseListHeading(` e `AchievementFamilyChoice(`; contagem de `exercise-optional-fields`; AST do arquivo |
| achievement-notifications | ordem de `processTestAchievementCompletion`, `reconcileAchievementNotifications` e `initializeAchievementNotificationBaseline` |
| backup-restoration | `recoverPendingRestoration` antes de `<RPGTerraApplication/>` |
| exercise-notes | ordem de `TREINO DO DIA`, `{pendingHistoryEntry`, `function TrainerPanel`, `function completeWorkout`, `function loadHistoryForExercise`, `normalizeAdminExercises`, `subscribeLocation` |
| free-workout-selection | ordem de `processTestAchievementCompletion` e `processRealAchievementCompletion` |
| hall-stage-1-2 | ordem de `<div className="student-grid">` e `{!sortedActiveStudents.length` |
| horizontal-load-history | contagem de `previousExecutionLoads(` |
| library-manual-corrections | ordem de `workout-preview-blocks`, `editingAdminExercise &&`, `duplicateWorkout`, `closeWorkoutBuilder` |
| master-calendar-consultation | ordem de `openMasterCalendarConsultation` e `chooseStudent` |
| master-panel-visual | ordem e contagem das 8 abas (`allowedTrainerTab`, `className={adminTab ===`, `<b>{`) |
| practitioner-management-clarity | AST de `page.tsx` (`createSourceFile`) |
| prescription-confirmation | ordem de `pendingPrescriptionConfirmation`, `chooseStudent`, `confirmCyclePrescription`, `selectPrescriptionStudent` |
| prescription-draft-guard | ordem de `markPrescriptionEdited`, `togglePractitioner`, `submitProfilePin`, `enterDigit` |
| real-achievement-activation | ordem de `processRealAchievementCompletion` |
| repeated-test-workout-completion | `completedWorkoutSessions.current.has(executionId)` |
| source-load-removal | trecho entre `const exercises = [` e `];` |
| test-achievement-persistence | ordem de `processTestAchievementCompletion` |
| workout-creator-route | ordem de `openWorkoutBuilder` e `duplicateWorkout` |
| workout-library-edit-preview | ordem de `saveWorkoutToStorage(window.localStorage` e `setWorkoutSaveNotice` |

## Testes que precisaram apontar para arquivo novo na Fase 2

| Teste | Mudança |
|---|---|
| exercise-notes | a asserção usava marcadores invertidos (sempre vazia); agora fatia o corpo de `normalizeAdminExercises` |
| prescription-confirmation | "Cancelar e X usam fechamento sem prescrever" passou a ler `src/funcionalidades/treinos/componentes/PrescricaoConfirmationModal.tsx` (mesmas asserções) |
| prescription-agility | o trecho `adminTab === "workouts" && (` agora é `adminTab === "workouts" && <TrainerWorkoutsTab` (a aba virou componente) |
| team-avatars, tracking-alerts | ajustes ligados à Etapa 1 (avatares padrão e `tests/*.test.mjs` no lugar de lista de arquivos) |

## Testes de navegador instáveis

`tests/workout-celebration-flow.test.mjs` e `tests/avatar-floating-preview.test.mjs` abrem o app num servidor de desenvolvimento e no Chrome headless. Antes de 13/12/2026 estouravam o tempo ou davam EBUSY na suíte completa (servidor frio; perfil do Chrome preso; Vite órfão quando o Chrome não conectava). Desde então usam `tests/helpers/browser.mjs`, que aquece o Vite, espera os processos fecharem e repete a limpeza; passaram na suíte completa e 3 vezes seguidas isolados. Também desde essa data `readAppSource()` troca CRLF por LF (cópia do Windows com `core.autocrlf`).

Lista gerada por busca (`indexOf`, `split`, `match(/.../g)`, `matchAll`, `createSourceFile`); outros
testes podem depender da ordem de forma indireta e só serão vistos ao rodar a suíte.
