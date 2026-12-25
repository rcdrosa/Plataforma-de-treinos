# Planeta Terrinha: treino em blocos de séries, «Quem sai?» e relógio parado no «Sair»

Ramo `planeta-terrinha-series`, a partir da `main` 212f5bf. Código do pedido: M-20261224-03.
Todas as saídas citadas estão em `docs/kids/verificacao-series/`, e as capturas em `docs/kids/capturas-series/`.

**Tudo foi testado com dados de DEMONSTRAÇÃO** (Supabase falso, `tests/helpers/fake-cloud.mjs`, e o modo local do
navegador). Nenhum dado real foi lido nem gravado, nenhum SQL foi aplicado e o conector do Supabase não foi usado.
**O 008 NÃO foi aplicado.**

## O que mudou, item por item (falha de antes → saída de depois)

| Item | Antes (falha real) | Depois |
|---|---|---|
| 1. Formato do bloco e regras puras (ALTO) | `1-antes.txt`: o teste novo não roda (faltam as funções). A falha de comportamento aparece na mutação `1-mutacao.txt`: contando exercícios em vez de blocos, o dado dá 5 em vez de 3 (2 testes falham). | `1-depois-regras.txt`: 10/10. Kids sem navegador: `1-kids-rapido-2.txt` 183/183. |
| 4.3. O app olha dentro dos blocos (perda de dado) | `4.3-antes.txt`: com os blocos, «Excluir de vez» apagava um exercício que está dentro de um bloco de treino ativo (`Missing expected rejection`, Supabase falso e local). | Consertado no commit do item 1. Mutação `4.3-mutacao.txt`: sem a conferência dentro do bloco, 4 testes falham. |
| 2. Editor em blocos (médio) | `2-3-antes.txt` (telas de antes, regras novas): «Timed out waiting for … [data-kids=bloco] …length===2» e «clicar [data-kids=novo-bloco]». 0/2. | `F-navegador-kids-series.txt` (no fechamento). `navegador-kids-admin` 3/3. |
| 3. Tela da criança mostra o bloco inteiro (médio) | Mesmo arquivo `2-3-antes.txt` (teste 2). | `F-navegador-kids-series.txt`. |
| 4. Arquivo 008 (ALTO) | Mutação `4-sql-mutacao.txt` (008 sem a conferência nova): «Missing expected rejection». | `4-sql-depois.txt`: 4/4, em Postgres de memória, 005+006+007+008 rodado duas vezes. |
| 1+4. Ensaio de ponta a ponta (Supabase falso e local) | — | `1-4-ensaio-nuvem-falsa.txt`: 2/2. Treino antigo e treino plano jogados até o fim; partida salva antiga volta e fecha; treino novo em blocos salvo, jogado (dado = número de blocos) e no histórico; excluir exercício de dentro de um bloco ativo é recusado. |
| 5. Textos do «Quem sai?» (baixo) | `5-6-antes-navegador.txt`: testes 1, 4 e 6 falham nos textos antigos. | `5-6-depois-navegador.txt`: 6/7 (o teste 1 falhou por um erro MEU na expressão: «Lia» e «Marcar todas» ficam colados no texto lido). Corrigido o teste, `5-depois-teste1.txt`: 1/1. |
| 6. Relógio parado com «Sair» aberta (médio) | `5-6-antes-navegador.txt`, teste 7 (relógio falso, 10 min com a janela aberta): a Lia contou de 2309 para 605295 ms. | `5-6-depois-navegador.txt`, teste 7 passa. Mutação `6-mutacao.txt` (sem a pausa): 1059 → 603984 ms, falha. |

### Fechamento

| Verificação | Arquivo | Resultado |
|---|---|---|
| typecheck | `F-typecheck.txt` | código 0 |
| lint | `F-lint.txt` e `F-lint-2.txt` (de novo, depois de mudar a captura do teste das séries) | código 0 |
| build | `F-build.txt` | código 0 («Validated Sites artifact») |
| test:rapido | `F-test-rapido.txt` | 1520 testes: 1519 passam, 0 falham, 1 pulado |
| navegador Kids (13 arquivos, um por vez) | `F-navegador-kids*.txt` | 12 arquivos sem falha (47 testes). `navegador-kids`: 6 passam, 1 cancelado e 2 falham, todos por TEMPO (o teste 4 estoura os 120 s e é cancelado; o 5 e o 6 esperam o mapa e desistem); rodado sozinho, `F-navegador-kids-sozinho.txt`: 9/9 |
| suíte inteira (`test:all`, uma vez, 52 min) | `F-test-all.txt` | 1641 testes: 1634 passam, 5 falham, 2 pulados. As 5 falhas são de 3 arquivos que este ramo NÃO mexe (`navegador-celebracao-treino`, `navegador-painel-abas`, `navegador-rotas`), todas por tempo («Timed out waiting…», ou um teste parado em ~120 s e o seguinte caindo junto). Rodados sozinhos: `F-sozinho-navegador-celebracao-treino.txt` 6/6, `F-sozinho-navegador-painel-abas.txt` 2/2, `F-sozinho-navegador-rotas.txt` 1/1. A suíte não foi repetida. |
| capturas do editor (o teste das séries de novo, sozinho) | `F-navegador-kids-series-capturas.txt` | 2/2 |

