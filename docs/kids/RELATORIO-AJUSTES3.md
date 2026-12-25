# Planeta Terrinha: «Circo dos 5 ajustes» (ramo planeta-terrinha-ajustes-3)

Pedido M-20261225-01, de 25/12/2026, com os cinco retoques decididos pelo Vinicius. O ramo parte da main 6abdb53 (PR 29 já dentro). Neste lote não houve SQL, conector do Supabase nem migração. Saídas completas em `docs/kids/verificacao-ajustes3/`; capturas em `docs/kids/capturas-ajustes3/`.

## Por item: a falha antes e a saída depois

| Item | Antes (falha real) | Depois |
|---|---|---|
| 1. Contador de voltas (risco médio-alto) | `item1-antes.txt`: `avancarPasso` não existe. `navegador-antes.txt`: a tela mostrava «Bloco: 3 séries» (o teste esperava «Volta 1 de 3»). | `kids-voltas` 11/11 · `kids-voltas-ensaio` 4/4 · navegador-kids-voltas teste 2: 2/2 (`fechamento-5-navegador-voltas.txt`) |
| 1. Mutações | «o último passo nunca conclui»: 5 falhas (`item1-mutacao-ultimo-nao-conclui.txt`). «conclui já no 1º»: 3 falhas (`item1-mutacao-conclui-no-primeiro.txt`). | Desfeitas; o arquivo voltou idêntico (`cmp`) e 11/11 passam. |
| 2. O aviso vermelho some (baixo) | No código antigo, o teste do editor parou antes, no item 3. Por isso houve uma mutação própria: com `limparErro` vazio, deu «Timed out waiting for … gravacao-treino … ===null» (`item2-mutacao-aviso-nao-some.txt`). | navegador-kids-voltas teste 1: 2/2 no laço; depois da correção do cinza, 1/1 (`item3-cinza-depois.txt`) |
| 3. «Escolha um exercício…» (baixo) | `navegador-antes.txt`: a caixa começava em `Agachamento (repetições)`. Depois, `item3-cinza-antes.txt`: com o CSS do 1º commit a caixa NÃO ficava cinza (`cinza: false`), porque a regra `.kj-admin select` vencia a classe nova. | O mesmo teste 1, que agora confere a cor calculada, não só a classe: 1/1 (`item3-cinza-depois.txt`). |
| 4. Exemplo dos modos (baixo) | `item4-antes.txt`: `exemploDosModos` não existe. | `kids-exemplo-modos` 6/6 e o teste 1 de navegador. |
| 5. «Sim, desistir» sem destaque (baixo) | `navegador-antes.txt`, testes 1 e 2 do Sair: `[ 'Sim, encerrar', true ]` (tinha o destaque `kj-ad-pri`). | navegador-kids-sair: 7/7 (`fechamento-5-navegador-sair.txt`) |

### Como ficou

- **Item 1.**
  - Com 1 série, a tela fica como antes.
  - Com 2 ou mais séries, em voltas, a criança vê «Volta 1 de 3», o aviso «Faça os exercícios nesta ordem:» e a lista do bloco. O botão diz «Acabei a volta».
  - Um exercício por vez: a lista do bloco, com o exercício da vez em destaque (negrito e fundo amarelo claro). O título é «Agachamento: vez 1 de 3» e o botão diz «Acabei esta vez».
  - Em qualquer modo, só o último passo mostra «Acabei o bloco» e conclui a parada, pelo mesmo caminho de antes.
  - **Onde o passo fica gravado.** O passo vai em `encontro.passo` e segue o mesmo caminho do resto do encontro: a partida salva e o `terra-kids-jogo-v1`. Se o campo faltar ou vier inválido, a tela abre no passo 0. **`PARTIDA_VERSAO` não mudou**, porque o leitor aceita o campo ausente.
  - **Registro da sessão.** Não há evento por volta: o registro continua contando 1 por bloco.
  - **Toque duplo.** Os toques passam pela trava de 400 ms que o monstro já usava, agora também no baú. Assim, um toque duplo em «Acabei a volta» não pula a volta seguinte nem conclui o bloco.
