# Deploy do Pages e «Reiniciar partida» (Planeta Terrinha)

Ramo `deploy-reiniciar`, a partir da `main` em `21781ae`. Um commit por item, mais um ajuste do item 1. Saídas
completas em `docs/kids/verificacao-deploy-reiniciar/` (o nome do usuário do Windows trocado por `<usuario>`).
**Tudo com dado de demonstração, arquivos falsos do jogo e nuvem falsa** (`tests/helpers/fake-cloud.mjs`). Nenhum
SQL, nenhum conector do Supabase, nenhum `smoke:nuvem` nem `kids:enviar`.

> **O deploy só fica provado depois do merge**, quando o Claude do Vinicius ler no GitHub o resultado do workflow
> «Publicar no GitHub Pages». Aqui eu só consigo reproduzir o Chrome do GitHub, não rodar o Linux dele.

## Item 1. Deploy do Pages quebrado — commits `bac1adf` e `48ce2a8`

**O que era.** No GitHub, o Chrome sem tela (Linux, `--disable-gpu`) não tem WebGL. O dado do Planeta Terrinha cai,
corretamente, no modo 2D, mas os testes 1 e 2 de `tests/navegador-kids-dado.test.mjs` exigiam o 3D. No laptop passam
porque o WebGL vem do desenho por software do próprio Windows. Conferi pelo renderizador: «Microsoft Basic Render
Driver».

**1.1 Reprodução aqui.** Criei a variável `TERRA_CHROME_SEM_WEBGL=1`, que só eu ligo, em `tests/helpers/browser.mjs`;
ela sobe o Chrome com `--disable-3d-apis --disable-webgl`. Antes (`1-antes-sem-webgl.txt`): os 2 testes falham com a
mesma mensagem do GitHub, `AssertionError: o navegador tem WebGL: o dado é 3D`; o teste 3 passa.

**1.2 Conserto.**
- (a) Com `CI` ligada (o GitHub Actions liga `CI=true`), o Chrome sobe com `--disable-gpu --enable-unsafe-swiftshader
  --ignore-gpu-blocklist`: o WebGL passa a usar o SwiftShader. Conferido pelo renderizador: «SwiftShader Device
  (Subzero)», o mesmo caminho do Linux. Sem `CI`, nada muda.
- (b) Nos testes 1 e 2, se o navegador mesmo assim não tiver WebGL, o teste confere o dado 2D com o mesmo N, a missão
  (baús e monstros) e que o jogo segue até o mapa. Depois sai como **pulado** com o motivo «parte 3D pulada: este
  navegador não tem WebGL (o dado 2D foi conferido)». Com WebGL, o 3D continua exigido. O teste 3 ficou como estava.
- Decisão minha, diferente das opções do pedido. Com `--use-gl=angle --use-angle=swiftshader` (o que o pedido
  sugeria), o Chrome passou a compor a tela e o canvas 2D do mapa também pelo SwiftShader. Medido:
  - o canvas caiu de ~47 para **~13 quadros/s**;
  - com `CI=true`, os **9 testes de `navegador-kids` falharam** por tempo (`F-ci-navegador-kids.txt`; repetido sozinho,
    falhou de novo: `F-ci-navegador-kids-sozinho.txt`).
  - Acrescentar `--disable-accelerated-2d-canvas` só subiu para ~22.
  - Mantendo o `--disable-gpu` e só liberando o SwiftShader: **~51 quadros/s** e WebGL pelo SwiftShader.
  - O commit `bac1adf` tinha as opções do pedido; o `48ce2a8` troca pelas que funcionam.

**1.3 Prova (saídas na pasta).**

| Rodada | 1 (N=3) | 2 (N=7) | 3 (sem WebGL de propósito) |
|---|---|---|---|
| com WebGL, como no laptop (`1-depois-com-webgl.txt`) | passou, 3D | passou, 3D | passou |
| Chrome SEM WebGL forçado (`1-depois-sem-webgl.txt`) | pulado: «parte 3D pulada…» (2D conferido) | pulado, idem | passou |
| `CI=true` com as opções finais (`F-ci2-navegador-kids-dado.txt`) | passou, 3D | passou, 3D | passou |

