# Relatório · ensaio geral em Firefox e Chrome, lacunas do mapa (M-20261231-02)

Branch `plataforma-ensaio-lacunas`, criada de `plataforma-sync-conflitos` (PR 34, ainda rascunho, sem merge).
Início 23:13 de 01/01/2027. Saídas completas em `docs/verificacao-ensaio/`, capturas em `docs/capturas-ensaio/`, como repetir em
`docs/ensaio-lacunas/COMO-RODAR-O-ENSAIO.md`.

**Resposta curta.** o site aguentou o uso nos dois navegadores, depois de consertados os defeitos do ensaio. O travamento do Firefox não
se repetiu. O Ricardo pode testar quando os PRs 34 e este forem revisados e publicados, com as abas antigas fechadas antes.

## 1. Resumo por item

| Item | Resultado | Prova |
|---|---|---|
| 0 (ALTO) Versão mínima 5 | Feito. O commit é o 69ae785, na `plataforma-sync-conflitos` (PR 34), e está também nesta branch | 3 de 4 testes falhavam antes; 60 de 60 depois (`item0-antes-falha.txt`, `item0-depois-passa.txt`) |
| 1 (ALTO) Ensaio pela tela | Os 12 fluxos andaram em Firefox de verdade e no Chrome. 3 defeitos sérios achados e consertados | seção 2 |
| 2 (MÉDIO) Excluir com a nuvem | Funciona nos dois navegadores. A rota antiga não foi removida: existe um caminho que passa por ela | seção 3 |
| 3 (MÉDIO) Lacunas | G08 correto; a frase do G41 não é verdadeira e não foi escrita; G13 e R2 viraram escolhas | seção 4 |
| 4 (BAIXO) Filtros em ordem alfabética | Feito no cadastro e na biblioteca; nenhum dado guardado muda | `item4-antes.txt`, `item4-depois.txt`, `item4-filtros-ordem.png` |
| 5 (BAIXO a MÉDIO) Relatos de 30 e 31/12 | Um veredito para cada | tabela abaixo |

### Resposta 0.c: a barreira basta?

Basta para impedir que a aba antiga grave. Uma aba antiga que ficou aberta e sem internet, quando volta, lê a versão mínima **antes**
de enviar e para. Não grava nada na nuvem.

**Sobra uma brecha.** Se essa aba tinha uma mudança que ainda não tinha sido enviada, ao recarregar no site novo o computador não sabe
de onde a mudança partiu (o site antigo não guardava isso). O cadastro inteiro daquele computador vai para «Alterações guardadas». Se
alguém clicar em «Usar esta versão» nesse item, o cadastro inteiro volta ao que era ali e apaga o que o outro computador mudou. No teste,
«Joy2» voltou a ser «Joy» (`item0-brecha-aba-antiga-com-pendencia.txt`). Não consertei: E1 e E3 (seção 5) reduzem o risco. Até lá, feche as
abas antigas de todos os computadores, com internet, antes de publicar.

Conferir `terra-versao-minima-v1` no banco é do Claude do Vinicius. Não toquei no banco.

### Defeitos achados no ensaio e consertados

| # | Defeito | Causa | Teste (falha antes, passa depois) |
|---|---|---|---|
| 1 | Concluir treino da mesma aluna no Chrome e no Firefox no mesmo dia podia perder um dia da frequência | O aviso «conferir esta aluna pelo histórico» ficava só na memória da aba; outra aba gravava por cima | `nuvem-frequencia-tres-abas` (3) |
| 2 | Com várias abas abertas, documentos inteiros iam para «Alterações guardadas» sem ninguém ter mudado a mesma coisa | Três caminhos: a aba usava uma versão velha; lia no meio das gravações de outra aba; duas abas gravavam juntas e uma apagava o texto de comparação da outra | `nuvem-base-velha-entre-abas` (20) |
| 3 | «+ Novo aluno», «Editar» e «Editar PIN» abriam **atrás** do painel quando ele estava por cima da tela da aluna | Ordem das janelas em [page.tsx](../../src/app/page.tsx) | `navegador-painel-janela-por-cima` (1) |