- **Item 2.** Toda mudança do rascunho limpa só o estado de erro: nome, séries, quantidade, modo, pôr, tirar ou mover exercício ou bloco, névoa, outro treino ou «+ Novo treino». O «Salvo» e o «Salvando…» ficam. O aviso não some sozinho com o tempo; o teste espera 4 s e confere.
- **Item 3.** A caixa começa em «Escolha um exercício…», em cinza, e o botão fica desligado até a escolha. Depois de pôr um exercício, a caixa volta para «Escolha um exercício…».
- **Item 4.**
  - O exemplo usa os exercícios do próprio bloco, por exemplo «Em voltas: Agachamento, Flexão, …» e «Um exercício por vez: Agachamento 3 vezes, depois Flexão 3 vezes».
  - Com 1 série aparece embaixo «Com 1 série os dois jeitos são iguais.».
  - Lista com mais de 8 itens termina em «, …».
  - O exemplo muda na hora quando se trocam as séries ou a ordem dos exercícios.
- **Item 5.**
  - Com 2 ou mais crianças, o botão diz «Sim, desistir»; com uma, continua «Sim, encerrar».
  - Nos dois casos o botão perdeu o `kj-ad-pri`, e o «Não» continua sem destaque.

## Fechamento (um comando por vez, saída completa em arquivo)

`git status` estava limpo antes de cada etapa. Cada comando rodou sozinho pelo `node scripts/local.mjs`, com a saída inteira em `docs/kids/verificacao-ajustes3/fechamento-*.txt`.

| Passo | Resultado |
|---|---|
| typecheck | código 0 |
| lint | código 0 (0 erros, 0 avisos) |
| build | código 0; de novo depois da correção do cinza (`fechamento-6-build-de-novo.txt`): código 0 |
| test:rapido | 1541 testes: 1540 passam, 0 falham, 1 pulado |
| navegador Kids, um arquivo por vez (voltas, series, sair, admin, admin-ajustes-2, fila, monstro, reiniciar, bichinho, navegador-kids) | 10 arquivos, 46 testes: todos passam (2, 2, 7, 3, 5, 8, 1, 7, 2, 9); o vigia não precisou matar nenhum processo |
| suíte inteira `test:all` (02:42 a 03:22, 120 s por teste) | 1664 testes: 1662 passam, **0 falham**, 2 pulados |

Desta vez não houve falha por tempo: nenhuma das 3 falhas do navegador do Kids nem das 5 em outros arquivos, que o relatório do PR 29 já conhecia, voltou. Por isso não foi preciso rodar nenhum arquivo sozinho.

Ao terminar, não ficou nenhum processo aberto: a contagem de `node.exe`/`chrome.exe` da cópia de trabalho deu 0 depois do teste «antes» e de novo depois da suíte inteira.

### Capturas (`docs/kids/capturas-ajustes3/`, todas vistas na tela, do Chrome dos testes)

- `crianca-voltas-1.png`, `-2.png`, `-3.png`: baú, «Volta 1 de 3» a «Volta 3 de 3», com o botão «Acabei a volta» nas duas primeiras.
- `crianca-sequencia-1.png`, `-2.png`, `-3.png`: monstro.
  - Nas duas primeiras: «Agachamento: vez 1 de 3» e «vez 2 de 3», com o Agachamento em destaque.
  - Na terceira: «Flexão: vez 1 de 3», com a Flexão em destaque.
  - O botão é «Acabei esta vez».
- `editor-aviso-vermelho-antes.png` (o aviso «O bloco 2 não tem exercício…») e `editor-aviso-vermelho-depois.png` (depois de pôr a Prancha, sem o aviso).
- `editor-escolha-um-exercicio.png`: a caixa vazia, em cinza, com o botão desligado (refeita depois da correção do cinza).
- `editor-modos.png`: «Em voltas: Agachamento, Flexão, Agachamento, Flexão, Agachamento, Flexão» e «Um exercício por vez: Agachamento 3 vezes, depois Flexão 3 vezes».
- `sair-confirmar.png`: «Sim, desistir» e «Não», nenhum dos dois em destaque.
- `sair-quem-sai.png` e `sair-confirmar-tres.png`: as mesmas telas do PR 29, regravadas, agora com o botão novo.