Depois da suíte, as duas rodadas foram repetidas sem `CI`: com WebGL, 3/3 em 3D (`F-dado-com-webgl.txt`); sem WebGL forçado, 1 e 2 pulados com a nota e o 3 passou, 0 falha (`F-dado-sem-webgl.txt`).

**1.4 Outros testes que dependeriam de GPU, tela ou caminho do Windows** (busca por WebGL, getContext,
--disable-gpu, `C:\`, %LOCALAPPDATA% em `tests/`, `scripts/` e no workflow):
- `getContext('2d')` em `navegador-kids`, `navegador-kids-relatos` e `navegador-kids-comemoracao`: são canvas 2D, que
  funcionam sem GPU. No log do GitHub não falharam e, aqui com `CI=true`, passam.
- `C:\…` e %LOCALAPPDATA% em `dependencias-fora-do-drive.test.mjs`: são dados de exemplo de uma função pura, e o teste
  já cobre o Linux.
- `chromePath` padrão `C:\Program Files\…`: o workflow passa `TERRA_CHROME_PATH=/usr/bin/google-chrome`.
- Nenhum outro conserto foi necessário.

**1.5** O workflow não foi tocado: o passo «Testes», o gatilho e a lista de testes continuam iguais.

## Item 2. Reiniciar partida — commit `9a0e586`

**O que faz.**
- O menu Sair tem um terceiro botão, «Reiniciar partida», com a explicação «volta ao começo: mapa, névoa, baús e
  monstros recomeçam, e o treino de cada criança continua o mesmo».
- Ao clicar, a janela fecha, o jogo pausa e aparece a tela do PIN do Professor: a mesma `TelaPinKids` e `tentarPin`,
  com o bloqueio por tentativas. Só o texto diz «para reiniciar a partida».
- Com o PIN certo vem «Tem certeza?», com «Sim, reiniciar» e «Não». PIN errado ou «Não»: nada muda, volta ao jogo.
- Regra em `src/funcionalidades/kids/reinicio.mjs`. Para cada criança que ainda não terminou:
  - `repo.abandonarSessao`, o mesmo caminho do «Encerrar»;
  - `descartarPartida`;
  - sessão nova com `criarSessao`, o mesmo do «Começar»: mesmo treino, item da fila, bichinho e opções; dado novo,
    mapa e névoa do zero.
- A sessão nova entra no lugar da antiga, na mesma aba.
- Travas: a trava síncrona da janela (`useRef`), a trava por id + resultado do repositório e uma aba só (Web Locks), que
  já existiam.
- **Tudo ou nada por criança (2.3).** Se o abandono de uma não grava, ela fica com a sessão de antes, aparece o erro e
  o botão vira «Tentar de novo», que tenta só as que falharam. As outras reiniciam. A sessão nova só existe depois de a
  antiga estar gravada: as duas nunca rodam juntas.

**Antes** (`2-antes-navegador.txt`, com a tela antiga): os 6 testes de navegador falharam (o botão não existia).

**Depois:**
- navegador (`2-depois-navegador.txt`), 6/6:
  - PIN errado: nada muda;
  - cancelar no «Tem certeza?»: nada muda;
  - PIN certo: abandonada, mesmo treino e item da fila, névoa do zero, e a criança joga de novo;
  - recarregar: volta a sessão nova;
  - histórico «Abandonado, volta na próxima», e a fila não andou;
  - duas crianças: as duas reiniciam.
- unidade com a nuvem falsa (`2-unidade.txt`), 3/3:
  - o abandono de uma criança falha e só a outra reinicia; depois «Tentar de novo» só para quem falhou;
  - uma sessão concluída não reinicia;
  - se a conferência do banco falha, nada muda.
- O teste de unidade foi escrito depois do módulo. Para provar que ele pega o defeito, fiz uma mutação
  (`2-mutacao-sem-continue.txt`): sem o `continue`, a criança que falhou ganhava sessão nova, e o teste falhou com
  «o Téo reiniciou». Desfeita em seguida.

Capturas (arquivos falsos, sem arte): `docs/kids/capturas-deploy-reiniciar/reiniciar-botao.png` e
`reiniciar-confirmar.png`.

## Item 3. Limpar jogo travado deste aparelho — commit `9620ea0`

**O que faz.**
- No rodapé da administração, que já fica atrás do PIN, há um botão discreto. A confirmação diz «Isso apaga só a
  partida em andamento DESTE aparelho; o histórico e as filas não mudam».
- Ao confirmar, para cada criança do grupo local:
  - abandono pelo mesmo caminho do item 2; a concluída que não foi salva é salva;
  - `descartarPartida`, por melhor esforço: se algo não grava, avisa «o treino volta na fila» e apaga mesmo assim.
- Depois, `appStorage.removeItem('terra-kids-jogo-v1')` (sem `window.localStorage`) e o grupo em memória fica vazio.
  As outras chaves `terra-kids-*` não são tocadas.

**Antes** (`3-antes-navegador.txt`): o teste 7 falhou (o botão não existia).

**Depois** (`3-depois-navegador.txt`): o arquivo inteiro passou, 7/7. O teste 7, com 2 crianças em jogo e partida
salva, confere depois de limpar:
- 2 abandonos e nenhuma partida salva;
- o «Voltar ao jogo» some;
- o histórico da Lia mostra 2 abandonados;
- recarregar pede o PIN, não traz o jogo, e ninguém aparece com partida para continuar.

Captura: `limpar-jogo-confirmar.png`.

## Verificação final

Um comando por vez, com a saída inteira em `F-*.txt`. Resumo em `F-resumo.txt`.

| Comando | Resultado (da saída) |
|---|---|
| typecheck, lint, build | exit 0 cada |
| test:rapido | 1.461 testes: 1.460 passaram, 0 falha, 1 pulado (index.html do Pages, que só existe depois do `build:pages`) |
| navegador sem CI, um arquivo por vez: dado, reiniciar, relatos, kids, kids-admin, comemoração, fila, monstro e pin-teclado | 44 testes: 43 passaram, 0 falha, 1 pulado (captura opcional) |
| navegador com `CI=true` e as opções finais: dado, kids, reiniciar | 3/3, 9/9, 7/7 |
| suíte completa UMA vez, com `CI=true` (como o GitHub roda; `F-test-all-ci.txt`) | 1.561 testes: 1.559 passaram, **0 falha**, 2 pulados (a captura opcional e o index.html do Pages); 47 min |

Rodei a suíte com `CI=true` porque a pergunta deste bloco é se o GitHub passa. Sem `CI`, as opções do Chrome são as
mesmas da última suíte verde (bloco anterior), e os arquivos de navegador tocados passaram sem `CI` acima.
Falhas conhecidas (`html-renderizado`, `titulo-pagina`, `kids-arquivos-fora-do-site`, só quando o `build:pages` roda
antes do `build`): o `build:pages` não rodou aqui.

Processos: todo servidor e Chrome dos testes é fechado pelo próprio teste. Conferido antes desta verificação:
nenhum Chrome sem janela, Vite ou executor de teste aberto. Para medir os quadros por segundo, rodei duas sondas soltas na pasta temporária do Windows, e mexi
por um momento no `browser.mjs` da cópia de trabalho em %LOCALAPPDATA%; a cópia é refeita pelo `local.mjs` a cada
comando.

## Decisões que tomei sozinho

- Item 1: as opções do CI diferem das sugeridas (ver 1.2), por medição. Conto que o GitHub liga `CI=true`; ele liga,
  mas só o resultado do workflow prova.
- Item 1: no teste 2 do dado acrescentei «OK do dado → mapa», para o «jogo segue» valer também no 2D.
- Item 2: os testes de navegador usam o modo local, que grava no appStorage com as mesmas regras do Supabase, como todos
  os testes de navegador do Kids. Não existe navegador ligado à nuvem falsa, e montar isso seria um bloco à parte. A
  nuvem falsa entra no teste de unidade do 2.3.
- Item 2: a criança que já concluiu (fase «fim») não reinicia: o treino dela já foi feito. A que está na tela do dado
  reinicia sem abandono gravado (antes do OK do dado não há o que gravar, regra existente).
- Item 2: a sessão nova não repete «Revelar o mapa inteiro» do modo teste (o pedido diz névoa do zero).
- Item 2: se ninguém passou do dado depois do reinício, o «Tempo total» do grupo recomeça no próximo OK do dado.
- Item 2: se o `descartarPartida` falha depois de o abandono estar gravado, a criança reinicia mesmo assim. A partida
  que sobra não volta, porque `lerPartida` recusa sessão já registrada, e a sessão nova a troca.
- Item 3: o botão aparece sempre no rodapé, mesmo sem jogo guardado: o caso travado pode não mostrar abas.
- Item 3: o descarte da partida salva é tentado mesmo quando o abandono não grava. O treino volta na fila de qualquer
  jeito, e uma partida salva estragada não pode voltar pelo «Continuar partida».
- `TelaPinKids` ganhou o texto como opção (o padrão continua o mesmo).

## Pendentes, com custo

| Achado | Risco | Custo |
|---|---|---|
| O WebGL pelo SwiftShader no Linux só fica provado no GitHub. Se não vier, os testes 1 e 2 do dado saem «pulados» com o motivo e o deploy passa | baixo | ler o log do workflow depois do merge (5 min) |
| Depois de limpar, a gravação de 3 em 3 s recria `terra-kids-jogo-v1` com o grupo vazio (sem nenhuma partida) | nenhum (vazio é o mesmo que ausente ao abrir) | ~10 min se quiser a chave ausente de fato |
| Reiniciar no modo teste com «Revelar o mapa» volta com névoa | baixo (só modo teste) | ~15 min |
| Os 3 achados dos revisores 2 (resto), 4 e 5, o PIN próprio do Kids, a névoa gentil da Vila, a lacuna do Pântano e a ressalva do banco | como antes | fora deste bloco |

## Calibração

- Código M-20261222-02, classe `nova:ci-e-botao-reiniciar`, projeto Academia Terra.
- Pedido: Sonnet 5.5 · Alto. Rodou: Opus 5.5, lido do meu contexto, sem troca no meio da sessão. Potência: [NÃO
  VERIFICADO]. Motor **diferente** do pedido.
- Tempo, das 01:09 às 03:25 (~135 min): código ~35 min; verificação ~100 min, dos quais a suíte com `CI=true` levou
  47 min.
- Voltas: 1. As opções do Chrome do item 1 foram refeitas depois de o fechamento achar os 9 testes lentos com
  `CI=true`.
- Testes que falharam por erro meu: os 9 de `navegador-kids` com `CI=true`, pelas opções do pedido aplicadas sem
  medir. Pegos por mim, numa rodada com `CI=true` que o pedido não exigia.
- Erros de julgamento (3):
  - apliquei as opções sugeridas e só testei o dado com elas, não o resto do navegador; peguei no fechamento;
  - a primeira captura do rodapé não mostrava o botão (faltou rolar); peguei olhando a captura;
  - o módulo `reinicio.mjs` foi escrito antes do teste de unidade; compensei com a mutação, que fez o teste falhar.
  - Um motor mais forte talvez evitasse o primeiro. Os outros dois são de disciplina, não de força.
- Erros de ferramenta (3): o caminho `file://` da sonda no Windows, refeito; `tail -n` com dois arquivos, refeito; um
  `sed` que não achou o texto mexeu só no fim de linha de um teste, desfeito com `git checkout`.
- O que o motor que rodou fez bem:
  - mediu antes de concluir (quadros por segundo e nome do renderizador WebGL), em vez de aceitar a lentidão como
    instabilidade;
  - viu que o WebGL do laptop vinha do desenho por software do Windows;
  - reaproveitou o caminho do Encerrar e do Começar.
- O que fez mal: confiou nas opções do pedido sem testar todo o navegador com elas antes do commit.
- O motor pedido provavelmente teria aplicado as mesmas opções e parado aí, porque a reprodução do pedido (o dado) passa
  com elas. O deploy voltaria a falhar no GitHub, agora por tempo em `navegador-kids`. Neste bloco, a troca não
  economizou: o ganho veio de uma checagem a mais.
- Onde decidi sozinho: ver «Decisões que tomei sozinho». A mais importante é trocar as opções do Chrome no CI; ela
  está medida, mas só o workflow prova.

Linha do CSV: gravada em `G:\My Drive\Calibracao motores Claude.csv`. A pasta `G:\My Drive` é a que o Google Drive
sincroniza neste laptop, e o arquivo já existia lá com as linhas dos blocos anteriores.

Motor que rodou: Opus 5.5 · [NÃO VERIFICADO] (pedido: Sonnet 5.5 · Alto; diferente) — suficiente
