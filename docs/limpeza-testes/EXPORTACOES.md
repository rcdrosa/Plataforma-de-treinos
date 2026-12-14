# Exportações sem uso fora do próprio arquivo (Parte 4.3)

Varredura de 2026-12-14 com um script descartável (fora do repositório): para cada `export` de `src/`, procura o nome em `src/`, `tests/` e `scripts/` fora do arquivo que o declara. Cada candidato foi conferido à mão com `git grep -w`.

**Resultado: 111 candidatos, nenhum removido.**

## Sem nenhum uso (6)

Todos são contrato ou estão presos a um teste de contrato.

| Arquivo | Nome | Por que ficou |
|---|---|---|
| `src/app/layout.tsx` | `RootLayout` | entrada do framework (export default do layout; o vinext carrega pelo nome do arquivo) |
| `src/compartilhado/armazenamento/mapa-legado.mjs` | `PREFIXO_ANTIGO` | mapa legado (contrato: nome antigo das chaves; declarado no .d.mts) |
| `src/compartilhado/armazenamento/mapa-legado.mjs` | `PREFIXO_NOVO` | mapa legado (contrato; declarado no .d.mts) |
| `src/compartilhado/tipos/index.ts` | `CatalogoConquistas` | listado em docs/NOMENCLATURA.md; o teste `nomenclatura` (categoria C) exige que o nome exista no código |
| `src/funcionalidades/gamificacao/catalogo-avatares-equipe.mjs` | `LEGACY_ADMINISTRADOR_AVATAR` | caminho antigo de avatar (formato legado de dado salvo); fica como registro do valor antigo |
| `src/funcionalidades/gamificacao/componentes/EmblemaConquista.tsx` | `EmblemaConquistaCollection` | listado em docs/NOMENCLATURA.md; o teste `nomenclatura` exige que o nome exista. É um componente que nenhuma tela usa: apagar exige decisão sobre a página de nomes |

## Usados dentro do próprio arquivo (105)

O código é necessário; só a palavra `export` sobra. Ficaram como estão:

- tirar o `export` não muda o comportamento e não apaga nenhuma linha útil;
- nos `.mjs`, exige mexer também na declaração irmã `.d.mts`, que é o contrato de tipos;
- várias são chaves de armazenamento e versões de formato (`*_KEY`, `*_SCHEMA_VERSION`, `*_STATES`) que convém deixar visíveis para migrações futuras.