## Ensaio de ponta a ponta (risco médio-alto do item 1)

`tests/kids-voltas-ensaio.test.mjs` roda com o Supabase falso e com o modo local, nos dois modos: em voltas e um exercício por vez. O treino tem 2 exercícios e 3 séries e é salvo pelo repositório. O ensaio guarda a partida (`salvarPartida`) no meio da 2ª volta ou no 4º passo. A partida volta no mesmo passo; o jogo segue até o Professor; o histórico grava 1 sessão, 2 eventos de bloco e 100%. Resultado: 4/4. No navegador, o teste 2 recarrega a página no meio da 2ª volta, e a tela volta na 2ª volta (o passo vem do `terra-kids-jogo-v1`).

## Decisões que tomei sozinho

1. **1 série com 2 ou mais exercícios continua «Bloco: 1 série».** O pedido diz «tudo como hoje» e, ao mesmo tempo, «a palavra séries sai». Fiquei com «como hoje» porque a palavra no singular só aparece nesse caso. Custo para trocar: 1 linha em `passoDoBloco` e 2 testes.
2. **Texto da prévia do editor.** O pedido manda mostrar «o texto novo», mas não diz qual. Escrevi um resumo nas palavras da criança:
   - «3 voltas. Em cada volta, nesta ordem: …»;
   - «Um exercício por vez: 10 repetições de Agachamento, 3 vezes; depois …»;
   - «3 voltas de 10 repetições de Agachamento».

   Não mostrei passo a passo. A prévia de 1 série ficou como antes («1 série: …»).
3. **Sem aviso no modo um exercício por vez.** Essa tela mostra só o título «Agachamento: vez 1 de 3» e a lista com o destaque. O aviso antigo tinha «séries», e o pedido não dá um texto novo para ele.
4. **Um exercício só em sequência conta como voltas.** O pedido dá essa regra; com 1 série, tudo fica como antes. Em sequência com 2 ou mais exercícios e 1 série, o bloco tem 1 passo.
5. **O destaque do exercício da vez** é negrito com fundo amarelo claro (`.kj-bloco-vez`). O pedido pede «em destaque» e não diz como.
6. **A opção «Escolha um exercício…» fica desligada** (`disabled`): não dá para voltar a ela à mão; ela só volta sozinha depois de pôr.
7. **Teste do admin atualizado:** a lista de opções agora começa com a opção vazia. A força é a mesma.
8. **Só o aviso do Salvar some ao mexer.** O aviso de erro do «Excluir» do treino ficou como estava, porque o pedido fala do erro ao salvar (ver os achados).

## Dado real × demonstração

Toda a verificação usou só dados de demonstração: o Supabase falso (`tests/helpers/fake-cloud.mjs`), o modo local do navegador e os arquivos do jogo falsos. Nada tocou no banco real. Quanto à partida salva que já está no banco hoje: ela não tem `passo` e abre no passo 0, o que foi provado com o JSON sem o campo. Ela **não foi aberta com dado real**.

## Achados (não consertados: nenhum perde dado nem impede o uso)

