# Mapa dos nomes dos testes (antigo → novo)

Lote "limpeza-testes", 2026-12-14. Os arquivos de `tests/` passaram a ter o nome do **assunto** que testam, em português (`assunto-em-portugues.test.mjs`). A troca foi feita com `git mv` (o histórico de cada arquivo continua: `git log --follow tests/<novo>`). Nenhum teste mudou de conteúdo nesta troca, só os nomes e as referências.

Ficaram como estavam (já em português): `mapa-legado`, `matriz-permissoes`, `migracao-navegador`, `nomenclatura`, `porta-local`, `rotas` e os `navegador-*` criados neste lote (`navegador-dados-locais`, `navegador-conquistas-mestre`, `navegador-conquistas-reais`, `navegador-conquistas-telas`, `navegador-acesso-alunos`, `navegador-treinos`).

## Arquivos (80)

| Antigo | Novo |
|---|---|
| `achievement-catalog-stage-1-4-1.test.mjs` | `catalogo-conquistas.test.mjs` |
| `achievement-emblems.test.mjs` | `emblemas-conquistas.test.mjs` |
| `achievement-engine.test.mjs` | `motor-conquistas.test.mjs` |
| `achievement-family-exercises.test.mjs` | `familias-conquista-exercicios.test.mjs` |
| `achievement-inventory.test.mjs` | `inventario-conquistas.test.mjs` |
| `achievement-notifications.test.mjs` | `avisos-conquistas.test.mjs` |
| `annual-frequency.test.mjs` | `frequencia-anual.test.mjs` |
| `assisted-practitioner-access.test.mjs` | `acesso-assistido-mestre.test.mjs` |
| `avatar-assets.test.mjs` | `arquivos-avatares.test.mjs` |
| `avatar-catalog.test.mjs` | `catalogo-avatares.test.mjs` |
| `avatar-floating-preview.test.mjs` | `navegador-zoom-avatar.test.mjs` |
| `backup-export.test.mjs` | `exportacao-backup.test.mjs` |
| `backup-restoration.test.mjs` | `restauracao-backup.test.mjs` |
| `backup-verification.test.mjs` | `verificacao-backup.test.mjs` |
| `backup-versioning.test.mjs` | `versoes-backup.test.mjs` |
| `cloud-auth.test.mjs` | `login-nuvem.test.mjs` |
| `cloud-import.test.mjs` | `importacao-backup-nuvem.test.mjs` |
| `cloud-load-guard.test.mjs` | `limite-carga-nuvem.test.mjs` |
| `cloud-no-d1-history-api.test.mjs` | `nuvem-sem-api-d1.test.mjs` |
| `cloud-sync-review.test.mjs` | `revisao-sincronizacao-nuvem.test.mjs` |
| `cloud-sync.test.mjs` | `sincronizacao-nuvem.test.mjs` |
| `cloud-upload.test.mjs` | `envio-inicial-nuvem.test.mjs` |
| `coffee-tea-achievements.test.mjs` | `conquistas-cafe-cha.test.mjs` |
| `consecutive-weeks-evaluator.test.mjs` | `avaliador-semanas-consecutivas.test.mjs` |
| `continuous-achievement-evaluator.test.mjs` | `avaliador-conquistas-continuas.test.mjs` |
| `corrections-10-12.test.mjs` | `memoria-carga-executada.test.mjs` |
| `corrections-13-15.test.mjs` | `persistencia-carga-executada.test.mjs` |
| `counselor-responsibility.test.mjs` | `responsabilidade-conselheiro.test.mjs` |
| `demo-practitioner.test.mjs` | `aluno-demonstracao.test.mjs` |
| `exercise-library-core.test.mjs` | `biblioteca-exercicios.test.mjs` |
| `exercise-notes.test.mjs` | `notas-exercicio.test.mjs` |
| `exercise-prescription.test.mjs` | `prescricao-exercicio.test.mjs` |
| `final-modal-corrections.test.mjs` | `janelas-fechamento-foco.test.mjs` |
| `free-workout-selection.test.mjs` | `escolha-livre-treino.test.mjs` |
| `functional-adjustments.test.mjs` | `interpretacao-cargas.test.mjs` |
| `hall-ranking-source.test.mjs` | `ranking-hall.test.mjs` |
| `hall-stage-1-2.test.mjs` | `selecao-perfil-hall.test.mjs` |
| `horizontal-load-history.test.mjs` | `historico-cargas-horizontal.test.mjs` |
| `latest-executed-load.test.mjs` | `ultima-carga-executada.test.mjs` |
| `legacy-achievements-cleanup.test.mjs` | `limpeza-conquistas-legadas.test.mjs` |
| `library-manual-corrections.test.mjs` | `duplicar-editar-biblioteca-treinos.test.mjs` |
| `load-history.test.mjs` | `historico-cargas.test.mjs` |
| `master-achievement-library.test.mjs` | `biblioteca-conquistas-mestre.test.mjs` |
| `master-calendar-consultation.test.mjs` | `consulta-calendario-mestre.test.mjs` |
| `page-title.test.mjs` | `titulo-pagina.test.mjs` |
| `pages-build.test.mjs` | `build-pages.test.mjs` |
| `partial-workout-completion.test.mjs` | `conclusao-parcial-treino.test.mjs` |
| `practitioner-achievement-gallery.test.mjs` | `galeria-conquistas-aluno.test.mjs` |
| `practitioner-dashboard.test.mjs` | `acompanhamento-alunos.test.mjs` |
| `practitioner-earned-emblems.test.mjs` | `emblemas-conquistados-aluno.test.mjs` |
| `practitioner-experience-clarity.test.mjs` | `experiencia-aluno.test.mjs` |
| `practitioner-management-clarity.test.mjs` | `pin-gestao-alunos.test.mjs` |
| `practitioner-registration.test.mjs` | `cadastro-aluno.test.mjs` |
| `practitioner-stage-1-2.test.mjs` | `categorias-e-calendario.test.mjs` |
| `prescription-agility.test.mjs` | `busca-prescricao.test.mjs` |
| `prescription-confirmation.test.mjs` | `confirmacao-prescricao.test.mjs` |
| `prescription-draft-guard.test.mjs` | `protecao-rascunho-prescricao.test.mjs` |
| `profile-pin.test.mjs` | `pin-perfil.test.mjs` |
| `real-achievement-activation.test.mjs` | `ativacao-conquistas-reais.test.mjs` |
| `rendered-html.test.mjs` | `html-renderizado.test.mjs` |
| `repeated-test-workout-completion.test.mjs` | `conclusao-repetida-perfis-teste.test.mjs` |
| `rotas-navegador.test.mjs` | `navegador-rotas.test.mjs` |
| `seasonal-achievement-evaluator.test.mjs` | `avaliador-conquistas-temporada.test.mjs` |
| `smoke-cloud.test.mjs` | `teste-real-nuvem.test.mjs` |
| `source-load-removal.test.mjs` | `remocao-carga-origem.test.mjs` |
| `special-achievement-grants.test.mjs` | `concessoes-conquistas-especiais.test.mjs` |
| `special-achievements.test.mjs` | `conquistas-especiais.test.mjs` |
| `supabase-schema.test.mjs` | `esquema-supabase.test.mjs` |
| `supabase-terminologia.test.mjs` | `terminologia-supabase.test.mjs` |
| `team-avatars.test.mjs` | `avatares-equipe.test.mjs` |
| `test-achievement-persistence.test.mjs` | `persistencia-conquistas-teste.test.mjs` |
| `test-scenarios-stage-1-4-1.test.mjs` | `perfis-teste.test.mjs` |
| `tracking-alerts.test.mjs` | `alertas-acompanhamento.test.mjs` |
| `workout-celebration-flow.test.mjs` | `navegador-celebracao-treino.test.mjs` |
| `workout-creator-route.test.mjs` | `rota-criador-treino.test.mjs` |
| `workout-history-clarity.test.mjs` | `busca-historico-treinos.test.mjs` |
| `workout-library-edit-preview.test.mjs` | `edicao-biblioteca-treinos.test.mjs` |
| `workout-operations.test.mjs` | `operacoes-treino.test.mjs` |
| `xp-progression.cases.mjs` | `progressao-xp.cases.mjs` |
| `xp-rewards.cases.mjs` | `recompensas-xp.cases.mjs` |