Nenhum dos três é só do Firefox. O teste 1 e o 2 rodam sem navegador e já entram na verificação automática.
Mutação manual do conserto 2: as 6 partes desfeitas uma a uma foram pegas (`item1-mutacoes-2.txt`).

**Revisor novo.** Outro agente, que não escreveu o código, leu o conserto e achou três furos, todos reproduzidos e consertados com teste que
falhava antes (`item1-revisor-antes.txt`, `item1-revisor-depois.txt`; desfazer cada um é pego em `item1-mutacoes-3.txt`):

1. **Criado por mim neste bloco:** um aluno excluído no outro computador podia voltar, se o texto de comparação daqui fosse velho. Agora
   cada texto leva o número da versão dele. O defeito nunca chegou ao site publicado.
2. Já existia: a marca de conferir a frequência podia sair cedo demais, na mesma carga em que foi posta.
3. Já existia: se a internet caísse e a aba fechasse logo depois da junção, a marca se perdia.

### Item 5: relatos de 30 e 31/12

| Relato | Veredito | Prova |
|---|---|---|
| 5.a Firefox trava depois de concluir ou de ver aluno pelo administrador; perfil RR não abre | **NÃO REPRODUZIDO** na versão atual (o relato é da e08eb63, anterior aos PRs 32 e 33). Concluí 4 treinos seguidos, abri a aluna
pelo administrador, abri o perfil dela e a janela «Registrar erro» logo depois de concluir, com 3 abas por 10 minutos. Nenhuma parada maior que
0,2 s no Firefox. O PR 32 consertou a repetição de avisos entre abas, que é a causa provável. O perfil RR, com os dados reais dele, não foi aberto | fluxos d, f e h |
| 5.b Conquistas não progridem | **JÁ RESOLVIDO** para aluna nova: 1 conquista no 2º treino, XP de 900 para 3300, igual nos dois navegadores. A data inicial da Joy não foi mexida | fluxo e, `e-conquistas-*.png` |
| 5.c Botão de sair em «O que você quer abrir hoje?» | **JÁ EXISTE**: «Sair da conta», no alto à direita ([AreaLogada.tsx:97](../../src/funcionalidades/area-logada/componentes/AreaLogada.tsx#L97)). Sair e entrar de novo funciona | fluxo i, `i-menu-sair-da-conta-*.png` |
| 5.d «Encerrar sessão» só fechar a aba | **ESCOLHA** (E8). Hoje volta ao menu. O navegador só deixa fechar em parte dos casos | `papeis.json` |
| 5.e Vila sem névoa; professor repetindo, maior e mais baixo | **JÁ RESOLVIDO** no PR 33 | `kids-vila-sem-nevoa`, `kids-professor-desenho` |
| 5.e Senha do baú até 12 | **ESCOLHA** (E9). São 12 **algarismos**; 99 já é aceito. Só a frase confunde | [AbaBaus.tsx:70](../../src/funcionalidades/kids/componentes/admin/AbaBaus.tsx#L70), [lugares-baus.mjs:9](../../src/funcionalidades/kids/lugares-baus.mjs#L9) |
| 5.f Filtros em ordem | **RESOLVIDO** aqui (Item 4) | acima |

## 2. Ensaio: fluxo × navegador

Firefox 162.0.1 (o motor verdadeiro do Firefox, na versão distribuída pelo Playwright; não é o instalador da Mozilla) e Chrome
159.0.8154.113 instalado. Tudo com nuvem falsa e dados de demonstração. Nenhum erro de página nos dois.

| Fluxo | Firefox real | Chrome | Só simulado | Captura |
|---|---|---|---|---|
| a Cadastrar aluno | funcionou | funcionou | | `a-*` |
| b Abrir todas as listas com o mouse | 28 de 28 abriram; 24 escolhidas por clique, 4 só têm uma opção | 29 de 29 | | `b-*` |
| c Prescrever | funcionou | funcionou | | `c-*` |
| d Concluir, conferir registro, frequência, ciclo, XP e conquistas, e de novo após F5 | funcionou | funcionou | | `d-*` |
| e Conquistas de aluna nova | funcionou | funcionou | | `e-*` |
| f Trocar de navegador, com e sem recarregar | funcionou **depois** do conserto 1 | idem | | `f-*` |
| g Excluir registro | funcionou | funcionou | | `g-*` |
| h Três abas por 10 minutos | funcionou | funcionou | | `h-*` |
| i Sair da conta e entrar | funcionou | funcionou | | `i-*` |
| j Fechar o treino no meio e reabrir | nenhum registro falso; dá para concluir depois. As marcações somem (E6) | igual | | `j-*` |
| k Partida inteira do Planeta Terrinha | até 100% | até 100% | imagens de teste; andar pelo mapa usa um atalho de desenvolvimento; no Firefox, o sorteio foi trocado | `k-*` |
| l «Alterações guardadas» abre e fecha | funcionou, com item guardado: abrir, cancelar, reabrir e usar a versão | a tela abre; no ensaio o item sempre ficou guardado no Firefox. Com item, a prova no Chrome é o teste `navegador-nuvem-alteracoes-guardadas` | | `l-*` |

**Fluxo h em números** (um navegador de cada vez, `abas-firefox.json` e `abas-chrome.json`):

| | Firefox | Chrome |
|---|---|---|
| Cliques em 10 minutos | 621 | 665 |
| Demora do clique do meio | 0,14 s | 0,07 s |
| 95 % dos cliques abaixo de | 0,19 s | 0,26 s |
| Mais lento (concluir treino) | 1,4 s | 1,6 s |
| Maior parada da página | 0,18 s | 0,04 s |
| Minuto 1 → minuto 10 | 0,13 → 0,14 s | 0,07 → 0,07 s |
| Gravações de **dado** em 3 min parado | **0** | **0** |
| Treinos concluídos = registros na nuvem | 4 = 4 | 4 = 4 |

Parado, só a contabilidade da própria sincronização é gravada (18 + 18 vezes em 3 minutos, igual nos dois).

Na primeira rodada, com os dois navegadores ao mesmo tempo, o Firefox chegou a 7,4 s num clique e a 3,9 s de parada (`abas-juntos.json`).
Sozinho isso não aconteceu. Nessa primeira rodada a máquina também fazia outras tarefas, então a explicação mais provável é a disputa pelo
computador. Num computador fraco e ocupado, o Firefox pode sofrer mais que o Chrome.

**Repetição depois dos consertos.** O ensaio inteiro (a até g, i, j, l) rodou 4 vezes seguidas com o código final e passou nas 4
(`item1-ensaio-7-1.txt` a `7-4.txt`). Antes do último conserto, 2 de 7 rodadas tinham falhado no fluxo l por conflito falso. A troca entre
navegadores sem recarregar (6 voltas, 12 treinos) passou com 12 registros, 12 dias e XP igual (`item1-troca.txt`). O fluxo h também foi refeito com
o código final. O fluxo k não foi refeito: nada do Planeta mudou.

**O que o Windows bloqueou.** O Controle Inteligente de Aplicativos impede um arquivo sem assinatura (`softokn3.dll`) do Firefox do
Playwright. Por isso o sorteio seguro do navegador falha em qualquer página dele, até vazia. Não é defeito do site, e o Firefox oficial
é assinado. Não desliguei a proteção. Consequência: **a cópia de segurança com senha não foi provada no Firefox.**

**Defeito só do Firefox:** nenhum. O clique da ferramenta de teste não abre listas no Firefox, nem em página vazia; por isso a prova
das listas foi com cliques do próprio Windows. Para a verificação automática, proponho incluir o Firefox do Playwright num passo
semanal do GitHub, rodando `plataforma.ensaio.mjs` (meio dia de trabalho; não feito).

## 3. Item 2: excluir registro com a nuvem

- **2.1 A nuvem está sempre ligada no site publicado? Está sempre configurada, mas há um caminho sem ela.** A publicação para se as chaves faltarem.
  Porém, se a nuvem demora mais de 12 s, aparece «Abrir com os dados deste computador» ([CloudGate.tsx:167](../../src/funcionalidades/nuvem/componentes/CloudGate.tsx#L167)). Quem clica
  entra antes de a sincronização ligar, e por até uns 15 s o site chama a rota antiga, que não existe no GitHub Pages.
- **2.2 Excluir funciona?** Sim, nos dois navegadores: o registro sai da tela, a frequência da tela cai 1 e a nuvem recebe a
  exclusão explícita. XP, e os documentos de frequência e ciclo, ficam como estão, por regra já existente. O teste F2, que dependia da rota
  antiga, agora roda com a nuvem falsa e passa (5 de 5 no arquivo).
- **2.3 Remover a rota antiga? Não removi.** O caminho do 2.1 existe. Nele a tela diz «Não foi possível excluir agora. O registro
  continua preservado.», nada se perde, e ao tentar de novo com a nuvem ligada a exclusão chega (`navegador-excluir-registro-nuvem-lenta`).
  Detalhe visto no teste: quando a nuvem enfim carrega, a tela volta à escolha de perfil.

Chamadas: [use-app-controller.tsx:891, 1685 e 2104](../../src/app/hooks/use-app-controller.tsx#L891) e [armazenamento.ts:78](../../src/compartilhado/armazenamento/armazenamento.ts#L78).

## 4. Item 3: lacunas do mapa

- **G41 · tela «bloqueado».** A frase pedida («os dados deste computador não foram apagados») **não é verdadeira**, então não foi escrita. Quando
  a restauração para no meio, os dados daqui já podem ter sido trocados pelos do arquivo ([restauracao-backup.mjs:28](../../src/funcionalidades/backup/restauracao-backup.mjs#L28)). A cópia anterior
  fica guardada à parte. Provado pelo teste «G41» em `restauracao-backup.test.mjs`. Tela: [page.tsx:173](../../src/app/page.tsx#L173). Frase alternativa em E7.
- **G08 · papéis.** Correto, tela e regra concordam. Administrador: visualizar, editar, duplicar, remover. Treinador, no treino do
  administrador: visualizar e duplicar; no próprio, também editar. Editar pelo endereço é recusado com aviso. Aluno nos endereços
  do treinador não vê painel. Regras: [autoria-treino.mjs:11](../../src/funcionalidades/treinos/autoria-treino.mjs#L11), [operacoes-treino.mjs:121](../../src/funcionalidades/treinos/operacoes-treino.mjs#L121), `controle-acesso.mjs`.
- **G13 · prescrição concluída.** No fim da prescrição, o perfil da aluna ainda mostra «Próximo treino» e «Iniciar treino A». O texto
  «Prescrição concluída» ([AbaPerfilAluno.tsx:91](../../src/funcionalidades/alunos/componentes/AbaPerfilAluno.tsx#L91)) nunca aparece, porque a conta sempre devolve um próximo treino ([selecao-treino-livre.mjs:129](../../src/funcionalidades/treinos/selecao-treino-livre.mjs#L129)).
  Um clique depois, «Treino de hoje» avisa «Fale com seu treinador para uma nova prescrição». O treinador vê «Prescrição encerrada» no
  Acompanhamento. Não perde dado: E5.
- **R2 · botões de saída.** Hoje são quatro para a aluna: «Encerrar sessão», o ícone TERRA, o ícone da ficha (só em tela estreita) e
  «← Menu». Todos levam a «O que você quer abrir hoje?» ([use-app-controller.tsx:1222](../../src/app/hooks/use-app-controller.tsx#L1222), `AppTopBar.tsx:23,29,33`).
- **3.5, só por leitura:**
  - **G42 (relógio errado):** menor do que parece. A busca de novidades usa a hora do **servidor** ([remoto-nuvem.mjs:67](../../src/funcionalidades/nuvem/remoto-nuvem.mjs#L67) e o gatilho em
    `001_esquema.sql:120`), então relógio errado não faz registro sumir. Só a data e a hora mostradas ficam erradas.
  - **G47 (recarregar no jogo):** volta direto à partida, sem PIN, por desenho. A partida também vai para a nuvem ao fim de cada parada
    (`repositorio-kids.mjs:140-143`), ao contrário do que o mapa diz. Dois computadores na mesma partida: não testado.
  - **G43 (esquema «gestao»):** não há uso no código do site nem nos arquivos SQL do repositório. Só dá para conferir no banco.

## 5. ESCOLHAS PARA O VINICIUS

| # | Escolha | Recomendo | Custo |
|---|---|---|---|
| E1 | «Alterações guardadas»: mostrar a versão atual ao lado da guardada | **SIM**, também reduz a brecha do 0.c | ~1 h |
| E2 | Trocar a faixa do alto, que cobre o título, por «Há N alteração(ões) esperando sua decisão abaixo.» | **SIM** | minutos |
| E3 | «Usar esta versão» com duas confirmações, como «Descartar» | **SIM** | ~30 min |
| E4 | Botões «← Menu» e «Registrar erro» por cima dos cartões. Com a página no fim, «Registrar erro» **cobre** o «⋯» do último treino (tela de 1366×768) e o mouse não abre o menu. Em Exercícios, cobre parte do «Salvar» | **SIM**, um espaço no fim da página. O pedido dizia «não agora»; o ensaio mostrou que atrapalha o uso | minutos |
| E5 | No fim da prescrição, o perfil da aluna dizer «Prescrição concluída» em vez de oferecer o treino A | **SIM** | ~30 min |
| E6 | Fechar o treino no meio: guardar os blocos já marcados | **SIM, depois**. Hoje recomeça do zero, sem registro falso | ~3 h |
| E7 | Frase na tela «bloqueado»: «Se isto continuar, anote a hora e avise o administrador. Não limpe os dados do navegador.» | **SIM**, é verdadeira | minutos |
| E8 | «Encerrar sessão» fechar a aba. Chrome: só fecha aba aberta pelo próprio site. Firefox: fecha também a aba aberta pela pessoa, se ela não navegou | **NÃO**. Na maioria dos casos o botão pareceria quebrado | – |
| E9 | Planeta: trocar «só de números (até 12)» por «até 12 algarismos» | **SIM** | minutos |
| E10 | Aluno que abre um endereço do treinador vê página vazia com «Fechar aba»; levar à tela inicial | **SIM, sem pressa** | ~30 min |
| E11 | Quatro botões de saída (R2): ficar com «← Menu» e «Encerrar sessão» | **NÃO agora**: não atrapalha | ~30 min |

## 6. O que NÃO tem prova

- Firefox baixado da Mozilla: não há um neste computador. O motor é o mesmo, a embalagem não.
- Cópia de segurança com senha no Firefox (bloqueio do Windows, seção 2).
- Planeta Terrinha com a arte e as músicas verdadeiras, e andando pelo mapa só com o mouse.
- Supabase real, lentidão real da rede e dados reais. A Joy não foi aberta.
- Dias de frequência **já perdidos** antes deste conserto não voltam sozinhos.
- Registro de outro navegador que chega muito depois, quando a aluna já foi conferida duas vezes: o dia pode não entrar na frequência.
  O registro do treino em si não se perde.
- O navegador não tem trava entre abas. O conserto 2 cobre os três caminhos vistos; não prova que não exista um quarto. Se acontecer, o
  dado vai para «Alterações guardadas», não some.
- O travamento do Firefox no computador do Ricardo. Se voltar: anotar a hora, quantas abas estavam abertas e a versão mostrada no site.

## 7. Dados reais × demonstração

Tudo com dados de demonstração e nuvem falsa. Nenhum SQL, nada contra o Supabase real, nenhum dado de praticante.

## 8. Verificação final e calibração

| Verificação | Resultado |
|---|---|
| Tipos, lint | sem erro; 1 aviso do lint em `navegador-kids-mapas.test.mjs:45`, arquivo que não mexi |
| Build | passou e foi validado (`final-build.txt`) |
| Suíte inteira, 120 s por teste | 1828 testes: 1824 passam, 2 pulados, 2 falham (`final-suite.txt`) |
| Os 2 que falharam, sozinhos | passam (`final-dois-sozinhos.txt`). Falharam porque eu tinha rodado o build com uma opção que só serve ao servidor de testes; refeito do jeito certo |

O teste do monstro do Planeta, que falhava no bloco anterior, passou desta vez.

**Calibração**

- Bloco M-20261231-02, classe nova:ensaio-firefox-lacunas, projeto Plataforma Terra.
- Pedido: Opus 5.6 · Alto, porque o erro aqui é silencioso e caro (dado de aluno). Rodou: Opus 5.6 (`claude-opus-5-6`); potência: [NÃO VERIFICADO].
- Troca no meio: o passo 0 foi conferido no Opus 5.5; o Vinicius trocou para o 5.6 antes de qualquer trabalho.
- Tempo: ~3 h 20 (23:13 a 02:31). Estimativa: 60 min de código, 140 de verificação. Voltas: 3, todas no conflito falso entre abas.
- Erros de julgamento: 4. O mais sério, o aluno excluído que voltava, foi pego pelo revisor novo; um motor mais forte talvez evitasse.
- Erros de ferramenta: 5, nenhum perdeu dado. Detalhe na linha abaixo.
- Fora do pedido: o revisor novo (risco alto, mexe em dado); o roteiro `troca` e a medição `lentidao`; repetir o fluxo h com um navegador de cada vez.

Linha acrescentada em «Calibracao motores Claude.csv»:

```
2027-01-02,M-20261231-02,Academia Terra,nova:ensaio-firefox-lacunas,Opus 5.6 · Alto,Opus 5.6 (claude-opus-5-6),[NÃO VERIFICADO],60,140,3,"4 (adotar a versão de outra aba só pelo texto fazia um aluno excluído voltar, pego pelo revisor novo, um motor mais forte talvez evitasse; o conflito falso precisou de 3 voltas porque a 1ª causa achada não era a única, pego repetindo o ensaio; 1ª versão do teste das três gravações passava sem provar, pega por mim; duas horas ditas sem ler o relógio, corrigidas no chat)","5 (build final com TERRA_SEM_WORKERD, que só serve ao dev, e por isso 2 falhas na suíte; fluxo h com os dois navegadores juntos mediu a disputa pela máquina; dois Vites ao mesmo tempo não sobem; script de mutação com erro de codificação; roteiros de papéis com seletores errados; nenhum perdeu dado)","suficiente; 12 fluxos em Firefox real e Chrome, ensaio repetido 4 vezes após os consertos 4/4; 3 defeitos do ensaio e 3 achados do revisor com teste visto falhando antes; 9 mutações pegas; 10 min com 3 abas: 0 gravação de dado parado, Firefox 0,14 s por clique; suíte 1828: 2 falhas pelo build errado, passam com o certo; ~3 h 20, divisão estimada"
```

Motor que rodou: Opus 5.6 · potência [NÃO VERIFICADO] (pedido: Opus 5.6 · Alto; igual no modelo, potência não conferida) — suficiente