| # | Achado | Custo para resolver |
|---|---|---|
| 1 | **As outras abas do admin têm o mesmo defeito do item 2** (não mexi, como pedido). O aviso vermelho só sai no próximo clique que grava. Em Exercícios: cadastrar (`gravacao-exercicio`), aposentar e excluir de vez. Em Crianças: cadastrar, fila, arquivar e excluir. Em Treinos, o erro do «Excluir» também fica ao trocar de treino. | ~15 min por aba: o mesmo `limparErro` (já existe em `useGravacao`) nos campos, mais um teste de navegador. |
| 2 | Um bloco de 1 série com 2 ou mais exercícios ainda mostra «Bloco: 1 série» para a criança (decisão 1). | 5 min (1 linha e 2 testes). |
| 3 | Partida salva **no meio de um bloco de várias séries** pela versão de antes deste lote (um clique para o bloco inteiro) volta na «Volta 1»: a criança refaz do começo daquele bloco. Não perde dado (as paradas feitas continuam feitas). | Nenhum a fazer: só acontece com a partida que já estava aberta no dia da troca. |
| 4 | Um exercício por vez com muitas séries vira muitos toques: 10 séries × 8 exercícios = 80 «Acabei esta vez». | Decisão de desenho do Vinicius, se incomodar (por exemplo, um toque por exercício: «Agachamento 3 vezes»). |
| 5 | A prévia do editor é um resumo; o professor não vê tela a tela o que a criança lê. | ~20 min, se quiser uma lista «Tela 1: Volta 1 de 3 …». |
| 6 | «Guardar e continuar depois» no meio da 2ª volta foi provado no ensaio com o Supabase falso e com o modo local (Node), e o recarregar no navegador. O clique no botão da janela Sair com 2 crianças no meio de uma volta não tem teste de navegador próprio: o caminho é o mesmo (`salvarPartida`). | ~20 min (um teste de navegador). |
| 7 | A trava de 400 ms também vale entre «Acabei a volta» e a volta seguinte: se a criança tocar duas vezes muito rápido, o 2º toque é ignorado (de propósito). | Nenhum. |


## Calibração do motor

- Código de calibração: M-20261225-01. Classe: nova:kids-ajustes-tela. Projeto: Academia Terra.
- **Motor pedido:** Opus 5.5 · Médio.
- **Motor que rodou:** Opus 5.5 (lido do meu próprio contexto). Potência: [NÃO VERIFICADO]. O modelo não mudou no meio da sessão.
- **Tempo:** ~1 h 35 no total (01:56 a ~03:30).
  - Código: ~25 min (itens 1 a 5 em ~20 min e a correção do cinza em ~5 min).
  - Verificação: ~70 min, dos quais 40 min foram a suíte inteira.
- **Voltas:** 1. Refiz o item 3 (o cinza) depois de dar o item por pronto.
- **Testes que falharam por erro meu:** 2.
  - O laço sem limite no teste do registro travou na mutação «nunca conclui».
  - O teste do cinza conferia a classe e não a cor.
- **Erros de julgamento (3), quem pegou e se um motor mais forte teria evitado:**
  1. O teste da caixa vazia conferia a classe CSS, não a cor calculada. Por isso o cinza não aparecia e o teste passava. Peguei eu, ao olhar a captura. Um motor mais forte provavelmente teria conferido a cor desde o começo.
  2. O teste do registro tinha um laço sem limite e travou na mutação. Peguei eu, pela execução presa. Um motor mais forte talvez evitasse.
  3. O nome do usuário do Windows entrou em duas saídas commitadas. Peguei eu antes do push e limpei o histórico local. É desatenção, não falta de força.
- **Erros de ferramenta (2):**
  1. O processo de teste ficou preso na mutação; matei só ele.
  2. No script do fechamento, o caminho com espaço estava sem aspas. Peguei eu antes de ele chegar àquele passo: parei e recomecei.
- **O que fiz bem:**
  - Guardei o passo no encontro, que já ia inteiro para a partida salva, sem mudar a versão.
  - Mostrei a falha antes de cada item: 4 falhas reais no código antigo e 3 mutações.
  - O ensaio rodou nos dois armazenamentos.
  - A trava contra o toque duplo no baú cobre a conclusão do bloco, um caso que o pedido não citava.
- **O que fiz mal:** os dois testes fracos já citados.
- **Pedido × rodou:** o modelo é o mesmo; a potência não dá para comparar. Pelo tamanho (1h35, dentro do 1,5 a 2 h previsto) e pelos erros, que foram de atenção e não de desenho, Médio bastou.
- **Decisões fora do pedido:** as 8 listadas acima. As que podem mudar o que o Vinicius vê são a 1, a 2 e a 3: textos que o pedido não fixava.

Motor que rodou: Opus 5.5 · potência [NÃO VERIFICADO] (pedido: Opus 5.5 · Médio; igual) — suficiente
