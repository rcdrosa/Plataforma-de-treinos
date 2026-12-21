# Relatório do lote modo-base-real

Branch `modo-base-real` (a partir da main no commit 3984c18). **Nada foi aplicado no Supabase, nenhum SQL, nenhum dado real tocado.** A suíte usa só dados de demonstração e a nuvem falsa. Provas do item 3: `docs/base-real/PROVAS.md`. Procedimento de zerar: `docs/base-real/ZERAR-A-BASE.md`.

## Item 1 — parar de recriar dado de teste
**1.1 Levantamento (antes de mexer; linhas do commit 3984c18):**
- `src/funcionalidades/gamificacao/cenarios-teste.mjs:33-34,36` `seedTestPerfis`, `seedTestTreinos`, `seedTestPlanosCiclo` (alunos «Teste Inicial/Avançado», 2 treinos de teste, planos; XP do «Teste Avançado»).
- `src/app/hooks/use-app-controller.tsx` ~347 `hydrateAndSeedCatalogoExercicios` (8 exercícios de teste); ~626-640 lista de alunos (`defaultPerfisAluno`, adições Beatriz/Davi, `migrateDemoPerfilPins`, `seedTestPerfis`); ~696 e ~709 biblioteca (`seedTestTreinos`, `defaultBibliotecaTreinos`); ~760-835 planos (Ana, Carlos, Luiza, Marcos, Beatriz, Davi, `seedTestPlanosCiclo`); ~907-971 frequência e histórico de demonstração; ~845 cargas vazias gravadas.
- `src/compartilhado/armazenamento/dados-iniciais.ts` (6 alunos, 6 exercícios, 4 treinos, marcadores `terra-demo-*`).
- `src/funcionalidades/treinadores/perfis-treinador.mjs:7,33` `initialPerfisTreinador` («counselor-initial», «Treinadora») como padrão.
- `src/funcionalidades/exercicios/biblioteca-exercicios.mjs:24,30` `seedInitialTestExercicios`.
**1.2 Feito:** o app com armazenamento e nuvem vazios abre com **nenhum aluno, treino, exercício, conquista concedida e treinador**, só o cartão do administrador (PIN 0000 e troca obrigatória intactos). **Removi o treinador inicial `counselor-initial`** (não é o administrador). As funções `seedTest*` continuam existindo como funções puras com seus testes, mas o app não as chama; o modelo `initialPerfisTreinador` ficou só para testes e tipo.
**1.3 Não apaga dado existente:** a abertura só regrava o que já estava guardado (alunos, planos, frequência, histórico); os marcadores `terra-demo-*` não são mais criados nem exigidos. Provado: o teste «depois de passar pelas abas…» e as suítes de dados antigos continuam verdes. (Teste dedicado «dados antigos continuam lidos» como teste novo próprio: **não escrevi**; a cobertura vem dos testes existentes de normalização e do `navegador-dados-locais`.)
**1.4 Estado vazio:** escolha de perfil, Acompanhamento, Alunos, Treinos e Exercícios mostram frase com o próximo passo. Descoberta: sem nenhum treino a tela do aluno quebrava (`removeTreinoSourceCargas(undefined)`); corrigi com `TREINO_NENHUM`. Nada exigiu catálogo de exercícios não vazio.
**1.5 Teste** `tests/navegador-base-vazia.test.mjs` (nuvem falsa vazia, abas do administrador, recarregar, console sem erro). **Falha antes:** mostrou os 6 alunos + 2 de teste. **Depois:** 4/4. Também 6.1 (veja abaixo).
Custo: 8 testes de navegador (5 arquivos) dependiam da semeadura e foram ajustados para semear o próprio dado (`tests/helpers/semente-teste.mjs`), sem afrouxar asserção.

## Item 2 — poder apagar tudo
**2.1** Fim do treino «essencial» (`archiveTreino` sem o parâmetro; exclusão de vez só pede «excluir»; registros antigos com `essential:true` são ignorados). Teste novo falhou antes (`applied false`) e passa. **2.2** «Apagar sem deixar registro» (menu ⋯, só administrador, só aluno sem treino concluído, frase «apagar sem registro», trava síncrona): `apagar-aluno-sem-registro.mjs`, 4 testes de regra (aluno sem histórico apagado por inteiro; com histórico recusado e «Excluir de vez» inalterado). Recusa se o aluno tem reconhecimento especial (IndexedDB). **Não testado por clique no navegador.**
**2.3 O que ainda NÃO dá, só pela tela:** (a) excluir treino de vez deixa o retrato em «Treinos arquivados»; por isso os exercícios que ele usava continuam «em uso» e **não podem ser excluídos** (comprovado por script: referências = «Treinos arquivados»); decisão pendente (custo baixo: apagar o retrato na exclusão de vez, mas hoje o teste protege o oposto). (b) Aluno com histórico real nunca some do histórico (regra do Ricardo: fica «Aluno removido NNN»; os registros mantêm os exercícios em uso). (c) Reconhecimentos especiais concedidos precisam ser retirados antes. Em ordem, para base de demonstração (sem histórico): apagar sem registro os alunos → excluir treinos → aposentar/excluir exercícios funcionaria se não fosse (a).

