# B1 — Onde o NOME do aluno é usado como chave (mapa feito antes de mexer)

Lote `regras-ricardo-lgpd`, Parte B. Levantamento de 17/12/2026 00:51, na `main` 88a4383 (ramo recém-criado).
Busca: `.name]`, `studentName`, `practitioner_name`, `student.name`, `[name]`, `practitionerName`, e cada mapa de estado
(`planosCiclo`, `registroFrequencia`, `historicoTreinos`, `historicoCargasExercicios`, `substituicoesExercicio`, notas, conquistas, nuvem, backup, demonstração).
Resultado bruto: 120 linhas em 35 arquivos de `src/`, `db/`, `scripts/` (+ 30 arquivos de teste).

Legenda da decisão: **ID** = passa a usar o id do aluno; **RÓTULO** = continua com o nome, só para mostrar; **LEGADO** = lê o formato antigo (por nome) para migrar.

## 1. Documentos do localStorage indexados por aluno (o centro do problema)

| Documento (chave do localStorage) | Formato hoje | Decisão |
|---|---|---|
| `terra-planos-ciclo` | `{ [nome]: plano }` | **ID** `{ [id]: plano }` |
| `terra-registro-frequencia` | `{ [nome]: datas[] }` | **ID** |
| `terra-historico-treinos` | `{ [nome]: registros[] }`; cada registro tem `studentName` e `studentId` (que, em registro antigo, recebia o NOME como reserva) | **ID** na chave; `studentId` = id; `studentName` fica como **RÓTULO** |
| `terra-exercicios-substituicoes` | `{ [nome]: trocas[] }` | **ID** |
| `terra-exercicios-cargas` | já `{ [id]: ... }` desde antes; `migrateLegacyCargasExercicio` ainda converte nome->id adivinhando quando há nomes repetidos | **ID** (a conversão passa a usar a migração comum, sem adivinhar) |
| `terra-exercicios-notas` | chave `id|prescrição|treino|bloco|exercício` (id já vem de `studentMemoryId`) | já é **ID**; só muda a origem de `studentMemoryId` (achava o aluno pelo nome) |
| conquistas (`terra-conquistas-*`, `terra-xp-recompensas-v1`, IndexedDB) | já por `practitionerId` = id | sem mudança (leem o histórico; ver item 3) |

## 2. Pontos no código (arquivo:linha na `main` 88a4383)

### `src/app/hooks/use-app-controller.tsx`
| Linha | O que é | Decisão |
|---|---|---|
| 69, 85-93 | aluno vindo do endereço (`?praticante=` nome) | **RÓTULO** (o endereço é da Parte C2; não mexer) |
| 146, 174 | procura o aluno do endereço pelo nome quando não há `perfil=` | **LEGADO**/C2 (não mexer: a Parte C2 remove o aluno fantasma) |
| 267 | `pendingPrescricaoConfirmation.studentName` | **ID** (`studentId`) + nome como **RÓTULO** |
| 338 | `studentMemoryId` acha o aluno por `item.name === student.name` | **ID** |
| 370 | painel do Acompanhamento: `historicoTreinos[item.name]`, `planosCiclo[item.name]` | **ID** |
| 379, 383 | frequência e histórico do aluno aberto: `[student.name]` | **ID** |
| 448, 451 | plano do aluno aberto e assinatura de reserva com o nome | **ID** |
| 489 | substituições do aluno aberto `[student.name]` | **ID** |
| 497-511 | `prescricaoBase(name)`, rascunhos e "editados" da prescrição por nome; `availableStudents` = nomes | **ID** (`prescricaoCiclo.student` passa a guardar o id) |
| 515-531, 533 | escolha do aluno na prescrição por nome | **ID** |
| 534-535 | `completedCiclosForAlunos` (compara nomes) | **ID** |
| 538-541 | resumo da remoção: `registroFrequencia[name]` etc. | **ID** |
| 690-758 | semeadura de demonstração (`Ana`, `Carlos`, `Luiza`, `Marcos`, `Beatriz`, `Davi`) e `demoSequenciaLengths[name]` | **ID** (semeia já por id; leitura antiga por nome passa pela migração) |
| 759-764 | cargas: `migrateLegacyCargasExercicio` (nome->id adivinhando) | **ID** via migração comum |
| 796-818 | leitura das substituições (sem conversão) | **ID** + migração |
| 828-846 | leitura/semeadura da frequência por nome | **ID** + migração |
| 860-907 | leitura/semeadura do histórico por nome; mescla com a API antiga | **ID** + migração |
| 1014 | `historicoTreinos[student.name]` (cargas do histórico) | **ID** |
| 1319-1323 | abrir a aba Treinos escolhe o aluno por nome | **ID** |
| 1385, 1392 | escolha livre do treino grava `[student.name]` | **ID** |
| 1429-1451 | conclusão do treino lê planos/histórico por `[student.name]` e chama `createConclusaoTreino({studentName})` | **ID** (`practitionerId`), nome como **RÓTULO** |
| 1564-1565 | excluir registro do histórico: `historicoTreinos[entry.studentName]` | **ID** (procura o registro pelo id do registro) |
| 1742-1747 | nova substituição `[student.name]` | **ID** |
| 1753-1810 | prescrever: acha o aluno por nome, grava `planosCiclo[studentName]`, apaga substituições por nome, rascunhos por nome; aviso "X recebeu…" | **ID**; aviso usa o nome (**RÓTULO**) |
| 1824-1864 | `markPrescricaoEdited`, `selectAlunoPrescricao(name)`, `focusAlunoPrescricao(name)` | **ID** |
| 1925-1981 | remover aluno: apaga as chaves pelo NOME (com dois "Ana", apagaria os dados da outra) | **ID** |

