# Relatório do lote "limpeza-testes" (14/12/2026)

Branch `limpeza-testes`, a partir da `main` `017a6b8` (PR 12 já mesclado). **Não mesclar sem revisão.**

## O que foi feito, por parte

**Preparação.** `npm ci`, typecheck, lint, build e `test:all` na `main`. Linha de base: 1668 testes, 1667 ok, 0 falhas, 1 pulado, 160 s.

**Parte 1: inventário** (`INVENTARIO.md`). Cada `test(...)` de cada arquivo foi classificado em seis grupos de área:

- C: contrato que precisa ler arquivo;
- E: já executa;
- B: coberto por outro teste, nomeado;
- P: vira teste de módulo;
- N-alto / N-baixo: só na tela, risco alto ou baixo;
- O: obsoleto.

O inventário também registra as decisões do coordenador e as correções feitas durante a execução.

**Parte 2: limpeza.** Um commit por grupo, com a suíte inteira verde em cada commit:

- backup e nuvem;
- motor de conquistas;
- conquistas especiais, reais e de teste;
- telas de conquistas;
- alunos e acesso;
- treinos.

O que mudou nos testes:

- Testes que liam o texto do código foram trocados por testes que **executam**: chamam a função ou abrem a tela no Chrome.
- 7 arquivos novos: `navegador-dados-locais`, `navegador-conquistas-mestre`, `navegador-conquistas-reais`, `navegador-conquistas-telas`, `navegador-acesso-alunos`, `navegador-treinos` e `matriz-permissoes`.
- Armadilha `tests/helpers/armadilha-navegador.mjs`: prova que uma regra de negócio não toca `localStorage`, `window` e afins.
- `tests/helpers/app-source.mjs` (o leitor do código) foi apagado.
- `docs/TESTES-QUE-LEEM-O-CODIGO.md` reescrito: os 21 arquivos C que ainda leem arquivos, e por quê.
- Botões "Voltar" das telas de acesso agora conferidos no navegador.
- Provas por mutação em `PROVAS.md`: **cerca de 174 mutações**, todas as de risco alto incluídas. Cada uma estraga o `src/` de propósito, roda o teste, mostra que ele falha e desfaz a mudança. As poucas que não falharam estão explicadas lá: ordem não observável, defesa redundante, ou risco baixo de propósito.

**Parte 3: nomes em português** (`MAPA-NOMES-TESTES.md`):

- 78 arquivos de teste e 2 `.cases` renomeados com `git mv`, pelo assunto;
- comandos `test:security` / `test:stage-*` trocados por `test:seguranca`, `test:versoes-backup`, `test:acompanhamento-alunos`, `test:frequencia-e-consulta` e `test:acesso-assistido`;
- referências atualizadas em `package.json`, `CLAUDE.md`, docs vivos, `supabase/LEIA-ME.md` e comentários;
- documentos de histórico ganharam nota, sem reescrever o que foi dito;
- `.github/workflows/pages.yml` não cita arquivos de teste (roda `test:all`) e não mudou.

**Parte 4:**

1. Instabilidade da celebração do treino: ver `INSTABILIDADE.md` e o resumo abaixo.
2. F5 dentro do aluno: só registro, abaixo.
3. Exportações sem uso: 111 candidatas conferidas à mão, **nenhuma removida**, motivos em `EXPORTACOES.md`.
   - 6 não têm uso nenhum, mas são contrato: mapa legado, avatar antigo, entrada do framework, ou nomes exigidos pelo teste `nomenclatura`.
   - 105 são usadas dentro do próprio arquivo: tirar só a palavra `export` não muda nada e mexeria nos `.d.mts`.
4. `CLAUDE.md` e `README.md`: seção de testes atualizada.
   - Comandos, `TERRA_CHROME_PATH`, rodar um arquivo só.
   - A regra "teste novo executa o comportamento; ler código só para contrato (C)".
   - O mapa de pastas não muda: os testes continuam em `tests/`.

## Números antes → depois

| | Antes (`017a6b8`) | Depois |
|---|---|---|
| Testes (`test:all`) | 1668 (1667 ok, 1 pulado) | 1135 (1132 ok, 1 pulado, 2 `todo`) |
| Falhas | 0 | 0 |
| Arquivos `*.test.mjs` | 87 | 90 |
| Linhas nos `*.test.mjs` | 8120 | 8917 |
| Tempo do `test:all` | 160 s | 427 s (final, máquina livre); entre 242 e 562 s nos commits |
| Testes que leem o código do app por expressão regular | todos os de `app-source.mjs` | nenhum; só os 21 arquivos C (contrato) leem arquivos |