| Arquivo | Nome | Usos no arquivo |
|---|---|---|
| `src/app/rotas.mjs` | `normalizarBase` | 4 |
| `src/compartilhado/armazenamento/armazenamento.ts` | `storedStateListeners` | 4 |
| `src/compartilhado/armazenamento/armazenamento.ts` | `subscribeStoredState` | 1 |
| `src/compartilhado/armazenamento/dados-iniciais.ts` | `createDefaultPerfisAluno` | 1 |
| `src/compartilhado/armazenamento/dados-iniciais.ts` | `defaultExercicioCatalogoIds` | 1 |
| `src/compartilhado/armazenamento/dados-iniciais.ts` | `defaultMovimentoPatterns` | 1 |
| `src/compartilhado/armazenamento/dados-iniciais.ts` | `rawDefaultBibliotecaTreinos` | 1 |
| `src/compartilhado/tipos/index.ts` | `CargaEntry` | 1 |
| `src/compartilhado/tipos/index.ts` | `ConquistaDefinition` | 1 |
| `src/compartilhado/tipos/index.ts` | `ConquistaDefinitionStatus` | 1 |
| `src/compartilhado/tipos/index.ts` | `ConquistaDefinitionType` | 1 |
| `src/compartilhado/tipos/index.ts` | `ExercicioHistoricoTreino` | 1 |
| `src/compartilhado/tipos/index.ts` | `FreeTreinoSelection` | 1 |
| `src/compartilhado/tipos/index.ts` | `LateralidadeExercicio` | 2 |
| `src/compartilhado/tipos/index.ts` | `MarcoConquista` | 1 |
| `src/compartilhado/tipos/index.ts` | `PrescricaoExercicioFields` | 3 |
| `src/compartilhado/tipos/index.ts` | `PrescricaoMode` | 2 |
| `src/compartilhado/tipos/index.ts` | `PrescricaoUnit` | 2 |
| `src/compartilhado/ui/interacoes-modal.mjs` | `isDirectBackdropInteraction` | 1 |
| `src/funcionalidades/acompanhamento/alertas-acompanhamento.mjs` | `ACOMPANHAMENTO_ALERT_REASONS` | 5 |
| `src/funcionalidades/acompanhamento/calendario-treinos.mjs` | `monthKey` | 1 |
| `src/funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx` | `ANUAL_IMAGE_SIZE` | 2 |
| `src/funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx` | `FrequenciaSemanalChart` | 1 |
| `src/funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx` | `createFrequenciaAnualPng` | 1 |
| `src/funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx` | `drawFrequenciaAnualImage` | 1 |
| `src/funcionalidades/acompanhamento/frequencia-mensal.mjs` | `completedTreinoDates` | 1 |
| `src/funcionalidades/acompanhamento/frequencia-mensal.mjs` | `localMonthPrefix` | 1 |
| `src/funcionalidades/alunos/cadastro-aluno.mjs` | `ALUNO_INITIAL_CLASS` | 2 |
| `src/funcionalidades/alunos/cadastro-aluno.mjs` | `ALUNO_INITIAL_PIN` | 2 |
| `src/funcionalidades/alunos/cadastro-aluno.mjs` | `ALUNO_NOME_MAX_LENGTH` | 2 |
| `src/funcionalidades/alunos/cadastro-aluno.mjs` | `normalizeAlunoSearch` | 4 |
| `src/funcionalidades/backup/backup-legado.mjs` | `BACKUP_LEGADO_CONVERTER` | 3 |
| `src/funcionalidades/backup/backup-legado.mjs` | `BackupLegadoError` | 3 |
| `src/funcionalidades/backup/backup-legado.mjs` | `backupLegadoRegistry` | 1 |
| `src/funcionalidades/backup/backup-legado.mjs` | `converterPacoteLegado` | 2 |
| `src/funcionalidades/backup/compatibilidade-backup.mjs` | `BackupCompatibilityError` | 2 |
| `src/funcionalidades/backup/compatibilidade-backup.mjs` | `LEGACY_BACKUP_V1_HEADER` | 1 |
| `src/funcionalidades/backup/contrato-backup.mjs` | `BACKUP_V1_IDENTITY` | 1 |
| `src/funcionalidades/backup/restauracao-backup.mjs` | `LEGACY_RESTORATION_JOURNAL_KEY` | 1 |
| `src/funcionalidades/backup/restauracao-backup.mjs` | `createRestorationAbaCoordinator` | 1 |
| `src/funcionalidades/backup/verificacao-backup.mjs` | `BackupVerificationError` | 2 |
| `src/funcionalidades/backup/verificacao-backup.mjs` | `validateStoredDocumentStructure` | 2 |
| `src/funcionalidades/exercicios/biblioteca-exercicios.mjs` | `CATALOGO_EXERCICIOS_TRANSFER_KEY` | 3 |
| `src/funcionalidades/exercicios/biblioteca-exercicios.mjs` | `EXERCICIO_FILTER_TYPES` | 2 |
| `src/funcionalidades/exercicios/biblioteca-exercicios.mjs` | `findExercicioNomeConflict` | 3 |
| `src/funcionalidades/exercicios/biblioteca-exercicios.mjs` | `optionUsageCount` | 1 |
| `src/funcionalidades/exercicios/biblioteca-exercicios.mjs` | `readCatalogoExercicios` | 1 |
| `src/funcionalidades/exercicios/biblioteca-exercicios.mjs` | `readQuarentenaExercicios` | 1 |
| `src/funcionalidades/exercicios/biblioteca-exercicios.mjs` | `recoverCatalogoExerciciosTransfer` | 1 |
| `src/funcionalidades/exercicios/memoria-exercicio.mjs` | `normalizeIdentity` | 8 |
| `src/funcionalidades/gamificacao/avaliador-conquistas-continuas.mjs` | `normalizeEligibleRegistrosTreino` | 1 |
| `src/funcionalidades/gamificacao/avaliador-conquistas-temporada.mjs` | `EDICAO_TEMPORADA_STATES` | 20 |
| `src/funcionalidades/gamificacao/avaliador-conquistas-temporada.mjs` | `SAZONAL_EVALUATION_STATES` | 7 |
| `src/funcionalidades/gamificacao/avaliador-semanas-consecutivas.mjs` | `CONSECUTIVE_WEEKS_EVALUATION_STATES` | 8 |
| `src/funcionalidades/gamificacao/biblioteca-conquistas.mjs` | `BIBLIOTECA_CONQUISTAS_DESCRIPTION_LIMIT` | 1 |
| `src/funcionalidades/gamificacao/biblioteca-conquistas.mjs` | `BIBLIOTECA_CONQUISTAS_NOME_LIMIT` | 1 |
| `src/funcionalidades/gamificacao/biblioteca-conquistas.mjs` | `BIBLIOTECA_CONQUISTAS_ROLE` | 1 |
| `src/funcionalidades/gamificacao/biblioteca-conquistas.mjs` | `bibliotecaConquistasStatus` | 1 |
| `src/funcionalidades/gamificacao/biblioteca-conquistas.mjs` | `bibliotecaConquistasType` | 1 |
| `src/funcionalidades/gamificacao/biblioteca-conquistas.mjs` | `familiaBibliotecaConquista` | 1 |
| `src/funcionalidades/gamificacao/biblioteca-conquistas.mjs` | `summarizeCatalogoConquistas` | 1 |
| `src/funcionalidades/gamificacao/catalogo-avatares-equipe.mjs` | `equipeAvatar` | 2 |
| `src/funcionalidades/gamificacao/catalogo-conquistas.mjs` | `CONQUISTA_METRICS` | 1 |
| `src/funcionalidades/gamificacao/catalogo-conquistas.mjs` | `CONQUISTA_RULES` | 1 |
| `src/funcionalidades/gamificacao/catalogo-conquistas.mjs` | `CONQUISTA_STATUSES` | 1 |
| `src/funcionalidades/gamificacao/catalogo-conquistas.mjs` | `CONQUISTA_UNITS` | 2 |
| `src/funcionalidades/gamificacao/componentes/AlunoEarnedEmblemas.tsx` | `ConquistaShowcaseItem` | 1 |
| `src/funcionalidades/gamificacao/concessoes-conquistas-especiais.mjs` | `CONCESSAO_CONQUISTA_ESPECIAL_SCHEMA_VERSION` | 2 |
| `src/funcionalidades/gamificacao/concessoes-conquistas-especiais.mjs` | `isEligiblePerfilConcessaoConquistaEspecial` | 4 |
| `src/funcionalidades/gamificacao/conquistas-especiais.mjs` | `CONQUISTA_ESPECIAL_DESCRIPTION_LIMIT` | 2 |
| `src/funcionalidades/gamificacao/conquistas-especiais.mjs` | `CONQUISTA_ESPECIAL_NOME_LIMIT` | 2 |
| `src/funcionalidades/gamificacao/conquistas-especiais.mjs` | `EDICAO_CONQUISTA_ESPECIAL_LIMIT` | 2 |
| `src/funcionalidades/gamificacao/conquistas-especiais.mjs` | `normalizeConquistaEspecialIdentity` | 4 |
| `src/funcionalidades/gamificacao/conquistas-especiais.mjs` | `prepareConquistaEspecialEdit` | 1 |
| `src/funcionalidades/gamificacao/emblemas-conquista.mjs` | `EMBLEMA_CONQUISTA_BASE_PATH` | 1 |
| `src/funcionalidades/gamificacao/galeria-conquistas.mjs` | `HIDDEN_GALERIA_CONQUISTAS` | 1 |
| `src/funcionalidades/gamificacao/inventario-conquistas.mjs` | `INVENTARIO_CONQUISTAS_ITEM_STATE` | 2 |
| `src/funcionalidades/gamificacao/motor-conquistas.mjs` | `CONQUISTA_ENGINE_STATES` | 4 |
| `src/funcionalidades/gamificacao/persistencia-conquistas-reais.mjs` | `REAL_ATIVACOES_CONQUISTA_SCHEMA_VERSION` | 6 |
| `src/funcionalidades/gamificacao/persistencia-conquistas-reais.mjs` | `readRealAtivacoesConquista` | 3 |
| `src/funcionalidades/gamificacao/persistencia-conquistas-teste.mjs` | `TEST_ATIVACOES_CONQUISTA_SCHEMA_VERSION` | 6 |
| `src/funcionalidades/gamificacao/persistencia-conquistas-teste.mjs` | `TEST_INVENTARIOS_CONQUISTAS_SCHEMA_VERSION` | 6 |
| `src/funcionalidades/gamificacao/progressao-xp.mjs` | `XP_MIN_NIVEL` | 10 |
| `src/funcionalidades/gamificacao/vitrine-conquistas.mjs` | `CONQUISTA_SHOWCASE_CATEGORIAS` | 9 |
| `src/funcionalidades/gamificacao/vitrine-conquistas.mjs` | `HIDDEN_CONQUISTA_SHOWCASE` | 1 |
| `src/funcionalidades/nuvem/autenticacao-nuvem.mjs` | `isNetworkError` | 3 |
| `src/funcionalidades/nuvem/cliente-sincronizacao.ts` | `CLOUD_REFRESH_MS` | 1 |
| `src/funcionalidades/nuvem/cliente-supabase.ts` | `CloudConfig` | 1 |
| `src/funcionalidades/nuvem/importacao-nuvem.mjs` | `especialImagePath` | 1 |
| `src/funcionalidades/nuvem/remoto-nuvem.mjs` | `ESPECIAL_BUCKET` | 3 |
| `src/funcionalidades/nuvem/sincronizacao-nuvem.mjs` | `CONCESSOES_ESPECIAIS_KEY` | 4 |
| `src/funcionalidades/nuvem/sincronizacao-nuvem.mjs` | `ESPECIAL_DEFINITIONS_KEY` | 4 |
| `src/funcionalidades/nuvem/sincronizacao-nuvem.mjs` | `isSyncedKey` | 2 |
| `src/funcionalidades/nuvem/sincronizacao-nuvem.mjs` | `rawFromCloudValue` | 2 |
| `src/funcionalidades/nuvem/sincronizacao-nuvem.mjs` | `stableStringify` | 3 |
| `src/funcionalidades/treinadores/perfis-treinador.mjs` | `ACCESS_SESSION_KEY` | 3 |
| `src/funcionalidades/treinadores/perfis-treinador.mjs` | `alunoIdsForTreinador` | 2 |
| `src/funcionalidades/treinos/operacoes-treino.mjs` | `PENDING_BIBLIOTECA_MUTATION_KEY` | 4 |
| `src/funcionalidades/treinos/operacoes-treino.mjs` | `PENDING_CONCLUSAO_KEY` | 5 |
| `src/funcionalidades/treinos/operacoes-treino.mjs` | `PLANOS_CICLO_KEY` | 3 |
| `src/funcionalidades/treinos/operacoes-treino.mjs` | `REGISTRO_FREQUENCIA_KEY` | 3 |
| `src/funcionalidades/treinos/operacoes-treino.mjs` | `conclusaoExecutionId` | 1 |
| `src/funcionalidades/treinos/prescricao-exercicio.mjs` | `PRESCRICAO_UNITS` | 1 |
| `src/funcionalidades/treinos/rota-criador-treino.mjs` | `criadorTreinoRoute` | 2 |
| `src/funcionalidades/treinos/visao-historico-treinos.mjs` | `historicoEntryDate` | 1 |
