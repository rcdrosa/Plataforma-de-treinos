# Encerramento técnico da Etapa 1.7

## Escopo consolidado

A Etapa 1.7 consolidou o acompanhamento individual do praticante, frequência anual, calendário mensal do Mestre, consultas somente leitura, acesso assistido, histórico de cargas, perfil demonstrativo temporário e alertas objetivos. Esta revisão não acrescenta funcionalidade nem altera regras de negócio.

Checkpoints históricos:

- 1.7.1 — `de256857a75fca03f66be809add16aeb72d04798`;
- 1.7.2A — `7c6aedeb73981e83df92f2d1fa0e81dfcfc0369c`;
- 1.7.2B — `c1888bea1b6a029bcd965c7cc00018e2c97e0a25`;
- 1.7.2C — `02cdd6f5675f66f1d463673266d05810f4680916`;
- 1.7.2D — `49907d0168f0f87fba361cf7e68030ce4eb1cf8a`;
- 1.7.3A — `e5c1d764a3217ff6e85dc6413ed7770929c11a2d`.

## Mapa técnico

- Acompanhamento: `app/practitioner-dashboard.mjs` e `components/practitioners/PractitionerTracking.tsx`.
- Frequência e calendários: `app/annual-frequency.mjs`, `components/practitioners/AnnualFrequency.tsx` e `components/practitioners/MasterCompletionCalendar.tsx`.
- Consulta do Mestre: `app/master-calendar-consultation.mjs` e `components/practitioners/MasterReadOnlyConsultation.tsx`.
- Acesso assistido: `app/assisted-profile-access.mjs` e `components/auth/PinFields.tsx`.
- Cargas: `app/load-history.mjs` e `components/practitioners/LoadHistory.tsx`.
- Alertas: `app/tracking-alerts.mjs` e a seção correspondente de `PractitionerTracking`.
- Conquistas: motores e inventários `app/achievement-*.mjs`, leitura especial em `app/practitioner-special-read.mjs` e concessões especiais em `app/special-achievement-grants.mjs`.
- Perfil demonstrativo: `app/demo-practitioner.mjs` e `components/security/DemoPractitionerControl.tsx`.
- Segurança dos dados: `app/backup-export.mjs`, `app/backup-verification.mjs`, `app/backup-restoration.mjs` e `components/security/DataSecurityBackup.tsx`.
- Papéis e permissões: `app/access-control.mjs`, com composição e guards em `app/page.tsx`.

## Matriz final de permissões

| Recurso | Mestre | Conselheiro | Praticante |
| --- | --- | --- | --- |
| Aba Acompanhamento | permitido | negado | negado |
| Calendário do Mestre | permitido | negado | negado |
| Consulta pelo calendário | somente leitura | negado | negado |
| Histórico de cargas | conforme alvo acompanhado | negado | somente o próprio |
| Acesso assistido | pode iniciar | atua como alvo, sem ampliar permissões | atua como alvo, sem ampliar permissões |
| Alertas objetivos | permitido | negado | negado |
| Galeria e perfil | conforme regras do perfil aberto | conforme regras já aprovadas | próprio perfil |
| Conquistas especiais | gestão restrita já aprovada | sem ampliação | visualização conforme regras já aprovadas |

O acesso assistido exige Mestre autenticado e PIN canônico do alvo. O contexto fica preso ao papel e ID selecionados, é efêmero e é encerrado na saída, troca de perfil ou perda da identidade do Mestre. Ele não persiste autoria, credencial ou ampliação de permissões. A consulta do calendário usa capacidade efêmera de mesma origem, não usa PIN, não inicia sessão de praticante e não monta ações mutáveis.

## Contratos funcionais preservados

- Frequência mensal e anual usa somente conclusões válidas e datas civis; semanas vão de segunda a domingo, anos bissextos são representados integralmente e a referência semanal permanece em cinco treinos.
- A exportação PNG é produzida em canvas local, usa o ano selecionado, nome estável e conteúdo não interativo; falhas de canvas/PNG resultam em estado de erro explícito.
- O calendário mensal agrega registros congelados, admite vários praticantes no mesmo dia e representa referências históricas ausentes sem criar dados.
- O histórico de cargas mantém exercícios e unidades separados, omite valores tecnicamente inválidos da apresentação e não calcula média, tendência, interpolação ou score.
- Alertas são exclusivos do Mestre, consolidados por praticante e limitados a inconsistência objetiva, ausência ou encerramento da prescrição, um ou dois treinos restantes e ausência comprovável na semana civil anterior.
- Conquistas automáticas derivam dos registros e inventários canônicos sem duplicação. Conquistas especiais permanecem assíncronas no IndexedDB; loading, falha e resposta obsoleta são estados explícitos e não removem as automáticas.
- Estados vazios e referências indisponíveis possuem apresentação explícita sem inventar treino, carga, professor, conquista, frequência ou prescrição.

## Aluno Demonstração

`Aluno Demonstração` usa o ID reservado `practitioner-demo-172d` e continua sendo tratado como praticante comum pelas regras de acompanhamento. O controle local fica em **Mestre → Segurança dos Dados → Aluno demonstrativo** e só é renderizado em desenvolvimento para Mestre autorizado.

A instalação gera primeiro um backup oficial. A remoção futura exige confirmação, valida a identidade reservada e alcança somente o perfil e documentos vinculados ao ID/nome reservado. A escrita coordenada mantém cópias anteriores e tenta rollback integral em falha. O procedimento seguro é: gerar e verificar um backup atual, abrir o controle em desenvolvimento, revisar a confirmação nominal e somente então confirmar a remoção. A remoção não deve ser acionada durante a consolidação ou seu teste manual.

## Auditoria e validação

A consolidação auditou testes e contratos públicos de acompanhamento, permissões, consultas, acesso assistido, calendário, frequência, PNG, cargas, alertas, conquistas, backup, restauração e perfil demonstrativo. As simulações de remoção usam armazenamento descartável; o armazenamento principal do navegador não é manipulado.

Nenhum defeito funcional foi reproduzido na auditoria dirigida. A regressão completa deve permanecer na baseline registrada no relatório da microetapa. A confirmação visual do perfil demonstrativo instalado, responsividade real, download no navegador e fluxo de remoção até antes da confirmação destrutiva permanecem no roteiro manual.

## Fora do escopo

- novas métricas, score, Índice TERRA ou inferências subjetivas;
- mudanças em XP, nível, ranking, conquistas, prescrições ou histórico;
- redesign, refatoração arquitetural e correção oportunista de avisos históricos;
- dependências, migrations, Supabase, nova persistência ou notificações externas;
- remoção efetiva do Aluno Demonstração;
- funcionalidades posteriores à Etapa 1.7.