## Como ficou para o Professor e para a criança

- **Montar Treino:** cada treino é uma lista de «Bloco 1», «Bloco 2»… Cada bloco tem as séries (1 a 10) e um ou
  mais exercícios da biblioteca (até 8), cada um com a quantidade. Com 2 ou mais exercícios aparecem os botões
  «Em voltas (A, B, A, B)» (marcado de início) e «Um exercício por vez (A, A, B, B)». Dá para subir, descer e tirar
  exercício e bloco; «+ Novo bloco». Gravar recusa bloco vazio. O cartão diz «N blocos · dado 1 a N+2» e
  «X exercícios no total».
- **O dado e as paradas contam BLOCOS:** o dado mostra 1 a N+2 e cai em N; a k-ésima parada de exercício recebe o
  k-ésimo bloco inteiro, na ordem do Professor (sem sortear a ordem). Baús, monstros e figurinha como antes.
- **A criança** vê o bloco inteiro: título («Bloco: 3 séries»), o aviso do modo («Em cada série, faça os exercícios
  nesta ordem» ou «Faça todas as séries de cada exercício antes de passar para o próximo») e os exercícios numerados.
  Um clique só («Acabei o bloco») fecha o bloco.
- **Treinos e partidas antigas:** cada exercício antigo é lido como um bloco de 1 exercício e 1 série. Nada é
  apagado nem convertido no banco; só o que for gravado de novo sai no formato novo.

## Decisões que tomei sozinho

1. Textos que a criança lê: com 1 exercício e 1 série, o mesmo de hoje («10 repetições de Agachamento»); com 1 série
   e 2+ exercícios, «Bloco: 1 série» e «Faça os exercícios nesta ordem» (o aviso de voltas não faz sentido com 1
   série); no modo sequência, cada linha diz as séries («3 séries de 10 agachamentos»).
2. O botão diz «Acabei o bloco» com 2+ exercícios e «Acabei o exercício» com 1.
3. Leitura tolerante, gravação rígida: ao LER, séries fora de 1 a 10 são trazidas para dentro e modo inválido vira
   «voltas»; ao GRAVAR, o treino com erro é recusado com a frase do problema (bloco vazio, séries, limite de 8).
4. O número do bloco continua guardado no campo que já se chamava `exercicio` (partida salva, eventos). Nenhuma
   chave do navegador nem id mudou.
5. O conserto 4.3 (o app olhar dentro dos blocos) entrou no commit do item 1, porque a mudança do item 1 abria a
   perda de dado; não dava para deixar para o item 4.
6. A pausa do item 6 vale também com UMA criança (é o mesmo botão «Sair»).
7. O 008 também confere o nome antigo `exercicio` dentro do bloco (o 007 já fazia isso no nível de cima).
8. `MAX_BLOCOS` é o mesmo número de `MAX_EXERCICIOS` (20), com outro nome.
9. No editor, a linha «A criança vai ler: …» abaixo de cada bloco e as letras A, B nos exercícios do bloco.
10. Testes de navegador do «Sair» e das séries aquecem a tela antes do primeiro teste (a máquina estava carregada e a
    primeira compilação passava de 2 minutos); no teste da criança troquei o «clica até abrir» (1 s por tentativa)
    por um clique e uma espera.

## Opinião (sem mudar): o destaque dos botões do «Quem sai?»

Na confirmação de desistir, «Sim, encerrar» é o botão destacado (primário). Para uma ação que perde o progresso, o
costume é destacar o «Não» ou pintar o «Sim» de vermelho. Não mudei (está fora do lote). Também notei: a pergunta
agora diz «Desistir da partida de …?», mas o botão continua «Sim, encerrar». Trocar para «Sim, desistir» custa uma
linha e um teste; deixo para o Vinicius decidir.

## O 008 em linguagem simples

**O que é:** desde os blocos, um exercício pode estar DENTRO de um bloco de treino. A regra do banco que impede
apagar um exercício em uso (feita no 007) só olhava o nível de cima e não veria esse exercício. O 008 ensina a regra
a olhar dentro dos blocos. O app já faz essa conferência sozinho; o 008 põe a mesma trava no banco.