### Telas
| Arquivo:linha | O que é | Decisão |
|---|---|---|
| `src/funcionalidades/treinadores/componentes/AbaTreinosTreinador.tsx:64` | alerta "aguarda nova prescrição" por nome | **ID** (botão mostra o nome) |
| `…/AbaTreinosTreinador.tsx:69` | `<select>` de aluno com `value` = nome | **ID** (`value` = id, texto = nome) |
| `…/AbaTreinosTreinador.tsx:78` | resumo mostra `prescricaoCiclo.student` | **RÓTULO** (mostra o nome achado pelo id) |
| `…/AbaTreinosTreinador.tsx:81` | "Prescrições em andamento": `planosCiclo[item.name]`, `key={item.name}` | **ID** |
| `src/funcionalidades/treinadores/componentes/AbaAlunosTreinador.tsx:44` | contagens na lista de ocultos: `registroFrequencia[item.name]`, `historicoTreinos[item.name]` | **ID** |
| `src/funcionalidades/treinos/componentes/PrescricaoConfirmationModal.tsx:27-29` | nome na confirmação; `planosCiclo[studentName]` | nome **RÓTULO**; plano por **ID** |
| `src/app/page.tsx:79`, `src/app/telas/PinTela.tsx:32-33`, `PainelPersonagemAluno.tsx:35-38`, `ExercicioEditModal.tsx:33`, `AdministradorReadOnlyConsulta.tsx:5`, `AcompanhamentoAluno.tsx:31`, `CalendarioConclusaoAdministrador.tsx:12`, `FrequenciaAnualAluno.tsx:16-27` | nome mostrado na tela / nome do arquivo PNG | **RÓTULO** |

### Regras de negócio (`*.mjs`)
| Arquivo:linha | O que é | Decisão |
|---|---|---|
| `src/funcionalidades/treinos/operacoes-treino.mjs:226-227` | id do registro de conclusão contém o nome (`completion-<nome>-…`) | **RÓTULO** no id antigo; registro NOVO passa a usar o id do aluno no lugar do nome (não é chave de mapa; ids antigos não mudam) |
| `…/operacoes-treino.mjs:256, 287-288, 320-322` | `createConclusaoTreino` grava `[studentName]` em frequência, histórico e planos; `studentId: practitionerId || studentName` | **ID** (`practitionerId`); `studentName` **RÓTULO** |
| `…/operacoes-treino.mjs:334-365` | `commitConclusaoTreino`/recuperação gravam os mapas inteiros | preservam `pendentesPorNome` |
| `src/funcionalidades/treinos/confirmacao-prescricao.mjs:1-7` | confirmação guarda `studentName` | **ID** (`studentId`) + nome **RÓTULO** |
| `src/funcionalidades/treinadores/perfis-treinador.mjs:108-119` | `completedCiclosForAlunos`, `treinoIsPrescritoForAlunos` comparam nomes | **ID** |
| `src/funcionalidades/treinos/protecao-rascunho-prescricao.mjs:7-13` | aviso de rascunho usa `draft.student` (genérico) | sem mudança (passa a receber ids) |
| `src/funcionalidades/acompanhamento/frequencia-mensal.mjs:25` | ranking do Hall `historicoTreinos?.[profile.name]` | **ID** |
| `src/funcionalidades/acompanhamento/frequencia-anual.mjs:26` | calendário do Mestre: acha o perfil por `studentId` e, sem ele, por `studentName` | **ID** primeiro; nome só como reserva de registro antigo (**LEGADO**); `practitionerName` **RÓTULO** |
| `src/funcionalidades/gamificacao/galeria-conquistas.mjs:85-86` | `history[profile.name]` | **ID** |
| `src/funcionalidades/gamificacao/persistencia-conquistas-teste.mjs:94-95` | `history[profile.name]` | **ID** |
| `src/funcionalidades/gamificacao/persistencia-conquistas-reais.mjs:71` | filtra por `studentId === profile.id`; `studentName` só rótulo | já **ID** |
| `src/funcionalidades/gamificacao/avaliador-conquistas-continuas.mjs:15,44`, `avaliador-conquistas-temporada.mjs:8,20`, `avaliador-semanas-consecutivas.mjs:7,27`, `motor-conquistas.mjs:38` | achatam `{chave: registros[]}` e usam `studentId` (reserva: `studentName`) | sem mudança (com a migração todo registro tem `studentId` = id) |
| `src/funcionalidades/alunos/painel-aluno.mjs:13` | põe `studentId`/`studentName` do perfil nos registros | já **ID** |
| `src/funcionalidades/alunos/aluno-demonstracao.mjs:26-27, remove` | aluno demonstrativo grava/lê/apaga `[DEMO_ALUNO_NOME]` | **ID** (`DEMO_ALUNO_ID`); remoção apaga os dois (formato antigo e novo) |
| `src/funcionalidades/gamificacao/cenarios-teste.mjs:35` | `seedTestPlanosCiclo` grava `["Teste Inicial"]`, `["Teste Avançado"]` | **ID** (`TEST_PERFIL_IDS`) |
| `src/funcionalidades/exercicios/memoria-exercicio.mjs:143-162` | `migrateLegacyCargasExercicio`: nome->id com `Map` (nome repetido: fica o último) | **ID** sem adivinhar (via migração comum) |
| `src/compartilhado/utilitarios/normalizadores.ts:85-155` | `normalizeHistoricoTreinos` agrupa pela chave e SOBRESCREVE `studentName` com ela; reserva `studentId: studentName` | agrupa pela chave (id); `studentName` vem do registro (**RÓTULO**); lista solta agrupa por `studentId` |
| `src/compartilhado/armazenamento/dados-iniciais.ts:163` | `demoSequenciaLengths` por nome | **LEGADO** (convertido para id na leitura) |
| `src/compartilhado/tipos/index.ts:82` | `RegistroTreino.studentName` | **RÓTULO** |