Por que menos testes e mais tempo:

- Muitos "testes" eram dezenas de buscas de texto no código. Viraram poucos fluxos que abrem o Chrome e fazem o caminho inteiro.
- Cada fluxo conta como 1 teste, mas leva de 20 a 60 s.
- As linhas subiram porque um fluxo de navegador é mais longo que uma busca de texto.

Classificação no inventário (linhas das tabelas de área):

| Categoria | Linhas |
|---|---|
| E | 932 |
| N-baixo | 95 |
| N-alto | 72 |
| C | 47 |
| B | 25 |
| O | 7 |
| P | 5 |
| misto | 3 |

## Bugs encontrados (nenhum corrigido em silêncio)

Nenhum perde ou corrompe dado nem trava o uso. Por isso, pela regra do lote, nenhum foi corrigido. Os dois primeiros estão marcados como `todo` na suíte.

1. **Perfis de teste semeados sem `role`.** Conceder a eles uma conquista especial não dá o XP. O painel mostra "o XP do perfil ainda não pôde ser reconciliado". Teste: `perfis-teste.test.mjs`.
2. **`can()` com `?papel=constructor` lança TypeError** em `src/app/controle-acesso.mjs`: "constructor" é um nome que existe em todo objeto. Teste: `matriz-permissoes.test.mjs`.
3. **Remover aluno com dois cliques no mesmo instante envia 2 DELETE.** Não perde dado.
4. **Celebração do treino com a máquina muito lenta.** Uma conquista antiga pode chegar como nova, com XP e aviso. Só com o estado montado pelo teste; ver `INSTABILIDADE.md`.

## F5 dentro do aluno (Parte 4.2, só registro)

| Situação | Site antigo (`ad78ba2`) | Site novo |
|---|---|---|
| `?perfil=practitioner-ana` → PIN → tela do aluno → F5 | pede o PIN de novo | pede o PIN de novo |
| `/aluno/practitioner-ana` → PIN → F5 | (não comparado) | pede o PIN de novo |

Resultado: **igual**. Pedir o PIN depois do F5 não é regressão. Comportamento não alterado.

O parâmetro interno antigo `?praticante=` deu leitura ambígua no site antigo: logo após o F5 apareceu outra tela; esperando mais, apareceu o PIN. Não é endereço público.

## Instabilidade da celebração (Parte 4.1)

| Rodada | antigo `ad78ba2` | main `017a6b8` |
|---|---|---|
| 20 execuções, máquina sobrecarregada | 6/20 falhas | 12/20 falhas |
| 20 execuções, máquina livre | **0/20** | **0/20** |
| Carga forçada (4 cópias juntas × 3) | 12/12 falhas, 1 com XP errado | 12/12 falhas, 1 com XP errado |

**Instabilidade antiga:** falha nos dois lados, só sob carga. Teste não desligado nem alterado. Causa e primeiras falhas em `INSTABILIDADE.md`.

## O que NÃO foi possível

- O DELETE de `/api/workout-history` contra o D1 de verdade não foi verificado: o servidor local usa D1 simulado.
- Não foi conferido, no site publicado, se o aluno de demonstração fica escondido. Isso exigiria o Pages real.
- A ordem "migração antes da recuperação" na abertura só está coberta em parte (`navegador-dados-locais`). A ordem exata entre as duas não é observável sem mexer em `src/`.
- `supabase/migrations/002_terminologia.sql` ainda cita no comentário o nome antigo `supabase-terminologia.test.mjs`. É proibido mexer nele (já aplicado); o de/para está no mapa.
- Uma regra que deveria virar teste de módulo (P5 do grupo de backup) não foi extraída para um módulo: isso exigiria mexer em `src/`. Ficou coberta pelo navegador.
- 5 testes já vazios antes do lote (4 em `biblioteca-exercicios`, 1 em `notas-exercicio`) foram listados e deixados, por estarem fora do escopo.
- `pretest:all` foi **removido** (Parte 2, grupo de backup). Ele apontava para `data-security-clarity.test.mjs`, apagado naquele grupo, e com ele a suíte nem começava.
- Os comandos `test:stage-*` não eram usados em lugar nenhum. Foram renomeados, não apagados.
- Branches locais `lt-G1`…`lt-G6` (rascunho dos grupos) ficaram no computador. Não foram enviadas; podem ser apagadas.