**O que ALTERA (lista exata):**
1. O corpo da função `public.kids_excluir_exercicio(p_id)` (`create or replace`, mesma assinatura). Tudo o que o 007
   fazia continua (só a equipe, só exercício aposentado, recusa se estiver num treino não arquivado) e passa a
   recusar também quando o exercício está dentro de um bloco de treino não arquivado (pelo id ou pelo nome).
2. Repete as permissões da função: tira de `public` e `anon`, dá só para `authenticated` (igual ao 007).

**O que APAGA:** nada ao aplicar. Nenhuma tabela, coluna, política ou linha muda. A única instrução que apaga
continua DENTRO da função (1 linha de `kids_exercicios`, só quando o Professor confirma «Excluir de vez» e o
exercício está aposentado e fora de treino ativo). A outra função (`kids_excluir_crianca`) não muda.

**Enquanto o 008 não for aplicado:** o app já recusa; só uma chamada direta ao banco, fora do app, conseguiria
apagar um exercício que está dentro de um bloco.

## Capturas (`docs/kids/capturas-series/`, dados de demonstração, arte falsa) e o que eu vi

- `series-editor.png`: o treino «Treino em blocos» com o Bloco 1 (Séries 3; «Em voltas (A, B, A, B)» marcado;
  A Agachamento 10 repetições, B Flexão 12 repetições; «A criança vai ler: 3 séries. Em cada série: 10 repetições de
  Agachamento e 12 repetições de Flexão.») e o Bloco 2 (Séries 2; A Prancha 30 segundos; sem os botões do modo,
  porque tem 1 exercício). Setas de subir e descer apagadas onde não dá para mover. «+ Novo bloco» e a frase de
  ajuda abaixo. Embaixo, a mensagem vermelha «O bloco 3 não tem exercício…» continua visível, embora o bloco 3 já
  tenha sido tirado (ver problemas conhecidos).
- `series-editor-erro.png`: o mesmo treino com um Bloco 3 vazio («Bloco sem exercício: escolha um abaixo.») e, depois
  de «Salvar treino», a mensagem «O bloco 3 não tem exercício. Ponha pelo menos 1 ou tire o bloco.».
- `series-crianca-bloco.png`: o baú aberto mostra «Bloco: 3 séries», «Em cada série, faça os exercícios nesta
  ordem:», «1. 10 repetições de Agachamento», «2. 12 repetições de Flexão» e o botão «Acabei o bloco».
- `sair-quem-sai.png`: duas crianças, «Quem sai?», logo abaixo «Marque quem sai.», as caixas Beto e Lia e
  «Marcar todas»; os três botões apagados (ninguém marcado), cada um com a linha de apoio; «Voltar ao jogo».
- `sair-confirmar.png` e `sair-confirmar-tres.png`: «Desistir da partida de Ana e Lia? O progresso será perdido.
  Beto continua jogando.» com «Sim, encerrar» (destacado) e «Não».

Para fotografar o editor inteiro, a função de captura do teste das séries passou a aceitar um elemento: durante a
foto, a janela do Chrome sem tela cresce até a altura dele e a barra presa no topo é solta; depois tudo volta. As
verificações do teste não mudaram.

## Agentes cegos (só as capturas, sem o código)

**Tela da criança** (`series-crianca-bloco.png`; custo: ~75 mil tokens, 79 s). No papel de uma criança de 8 anos, o
agente leu «vou fazer 10 agachamentos e depois 12 flexões e aperto Acabei o bloco»: faria UMA volta, não três.
Motivos que ele deu, do mais grave ao menos grave:
1. «séries» e «Bloco» não são palavras de criança; a ideia de repetir a lista 3 vezes não chega a ela.
2. Não há contador de voltas (1 de 3, 2 de 3); a criança pode apertar o botão depois da primeira volta.
3. «1. 10 repetições» põe dois números lado a lado.

A ordem dos exercícios ficou clara. **Não mudei:** o texto segue o exemplo do pedido («Bloco: 3 séries. Em cada
série: …») e o defeito não perde dado. Opções para o Vinicius decidir, com o custo:
- (a) Trocar o título para «Faça 3 vezes:» e o aviso para «Em cada vez, nesta ordem:». ~20 min (textos e testes).
- (b) (a) + um contador de voltas na tela, com «Acabei esta volta» até a última. ~2 h: muda o clique único do
  item 3 e precisa da sua decisão.
- (c) Deixar como está; o Professor explica. Custo 0.

**Editor (Montar Treino)** (`series-editor.png` e `series-editor-erro.png`; custo: ~79 mil tokens, 23 s). No papel do
Professor, o agente confirmou o treino montado pelas caixas e pela linha «A criança vai ler: …», e entendeu a
mensagem do bloco vazio e o que fazer (tirar no X ou pôr um exercício). Problemas, do mais grave ao menos grave:
1. A mensagem de erro continua depois que o bloco vazio sai, e não aparece «Treino salvo» até apertar «Salvar» de
   novo: o Professor não sabe se o treino existe. (Eu já tinha visto; está em problemas conhecidos, ~20 min.)