## Comandos do `package.json`

| Antigo | Novo | O que roda |
|---|---|---|
| `test:security` | `test:seguranca` | exportação, verificação, restauração e versões do backup, mais `navegador-dados-locais` |
| `test:stage-1.6.5` | `test:versoes-backup` | `versoes-backup` |
| `test:stage-1.7.1` | `test:acompanhamento-alunos` | `acompanhamento-alunos` |
| `test:stage-1.7.2a` | `test:frequencia-e-consulta` | `frequencia-anual`, `consulta-calendario-mestre`, `acompanhamento-alunos` |
| `test:stage-1.7.2b` | `test:acesso-assistido` | `acesso-assistido-mestre`, `pin-perfil`, `consulta-calendario-mestre` |
| `pretest:all` | (removido na Parte 2) | apontava para `data-security-clarity.test.mjs`, que foi apagado no grupo G1; com ele a suíte não começava |

Nenhum desses comandos era citado fora do `package.json` (nem no `pages.yml`, que roda só `test:all`).

## O que NÃO foi trocado, de propósito

- Nomes iguais aos antigos que são **dado ou estilo**, não teste: a chave/bucket `special-achievements`, as classes CSS `load-history`, `annual-frequency`, `backup-restoration`, `backup-verification`, `practitioner-earned-emblems`, `tracking-alerts` e o comentário `cloud-load-guard` em `src/`. Trocar quebraria o app ou os dados salvos.
- `supabase/migrations/002_terminologia.sql`: o comentário dele ainda cita `supabase-terminologia.test.mjs` (agora `terminologia-supabase.test.mjs`). O arquivo já foi aplicado no Supabase real e não pode mudar nem em comentário.
- Documentos de histórico (`docs/renomeacao/RELATORIO.md`, `docs/CORRECOES-POS-DESIGN-2026-12-13.md`, `docs/limpeza-testes/INVENTARIO.md` e `PROVAS.md`): ficaram com os nomes da época e ganharam uma nota apontando para este mapa.