## Dados reais × demonstração

A suíte usa **só dados de demonstração** criados pelos próprios testes: perfis `practitioner-e2e-*`, "Ana" de demonstração e backups de exemplo. Ela também usa um Supabase falso, sem rede.

Nenhum teste lê ou grava dados reais de alunos. Nenhum SQL foi rodado contra o Supabase real. `smoke:nuvem` (o teste real) não foi rodado.

## Lista completa "sem cobertura, risco baixo, aceito" (88)

São regras só de aparência, texto ou arquitetura. Os testes que só liam o código foram apagados sem trocar por outro. Os nomes de arquivo são os antigos, como no inventário.

| Arquivo (nome antigo) | Teste | Categoria | O que verificava |
|---|---|---|---|
| `backup-restoration` | campos críticos têm classe visual explícita em todos os estados | N-baixo | classe CSS/aparência |
| `data-security-clarity` | tutorial apresenta Gerar, Verificar e Restaurar na ordem operacional | N-baixo | ordem de texto na tela |
| `data-security-clarity` | geração explica senha real, preserva campos na falha e bloqueia duplicação | N-baixo | texto de aviso, `if(busy)return` (download duplicado) |
| `data-security-clarity` | sessão de geração informa somente o que o navegador conhece | N-baixo | texto de aviso |
| `data-security-clarity` | seleção mostra metadados e Limpar seleção acompanha a presença do arquivo | N-baixo | rótulos/estado de botão |
| `data-security-clarity` | três diálogos têm conteúdo, semântica, Escape, foco contido e retorno | N-baixo | acessibilidade/texto |
| `data-security-clarity` | aluno demonstrativo começa recolhido, isolado e bloqueia envio duplicado | N-baixo | só em desenvolvimento local; texto/aparência |
| `data-security-clarity` | layout evita estouro e refluí para uma coluna em largura próxima de 390 px | N-baixo | CSS |
| `rotas` | botões de voltar não montam o endereço a partir do caminho atual (com rotas por caminho isso prende na mesma tela) | misto: E + N-baixo | navegação, nenhum dado |
| `achievement-catalog-stage-1-4-1` | microetapa não altera CSS, cria tela ou integra o Criador | N-baixo | guarda de arquitetura de microetapa: `.mjs` sem `<section>`/`globals.css`; não protege comportamento |
| `achievement-emblems` | componente usa SVG responsivo, Next Image lazy e só monta coleções abertas | N-baixo | aparência/desempenho (lazy, viewBox, CSS aspect-ratio) |
| `achievement-emblems` | Galeria só monta arte conquistada e Biblioteca mantém todos os níveis | N-baixo | filtro de exibição no TSX; a regra de quais itens entram na projeção (sem caminho de imagem para não conquistados) já é executada |
| `achievement-family-exercises` | Biblioteca expõe famílias, filtro múltiplo e identificação TESTE | N-baixo | rótulos e trecho do filtro na tela; o filtro por família em si é executado no módulo |
| `achievement-family-exercises` | classificação de conquista não foi integrada às operações do Criador | N-baixo | guarda de arquitetura (ausência de texto em `operacoes-treino.mjs`) |
| `achievement-family-exercises` | Biblioteca, filtros e Quarentena usam o mesmo cabeçalho informativo | O / N-baixo | `split` em `function ExercicioListHeading(` + CSS; selos executados no módulo |
| `achievement-family-exercises` | famílias ficam em uma coluna, com checkbox e rótulo completo clicável | N-baixo | CSS e estrutura do rótulo |
| `achievement-family-exercises` | Biblioteca flui sem rolagem vertical interna ou altura limitadora | N-baixo | CSS + existência dos `onClick` de editar/duplicar/remover; a lógica de duplicar/quarentena é executada no módulo |
| `achievement-family-exercises` | Classificação e Família são details irmãos consecutivos nos dois formulários | O / N-baixo | AST (`createSourceFile`) e ordem de irmãos JSX: aparência |
| `achievement-family-exercises` | títulos das duas seções usam caixa alta sem alterar nomes acessíveis | N-baixo | CSS |
| `achievement-notifications` | janela exibe toda a lista em um di\u00e1logo acess\u00edvel | N-baixo | marcadores de acessibilidade (role, Tab, Escape) e texto; "toda a lista" já é conferido no navegador (nº de `h3` = nº de conquistas) |
| `achievement-notifications` | microetapa não reintroduz feed, kudos, Supabase ou alteração da seleção livre | N-baixo | ausência de palavras (`kudos`, `Supabase`) + presença de `chooseProjectedTreino(`; a seleção livre é de outra área |
| `achievement-notifications` | estilos são responsivos, contrastantes e respeitam redução de movimento | N-baixo | CSS |
| `seasonal-achievement-evaluator` | avaliador semanal permanece inalterado e isolado | N-baixo | procura `seasonal-achievement-evaluator` (nome antigo, não existe mais: asserção vazia) e `kudos` |
| `special-achievements` | layout especial é responsivo e possui cartões, foco e controles legíveis | N-baixo | só CSS (grade, `@media`, `:focus-visible`) |
| `real-achievement-activation` | legado, ranking, Café e Chá permanecem isolados | P + N-baixo (misto) | achievement-feed/)` é visual antigo removido |
| `test-scenarios-stage-1-4-1` | Hall inclui selo e sementes sem criar ambiente separado | N-baixo | selo "Perfil de teste"/classe CSS = aparência; ligação `seedTestPerfis` só afeta perfis fictícios (sem dado de praticante real). O Fluxo B1 confere de quebra o selo e a semeadura |
| `test-scenarios-stage-1-4-1` | não existe integração geral nova com o Criador de Treino | N-baixo | regra de arquitetura (dois `.mjs` não citam `TEST_EXERCICIO_IDS`); nada muda para o usuário |
| `legacy-achievements-cleanup` | sistemas atuais e dados protegidos continuam disponíveis | N-baixo | só confere que 6 identificadores existem no texto concatenado; sumir com eles quebra o typecheck/import |
| `legacy-achievements-visual-removal` | Hall não renderiza emblemas nem feed antigo de conquistas | N-baixo | ausência/presença de textos e classes no TSX |
| `legacy-achievements-visual-removal` | perfil não renderiza Salão, cartões, kudos ou feed antigo | N-baixo | idem (rótulos) |
| `legacy-achievements-visual-removal` | painel do Mestre não oferece aba, concessão ou administração visual do legado | N-baixo | rótulos; a aba de conquistas atual é protegida por `allowedAbaTreinador` (executado em master-achievement-library) |
| `legacy-achievements-visual-removal` | modal de praticante não apresenta contadores ou textos visuais do legado | N-baixo | textos |
| `legacy-achievements-visual-removal` | feed de tarefas continua presente sem se apresentar como conquista | N-baixo | textos/classes |
| `legacy-achievements-visual-removal` | estilos exclusivos do legado saíram e layout restante ocupa a largura | N-baixo | CSS |
| `legacy-achievements-visual-removal` | dados, estado, migração e tipo exclusivos do legado foram removidos | N-baixo | ausência de funções mortas; a chave legada é removida (fluxo A) e bloqueada no backup (backup-export, C) |
| `master-achievement-library` | UI protege campos estruturais, confirma ações sensíveis e não oferece exclusão | N-baixo | rótulos/avisos; a proteção real (protected-field, confirmation-required, sem exclusão) está executada nos testes E acima |
| `practitioner-achievement-gallery` | integração da aba é restrita por modelo técnico e continua disponível ao treinador que abre o perfil controlado | N-baixo | o controlador faz `galeriaConquistasVisible = galeriaConquistasModel.visible`; o que protege dado é o modelo (perfil real não consulta storage nem expõe nada), já executado. Botão aparecer à toa só mostraria a aba vazia |
| `practitioner-achievement-gallery` | descrições e marcos futuros recebem regras maiores e continuam responsivos | N-baixo | CSS |
| `practitioner-achievement-gallery` | interface fornece busca sem acentos, filtros inclusivos, cartões e detalhe acessíveis sem escrita | N-baixo | busca/filtro/aria/Escape no TSX; só leitura, não grava |
| `practitioner-achievement-gallery` | layout móvel mantém tipografia legível, reflow e rolagem normal da página | N-baixo | CSS |
| `practitioner-achievement-gallery` | cartão aberto renderiza listas verticais completas e não limita coleções | N-baixo | TSX/CSS (o modelo com todas as listas já é E: "auditoria catálogo versus Galeria…") |
| `practitioner-achievement-gallery` | todos os cartões nascem recolhidos e busca ou filtros não abrem o primeiro resultado | N-baixo | estado visual `useState(false)` |
| `practitioner-achievement-gallery` | minicartão conquistado mostra somente imagem e data, mantendo nome acessível e diálogo completo | N-baixo | TSX/CSS |
| `practitioner-earned-emblems` | componente é somente leitura, acessível e fecha por X, fora e Escape | N-baixo | aria/teclado no TSX; `window.localStorage` fora do appStorage já é barrado pelo contrato C de cloud-sync |
| `practitioner-earned-emblems` | seção fica abaixo do contador, preserva duas colunas e painel móvel seguro | N-baixo | ordem de elementos + CSS |
| `practitioner-earned-emblems` | estado vazio é discreto e Café ou Chá não são materializados pelo componente | N-baixo | texto do estado vazio; "não materializa" já é E ("itens não conquistados nunca entram na projeção…") |
| `avatar-catalog` | Hall, perfil e Galeria recebem variantes cromáticas sem afetar administrativos ou indisponíveis | N-baixo | aparência (props, CSS, tamanhos); as variáveis cromáticas já são E |
| `assisted-practitioner-access` | componente implementa setas, Enter completo, foco automático e clique | N-alto | 4º dígito digitado envia o PIN: a entrada do Mestre não tem teclado, então F2 digita nos campos e prova o envio; setas/foco ficam sem cobertura |
| `assisted-practitioner-access` | campos e botões compartilham o mesmo estado e um único guard de envio | N-baixo | guarda contra envio duplo e estado compartilhado teclado/campos; efeito no máximo navegação dupla |
| `assisted-practitioner-access` | foco começa no PIN principal, respeita o clique e volta ao campo correto após erro | N-baixo | ordem de foco (acessibilidade) |
| `assisted-practitioner-access` | layout tem foco, desktop e celular | N-baixo | CSS de foco e celular |
| `practitioner-experience-clarity` | execução mantém progresso acessível, ação fixa e estados da 1.8.2B | N-baixo | marcadores de barra de progresso, aria e CSS da execução; bloco/finalizar já são clicados no fluxo de celebração |
| `practitioner-experience-clarity` | perfil oferece próximo treino canônico, matriz, registros e Galeria | N-baixo | textos do perfil (próximo treino, galeria) |
| `practitioner-experience-clarity` | perfil não renderiza resíduo literal entre próximo treino e ciclo | N-baixo | resíduo literal "`n" na tela (aparência); F1 pode conferir de graça |
| `practitioner-experience-clarity` | emblemas recentes limitam três sem alterar interação | N-baixo | emblemas recentes: limite 3, Escape, CSS |
| `practitioner-management-clarity` | card contains every action and no nested interactive button | N-baixo | estrutura do cartão (AST) e botões não aninhados; o handler já recusa PIN de inativo |
| `practitioner-management-clarity` | shared registration modal retains fields in balanced desktop columns and mobile stack | N-baixo | rótulos e CSS do formulário de cadastro |
| `practitioner-management-clarity` | card and search layout wrap inside the card without absolute positioning or horizontal sc… | N-baixo | CSS e rótulos da busca |
| `practitioner-registration` | seletor e áreas administrativas usam a mesma ordenação visual sem mutar perfis | N-baixo | ordem visual das listas; sortPerfisAluno já executado |
| `hall-stage-1-2` | tela de professores expõe quarentena, duas etapas e mantém apresentação humana | N-baixo | rótulos da quarentena de professores; a regra de exclusão (Mestre + quarentena + "excluir") é executada no módulo |
| `hall-ranking-source` | o Hall usa o histórico de treinos e espera ele carregar antes de mostrar números | N-baixo | ranking do Hall lê o histórico e espera carregar: número exibido, nada é gravado; T1–T3 executam o cálculo |
| `master-calendar-consultation` | retorno preserva mês e dia na aba original | N-baixo | "Voltar ao Calendário" fecha a aba |
| `master-panel-visual` | menu lateral de 256 px ao lado do conteúdo e foco visível | N-baixo | CSS 256 px e foco |
| `master-panel-visual` | Acompanhamento conserva a estrutura funcional e amplia textos auxiliares | N-baixo | props e CSS da aba Acompanhamento |
| `annual-frequency` | integração mantém calendário fora do perfil e exportação só no Mestre | N-baixo | exportação: o perfil do aluno nem usa o componente; Acompanhamento já é só do Mestre (F3); resto é CSS |
| `annual-frequency` | calendário do Mestre não possui lançamento manual | N-baixo | ausência de lançamento manual (seria decisão de produto) |
| `annual-frequency` | acessibilidade evita centenas de pontos focáveis | N-baixo | acessibilidade |
| `annual-frequency` | marcação mensal aparece no calendário e na exportação sem mudar os totais | N-baixo (misto) | rótulos de mês/canvas; as 3 asserções de buildFrequenciaAnual ficam |
| `annual-frequency` | colunas do calendário apresentam nomes completos acessíveis | N-baixo | aria-label dos dias da semana |
| `exercise-notes` | catálogo de exercícios não recebe notas | N-baixo | normalizeAdminExercicios mora em normalizadores.ts, que importa sem extensão e o Node não carrega; campo a mais no catálogo não perde dado (notas têm chave própria) |
| `exercise-prescription` | interface expõe lateralidade, modos, prévia e histórico ancorado à direita | N-baixo | rótulos (`Exercício unilateral`, `Faixa de repetições`), chamada de formatPrescricaoExercicio na tela e CSS da faixa de cargas; a formatação já é testada (E) neste arquivo |
| `final-modal-corrections` | modal de substituição usa duas áreas horizontais e empilha sem overflow horizontal | N-baixo | só CSS do modal de substituição |
| `horizontal-load-history` | faixa usa lista filtrada, ordem cronológica, acessibilidade e atualização controlada | N-baixo | ordem de exibição da faixa, aria-label, `tabIndex`, texto `execução anterior mais recente`; a projeção é testada (E) neste arquivo |
| `horizontal-load-history` | cartões exibem rótulo completo em até duas linhas sem cortar data ou carga | N-baixo | CSS e aria-label dos cartões |
| `library-manual-corrections` | validação de prescrição espera blur ou tentativa de salvar | N-baixo | quando a mensagem de validação aparece (blur/salvar) |
| `library-manual-corrections` | visualização traduz a configuração sem enumerar chaves internas | O + N-baixo | fatia entre `workout-preview-blocks` e `editingAdminExercicio &&`; só texto da prévia |
| `load-history` | mantém detalhes recolhidos, acessíveis e sem diagnóstico visual | O + N-baixo | ordem resumo→gráfico→botão, aria-expanded, rótulos e contagem de `setExpansion` |
| `prescription-agility` | alerta seleciona o praticante e leva foco ao construtor | N-baixo | foco/rolagem ao clicar no alerta |
| `prescription-agility` | busca, nível, ordem, nomes longos e estados dos cartões | N-baixo | rótulos e ligação do seletor; prescricaoPickerGroups é testado (E) neste arquivo |
| `prescription-agility` | substituição, progresso e resumo final | N-baixo | textos do resumo final do modal |
| `prescription-agility` | foco e layout adaptado | N-baixo | só CSS |
| `source-load-removal` | interface não cria, propaga ou visualiza carga estruturada no modelo | N-baixo | texto da tela/catálogo inicial (dados-iniciais.ts não carrega no Node). O que é dado já está protegido: salvar/duplicar/snapshot tiram a carga de origem (source-load-removal › salvar e duplicar um modelo legado não reintroduz nem propaga carga de origem; › nova prescrição recebe snapshot sem carga de origem e mantém IDs e observações) |
| `workout-history-clarity` | componente cobre recolhimento, acessibilidade e vazios | N-baixo | textos e aria do componente HistoricoTreinosAlunos.tsx (o botão excluir só é procurado por texto) |
| `workout-history-clarity` | cabeçalho expõe estados e indicadores | N-baixo | rótulos do cabeçalho |
| `workout-history-clarity` | layout 390 px não cria rolagem interna | N-baixo | só CSS |
| `workout-history-clarity` | integração compartilha a aba normal e assistida | N-baixo | presença de nomes no texto |
| `workout-library-edit-preview` | Visualizar abre o treino escolhido em diálogo somente leitura e fecha pelas três formas | N-baixo | diálogo Visualizar (somente leitura), rótulos e CSS |
| `corrections-13-15` | Treino de hoje oculta a apresentação prescrita sem apagar o dado do modelo e criador | N-baixo | ausência de `CARGA PRESCRITA`/classe/CSS; a última asserção confere a própria fixture |