## Item 3 — marcador «base zerada» (ALTO)
Feito: documento `terra-base-zerada-v1` (só leitura, 3 travas), `terra-base-epoca-vista-v1` e `terra-descartado-<época>-v1` («exclude»), tratamento no começo da carga antes de qualquer envio, na carga em sessão aberta e no envio, cópia conferida antes de apagar, aviso até «Entendi» (`CloudGate.tsx`), versão do formato 2 → 3. 22 testes; mutações e revisor em `PROVAS.md`. **Portão de versão (3.5):** já existia (F2); cobre abas/versões 2 conforme `ZERAR-A-BASE.md`; não cobre versões anteriores à F2. **Pendente (custo baixo):** o «Enviar os dados deste computador» (envio inicial) não confere a época.
Decisão minha: ordem do procedimento = congelar (versão mínima 99) → apagar+marcar numa transação → descongelar (3); justificativa em `ZERAR-A-BASE.md`.

## Item 4 — cargos
Feito por subagente + minha conferência de testes: administrador, treinador, aluno em todo texto visível fora do Kids; mapa de exibição em `src/compartilhado/utilitarios/rotulos-exibicao.mjs` (`CARGOS_EXIBICAO`); `docs/VOCABULARIO.md` (seção do lote) e `docs/TELAS.md`. Decisões fora do pedido: o cartão do administrador agora tem nome/cargo «Administrador» direto no código (não é dado gravado, id `guild-master` igual); a busca da escolha de perfil acha também pelo cargo exibido. Sobras visíveis fora do Kids: nenhuma. **Kids** (não mudado): `KidsJogo.tsx:232,252` «+ Adicionar praticante»; `AreaZoom.tsx:174` e `temporada-1.mjs:133` «professor»; «Professor Terra» é personagem (sugestão: manter).

## Item 5 — versão do app no relato
`vite.config.ts` define `NEXT_PUBLIC_TERRA_VERSAO` = versão do package.json + hash curto do git quando há git (dev, Pages e testes). **Falha antes** (com a variável vazia): «o relato leva a versão do app». **Depois:** 2/2. Sem mudar a tabela; sem SQL novo. A regra de trocar e-mail por «[e-mail removido]» continua (teste existente).

## Item 6
6.1 chave duplicada na aba Exercícios (`exercicioFormResetKey` em dois irmãos) corrigida; provado no teste do item 1.5 (falhou com «same key», passa). 6.2 aba no endereço (`enderecoComAba`; testes de regra 5/5 e de navegador, F5 mantém a aba). 6.3 cabeçalhos «Biblioteca» e «Gestão» escondidos quando vazios; treino sem criador = «criado pelo administrador». 6.4 plural (`contar()`; cartões da biblioteca, prescrição, janelas); o teste de navegador achou um segundo cartão que eu tinha perdido e foi corrigido.
**6.5 (só relatório, nada corrigido):** D4 botão «Registrar erro» é fixo no canto (`RelatarErro.tsx`, `position: fixed`), ainda cobre controles; D5 «Encerrar ou abandonar» é botão `primary` grande (`AbaTreinoAluno.tsx:64`) e «Concluir bloco» é botão simples (:76): igual a antes; D6 perfil abre em aba nova (E1), sem mudança; D3 «Classe *» obrigatória no cadastro (`NewAlunoModal.tsx:40`); D7 PIN guardado em texto simples (campo `pin`, com «mostrar»); D2 vocabulário de jogo (Forja, Escudeiro, marcos…) como estava.

## Verificação (saídas em %TEMP%\fech do notebook; nada no repositório)
typecheck 0 erros; lint 0; build ok; **suíte completa `test:all`: 1452 testes, 1450 passaram, 1 falhou, 1 pulado.** A falha era o meu teste novo (`navegador-painel-abas`, 6.3/6.4), corrigido e rodado sozinho: 2/2. A suíte completa **não foi repetida inteira depois** desse conserto (mudou só 1 componente e 1 teste). As falhas «conhecidas sem build» (html-renderizado, titulo-pagina, kids-arquivos-fora-do-site) passaram porque o build rodou antes.
**Telas novas/alteradas (fechamento 2): NÃO VERIFICADAS NA TELA** com olho humano nem captura; só pelo navegador sem janela (DOM e texto) nos testes. «Apagar sem deixar registro» sem teste de clique; aviso «Entendi» só no motor e no componente, sem teste de navegador.

## Dado real × demonstração
Tudo demonstração e nuvem falsa. Nada de Supabase real, `smoke:nuvem` não rodado, nenhum SQL.

## Decisões minhas e erros
Treinador inicial removido (1.2); cópia sempre com o valor atual + `earlier` (revisor); marcador ilegível bloqueia; `package.json` ganhou `test:arquivo`; editei alguns arquivos de teste por script (conferido com `git diff --stat`).

Motor que rodou: Sonnet 5.5 · potência: [NÃO VERIFICADO] (pedido: Opus 5.5 · Alto; diferente) — suficiente