### Nuvem
| Arquivo:linha | O que é | Decisão |
|---|---|---|
| `src/funcionalidades/nuvem/sincronizacao-nuvem.mjs:69-83` | `historicoRow`: `practitioner_id` = `studentId` (podia ser o NOME) ou nome->id; `practitioner_name` = nome | `practitioner_id` = id resolvido sem adivinhar; `practitioner_name` **RÓTULO** |
| `…/sincronizacao-nuvem.mjs:208-213` | `alunoIds()`: mapa nome->id (nome repetido: fica o último) | resolve sem adivinhar |
| `…/sincronizacao-nuvem.mjs:415-427` | registro que chega da nuvem entra em `next[row.practitioner_name]` | **ID**: `next[practitioner_id]` (sem id: pelo nome, e a migração da carga resolve) |
| `src/funcionalidades/nuvem/importacao-nuvem.mjs:84-107` | envio de backup para a nuvem: mesma regra de `practitioner_id` | igual ao motor |
| `src/funcionalidades/nuvem/remoto-nuvem.mjs:12` | colunas lidas | sem mudança |
| `supabase/migrations/001_esquema.sql` | `workout_history_entries.practitioner_id` já existe (texto, aceita nulo) com índice `(practitioner_id, completed_at desc)`; `practitioner_name not null` | 003 só garante coluna/índice e corrige linhas antigas (ver B6) |

### Backup e legado
| Arquivo | O que é | Decisão |
|---|---|---|
| `src/funcionalidades/backup/restauracao-backup.mjs` | restaura o TEXTO exato dos documentos e confere byte a byte | sem mudança: o backup antigo volta como está e a migração da carga (item B3) converte na abertura seguinte |
| `src/funcionalidades/backup/contrato-backup.mjs` | catálogo de chaves | sem chave nova (o campo `pendentesPorNome` mora DENTRO de cada documento) |
| `src/compartilhado/armazenamento/mapa-legado.mjs`, `migracao-navegador.mjs` | renomeação de CHAVES `rpg-terra-*` -> `terra-*` | sem mudança (não mexe no conteúdo) |
| tabela `mapa_chaves_legado` (002) | nome antigo de CHAVE -> nome novo | não serve para aluno (é de-para de chaves, não de nomes de aluno) |

### Legado Cloudflare D1 (fora de uso com a nuvem ligada)
| Arquivo | O que é | Decisão |
|---|---|---|
| `db/schema.ts:7`, `db/workout-history.ts:7-50` | coluna `student_name` obrigatória; o JSON do registro inteiro vai junto | **RÓTULO** (sem mudança; o registro guardado já leva `studentId`) |
| `scripts/runtime.mjs:50` | `environment[name]` (variável de ambiente) | não é aluno (falso positivo) |

## 3. Riscos que este mapa mostra (motivo da Parte B)
- Renomear um aluno solta o plano, a frequência, o histórico e as substituições (as chaves continuam com o nome antigo).
- Dois alunos com o mesmo nome dividem plano/frequência/histórico; "Remover definitivamente" de um apaga os dados do outro.
- Registros antigos do histórico têm `studentId` = NOME; na nuvem isso virou `practitioner_id` = nome.