## Verificação final (saída real, 14/12 02:02–02:12)

```
typecheck rc=0
lint rc=0        (0 erros, 0 avisos)
build rc=0       Validated Sites artifact: ESM Worker default.fetch and hosting manifest are present.
test:all rc=0 427s
ℹ tests 1135
ℹ pass 1132
ℹ fail 0
ℹ skipped 1
ℹ todo 2
build:pages rc=0
404==index OK    (dist/client/404.html idêntico a index.html)
build rc=0       (refeito depois do build:pages)
git status: limpo
```

## Calibração

Código M-20261214-02 · classe sessao-longa-alto · projeto Plataforma de treinos.

- **Motor:** pedido Opus 5.5 · Alto. Rodou Opus 5.5 (`claude-opus-5-5`) em todas as partes; potência não verificável daqui. Os agentes dos 6 grupos da Parte 2 rodaram no mesmo modelo. Sem troca de modelo.
- **Tempo** (estimado pelos horários dos commits e logs):
  - código ~3 h 30, verificação ~4 h;
  - a verificação pesou: suíte de 4 a 9 min por commit, 3 execuções de cada teste novo, cerca de 174 mutações, 40 + 40 + 24 execuções do teste instável.
- **Voltas:**
  - integração refeita com a máquina livre, porque a suíte com 6 agentes juntos falhava por infraestrutura;
  - prova do `exitSession()` refeita com a máquina livre;
  - instabilidade refeita com a máquina livre;
  - três tentativas de reproduzir o XP errado (fuso, processador lento, carga real), a última com sucesso.