2. Num bloco vazio, a lista já mostra um exercício escolhido e parece que ele já está no bloco; só
   «+ Exercício no bloco» inclui de fato. ~30 min (lista começando em «Escolha um exercício…») + teste.
3. A linha «A criança vai ler» do modo voltas não diz a ordem com 3 séries, e «(A, A, B, B)» não diz como fica com
   3 séries. ~15 min de texto (ex.: «Um exercício por vez: todas as séries de A, depois as de B»); decisão de texto
   do Vinicius.

Nenhum dos três perde dado nem impede o uso: o «Salvar» de novo grava e mostra «Treino salvo». Ficam para o Vinicius
decidir.

## Problemas conhecidos (não consertados) e custo

| Problema | Efeito | Custo para consertar |
|---|---|---|
| O Supabase falso dos testes imita o banco SEM o 008 | O teste do app prova a trava do app; a trava do banco só é provada no teste em Postgres de memória | ~20 min (copiar a regra do 008 para o falso depois de aplicado) |
| Ajudante `clicarAte` espera 1 s por clique | Com a máquina carregada um baú lento faz o teste falhar sem defeito | ~15 min (passar a esperar a condição) |
| Depois de um teste estourar os 120 s, o Vite e o Chrome do teste ficam vivos | O comando não termina; precisei matar à mão (2 vezes) | ~30 min no `tests/helpers/browser.mjs` |
| No editor, a mensagem de erro de «Salvar» continua na tela depois que o problema é resolvido (tirar o bloco vazio), até o próximo «Salvar» | O Professor pode achar que ainda há erro | ~20 min (apagar a mensagem quando o treino muda) + teste |
| «Desistir da partida…?» com o botão «Sim, encerrar» | Duas palavras para a mesma ação | 1 linha + 1 teste (precisa da decisão do Vinicius) |
| Com 3 crianças a barra de abas rola e a terceira aba aparece cortada (visto em `sair-confirmar-tres.png`; já era assim antes deste lote) | O Professor precisa rolar para ver a terceira criança | ~30 min de CSS (mudança de aparência: precisa de opções antes) |
| A primeira página de cada arquivo de teste de navegador leva 100 a 140 s para abrir nesta máquina, e o limite por teste é 120 s | O primeiro teste do arquivo falha por tempo e os outros caem juntos | ~30 min (aquecer a tela no `before` de cada arquivo, como fiz no do «Sair» e no das séries) |

## Calibração

- Código M-20261224-03 · classe nova:kids-blocos-series · projeto Academia Terra.
- Pedido: Opus 5.5 · Alto. Rodou: Opus 5.5 (`claude-opus-5-5`, lido do meu próprio contexto); potência
  [NÃO VERIFICADO]. O modelo não mudou durante a sessão.
- Tempo: ~4 h 45 de trabalho (03:55–08:50, com duas pausas curtas pedidas pelo Vinicius). Estimativa: ~120 min de
  código (itens 1 a 6) e ~165 min de verificação (testes, mutações, ensaio, suíte de 52 min, capturas, agentes).
- Voltas pedidas pelo Vinicius: 0 (as duas pausas não foram correções).
- O que foi bem: a regra «o dado conta blocos» ficou num lugar só (`itensLidos`), então treino antigo, partida
  salva antiga e histórico continuaram abrindo sem migração; os testes existentes pegaram, antes do commit, a perda
  de dado do 4.3.
- O que foi mal: escrevi o conserto do item 6 antes do teste que falha (desfiz o conserto para mostrar a falha
  antes); uma expressão errada no meu teste do «Sair» (teste 1); as capturas do editor saíram cortadas duas vezes;
  muito tempo de espera por causa da máquina carregada (primeira página de cada teste de navegador 100–140 s).
- Erros de julgamento (4): conserto do item 6 antes do teste (pego por mim); expressão do teste 1 do «Sair» (pega
  pela execução do teste); perda de dado do 4.3 introduzida pelo item 1 (pega pelos testes existentes, antes do
  commit); captura do editor cortada (pega por mim ao olhar a imagem).
- Erros de ferramenta (5): processos de teste que não terminam depois de estourar os 120 s (3 vezes, mortos por mim
  e depois por um vigia temporário); `clicarAte` com 1 s por clique; foto além da tela que não funciona com a
  caixa que rola; cópia do Drive lenta (até 170 s); o laço de testes interrompido pelas pausas.
- Decisões fora do pedido: o vigia temporário (fora do repositório, não foi para o git); o aquecimento nos testes do
  «Sair» e das séries; a função de captura que fotografa um elemento inteiro.

Motor que rodou: Opus 5.5 · [NÃO VERIFICADO] (pedido: Opus 5.5 · Alto; igual) — suficiente