- **Erros de julgamento, quem pegou:**
  1. O grupo de backup apagou como "risco baixo" a checagem dos botões Voltar. Era regressão real. O coordenador (eu) pegou; virou passo de navegador com prova por mutação.
  2. O grupo de backup deixou `pretest:all` apontando para um arquivo apagado, e a suíte não começava. Pego pelo coordenador ao rodar a suíte.
  3. A 1ª rodada de instabilidade foi feita com a máquina sobrecarregada, o que distorceu a comparação (60% × 30%). Pego pelo coordenador e refeita com a máquina livre.
- **Erros de ferramenta:**
  - `workerd` "Network connection lost" e o Vite sem subir sob carga: infraestrutura, não código;
  - `git worktree remove` falhou por caminho longo: apagado com `rd \\?\…`;
  - `sed -i` trocou o fim de linha CRLF por LF no `CLAUDE.md`: sem efeito, o git guarda LF.
- **Decisões fora do pedido (conservadoras):**
  - nenhuma exportação removida;
  - o teste instável não foi alterado, nem com a correção do teste que está em `INSTABILIDADE.md`;
  - branches locais `lt-G*` mantidas;
  - `pretest:all` removido, porque estava quebrado.

```
data,codigo,projeto,classe,pedido,rodou,potencia_vista,tempo_codigo_min,tempo_verificacao_min,voltas,erros_julgamento,erros_ferramenta,veredito
2026-12-14,M-20261214-02,Plataforma de treinos,sessao-longa-alto,Opus 5.5 · Alto,Opus 5.5,NÃO VERIFICADO,210,240,4,3,3,suficiente
```

Motor que rodou: Opus 5.5 (claude-opus-5-5) · potência [NÃO VERIFICADO] (pedido: Opus 5.5 · Alto; igual) — suficiente

> **Nota posterior (14/12/2026, bloco 5):** os 5 testes vazios e o teste instável da celebração foram tratados em
> `docs/correcoes-bugs-e-testes/RELATORIO.md`. O teste da celebração agora espera condições (nunca pausa fixa), e a causa do
> "+6.900 XP" foi corrigida no app (concluir o treino espera a hidratação das conquistas antigas).

