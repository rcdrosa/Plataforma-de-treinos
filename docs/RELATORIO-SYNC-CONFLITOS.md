# Relatório · plataforma-sync-conflitos (M-20261231-01)

Branch `plataforma-sync-conflitos`, criada da `main` 3738c82 em 01/01/2027 às 02:05. Saídas completas em
`docs/verificacao-sync/` e capturas em `docs/capturas-sync/`.

## Resumo

| Item | O que mudou | Prova |
|---|---|---|
| 1 (ALTO, D1) | Quando este computador e outro mudam o mesmo documento, a nuvem junta **por aluno** (ou por treino, exercício…): o que só um lado mudou entra; só a mesma parte mudada dos dois jeitos vai para a tela «Alterações guardadas neste computador» (Segurança dos dados, só administrador) | testes (i)–(vi) e 3 cenários Chrome × Firefox pela tela; mutação manual; revisor novo |
| 2 (ALTO) | A fila da nuvem (e agora também a base) é uma só por navegador: cada aba relê antes de gravar e aplica só o que ela mudou | 6 testes com duas abas; mutação manual; medição do PR 32 |
| 3 (médio, D2) | Faixa «Enviando para a nuvem…» e depois «Salvo na nuvem» por 3 s (`SALVO_NA_NUVEM_MS`, em `CloudGate.tsx`) | teste de navegador e 3 capturas |
| 4 (baixo, D3) | O cartão do backup diz que a cópia tem a plataforma de treinos e que o Planeta Terrinha fica só no banco da nuvem | teste de navegador |
| 5 (médio, D4) | Não arquiva criança com partida salva; sem conseguir conferir, recusa e diz que não conferiu | 4 testes com repositório falso e 1 de navegador, com captura |
| 6 (baixo) | Marca de parada só onde a névoa já abriu | teste de navegador |

## 1.1 Inventário dos documentos sincronizados

A sincronização manda cada documento inteiro com versão otimista. O histórico de treinos (`terra-historico-treinos`)
não entra aqui: ele vai registro por registro, cada um com id, e já não tinha esse problema.
Classes: (a) lista de itens com id; (b) mapa por id (de aluno, de treino, chave composta); (c) valor único.
A prova está no código: cada linha de `REGRAS_JUNCAO` em `src/funcionalidades/nuvem/juncao-documentos.mjs` diz onde
fica a unidade, e a lista completa vem de `SYNCED_DOCUMENT_KEYS`. Conferido rodando
`temRegraDeJuncao(chave)` para cada chave: 19 com regra, 10 sem.

| Documento | Classe | Unidade da junção (o que vai para a fila num conflito verdadeiro) | Dentro da unidade |
|---|---|---|---|
| terra-alunos | (a) | o aluno (`id`) | campo a campo; XP somado (o que cada lado ganhou, sem contar 2 vezes a mesma recompensa); `xpRewardIds` como conjunto; número de remoção nunca repetido |
| terra-treinadores-v1 | (a) | o professor (`id`) | `practitionerIds` e `practitionerIdsArquivados` como conjunto; o resto, campo a campo |
| terra-exercicios-catalogo | (a) | o exercício (`id`) | inteiro |
| terra-biblioteca-treinos | (a) | o treino (`id`) | inteiro |
| terra-exercicios-quarentena-v1 | (a) | o exercício arquivado (`exercise.id`) | inteiro |
| terra-treinos-quarentena-v1 | (a) | o treino arquivado (`workout.id`) | inteiro |
| terra-exercicios-filtros-v1 | (b) | o filtro (chave), com a lista por `id` | inteiro por item |
| terra-exercicios-notas | (b) | a nota (chave composta) | inteiro |
| terra-treinos-arquivados-v1 | (b) | o treino (`workoutId`) | inteiro |
| terra-planos-ciclo | (b) | o aluno | `completed` como multiconjunto (as duas conclusões ficam); `workoutSnapshots` por chave |
| terra-registro-frequencia | (b) | o aluno | datas como multiconjunto; datas iguais dos dois lados são conferidas pelo histórico (ver decisões) |
| terra-exercicios-cargas | (b) | o aluno | por exercício, multiconjunto de cargas |
| terra-exercicios-substituicoes | (b) | o aluno | lista por `id` |
| terra-conquistas-catalogo-v1 | (a) dentro de `definitions` | a conquista (`id`) | inteiro |
| terra-conquistas-ativacoes-v1 / -teste-v1 | (a) dentro de `activations` | o aluno (`practitionerId`) | vale a ativação mais antiga |
| terra-conquistas-inventario-v1 | (a) dentro de `inventories` | o aluno | itens por `id`, vale a conquista mais antiga |
| terra-conquistas-notificacoes-v1 | (a) dentro de `profiles` | o aluno | eventos por `eventId`; «visto» ganha |
| terra-xp-recompensas-v1 | (a) dentro de `profiles` | o aluno | `knownIds` de cada fonte como conjunto |
| terra-perfil-administrador-v1 | (c) | o documento inteiro | sem junção: igual a antes |
| terra-pin-padrao-v1, terra-limpeza-privacidade-v1 | (c) | o documento inteiro | sem junção: igual a antes |
| terra-demo-* (5 chaves) | (c) | o documento inteiro | marcadores da demonstração; sem junção |
| terra-versao-minima-v1 | (c) | — | só sobe (versão mínima do site); sem junção |
| terra-base-zerada-v1 | (c) | — | o app só lê |

## Item 1: junção por aluno (D1)

**Antes** (`docs/verificacao-sync/item1-antes.txt`, motor da `main` com os testes novos): 5 falhas. (i) e (i') A muda o aluno X e B o Y: um dos dois sumia; (ii) mesmo aluno: não havia tela; (iii) cenários 1 e 3: conclusão sumia. Passaram já antes: (iii) cenário 2, (iv) (que é «igual a antes» por definição), (v) e (vi). Para (vi) fiz uma mutação depois (tirei a conferência do nome digitado): o teste falha (`item1-mutacao-vi.txt`).

**Depois**: 61/61 nos arquivos mexidos (`item1-depois.txt`); 17/17 no arquivo da junção depois dos achados do revisor (`revisor-depois.txt`).

**Mutação manual** pedida («juntar só o lado local»): `juntarDocumento` devolvendo o texto local, 6 de 14 falham (`item1-mutacao.txt`); desfeita e conferida com `git diff`.

**Ponta a ponta pela tela** (`tests/navegador-nuvem-juncao.test.mjs`, nuvem falsa com estado, dois navegadores «Chrome» e «Firefox», o Chrome com a aba do administrador e a do aluno): cenário 1 (Firefox velho conclui sem recarregar), 2 (Firefox recarrega e conclui) e 3 (Chrome conclui sem rede; Firefox conclui; a rede volta). Nos três: histórico, frequência e ciclos iguais ao total na nuvem e nos dois navegadores, XP igual em todos e nunca menor que 900 por conclusão, nada em «Alterações guardadas». Saída: `item1-e2e.txt` e `item1-e2e-2.txt` (duas rodadas, 6/6/6 e XP 6900 nos três lugares).

Esse ensaio achou dois defeitos que **já existiam na `main`** (conferido rodando o teste novo contra o motor de 3738c82: falha igual):
1. A base (`terra-nuvem-base-v1`, a versão que este navegador conhece de cada documento) era gravada inteira por cada aba. A aba do administrador apagava a versão que a aba do aluno acabou de enviar; ao reabrir, a aba do aluno guardava o documento inteiro como conflito e a conclusão saía da tela. Agora vale a versão maior, documento por documento (`base-abas-antes/depois/mutacao.txt`).
2. O que uma aba deixava na fila (fechada logo depois de gravar, ou escondida, com o relógio atrasado pelo Chrome) só subia quando alguém recarregava. Agora a outra aba aberta envia na rodada dela (`pendencia-outra-aba-antes/depois.txt`).

**Revisão do diff por revisor novo** (sem ver o meu raciocínio), procurando caminho que apague ou sobrescreva: 3 achados com prova, todos consertados com teste que falhou antes (`revisor-antes.txt`):
1. «Usar esta versão» trocava a parte inteira pela cópia antiga e apagava o que mudou depois (XP e recompensa ganhos depois sumiam). Agora aplica só o que a versão guardada mudou em relação à base dela.
2. Duas abas criando a frequência sem base dobravam as datas. Sem base, a junção fica com a contagem maior de cada data, e o histórico confere depois.
3. Conquista especial ligada nos dois lados contava 3000 de XP duas vezes.
O revisor conferiu como certos: o valor daqui sempre é guardado antes de a nuvem ser aplicada; o texto da base nunca é usado velho (confere o hash); nenhum número de remoção repete; «Descartar» só tira o item escolhido. Dois achados menores ficaram (ver «O que não tem prova»).

**1.5 painéis coerentes**: os 3 cenários conferem histórico, frequência, ciclos e XP na nuvem e nos dois navegadores depois de recarregar.

**Tela** (`navegador-nuvem-alteracoes-guardadas.test.mjs`, capturas `alteracoes-guardadas-1..4.png`): aparece com documento, aluno, hora e resumo legível (sem PIN); a barra avisa «Há alterações guardadas neste computador. Veja em Segurança dos dados.»; «Descartar» pede duas confirmações, a 2ª com o nome digitado (nome errado deixa o botão desligado; Cancelar não apaga); «Usar esta versão» vale aqui e na nuvem e a tela some.

**Avaliação cega** (agente que só viu as 4 capturas, no papel do administrador): entendeu «Descartar», «Sim, quero descartar» e «Cancelar»; «Usar esta versão», «Confirmar» e «Confirmar descarte» ficaram «mais ou menos». Consertei 2 frases que podiam levar a erro (o que «Usar» troca; «terra-alunos» parecia apagar todos os alunos). O resto vai como proposta para o Vinicius (abaixo), porque muda layout ou comportamento.

## Item 2: fila com várias abas

`navigator.locks` não foi usado: a gravação da fila (`saveQueue`) é síncrona e é chamada de dentro do motor em muitos pontos; o lock do navegador é assíncrono. Usei o plano B: logo antes de gravar, relê a fila guardada e aplica só o que esta aba mudou (pendências tocadas, conflitos novos, limpezas). O mesmo vale agora para a base.

**Antes**: 4/4 falham contra o motor da `main` (`item2-antes.txt`). **Depois**: 6/6 (`pendencia-outra-aba-depois.txt`, inclui a base e a pendência de outra aba). **Mutação** (sem a releitura): 3 de 4 falham (`item2-mutacao.txt`; o teste de exclusão passa porque as exclusões já tinham releitura própria desde o PR 32).

Um teste do Item 2 mudou de forma: «o que a outra aba marcou continua na fila» virou «sai da fila só depois de chegar à nuvem», porque agora a aba que envia leva junto o que a outra deixou. A garantia (nada some) é a mesma.

**Medição do PR 32** (`medicao-item2.json` e `.txt`, 6 min: 1 aba parada e depois 3 abas, com um aluno concluindo um treino). Parado, sem mudança na tela, nenhuma chave de dado é gravada (`terra-alunos`, histórico, frequência…): continua em zero. As duas chaves do próprio motor (`terra-nuvem-base-v1` e `terra-nuvem-fila-v1`) são gravadas uma vez a cada rodada de 30 s, **igual à `main`**. Comparando com a medição do lote final (`docs/verificacao-lote-final/a3-medicao.json`):

| | 1 aba, ~3,5 min | 3 abas, fim |
|---|---|---|
| `main` (A3) | base 10 · fila 11 | fila 13 / 38 |
| esta branch | base 10 · fila 11 | fila 13 / 37 / 15 |

A chave nova `terra-nuvem-base-valores-v1` é gravada só na carga (2 vezes com 1 aba). Não gravar a base e a fila quando nada mudou seria uma melhoria pequena; não fiz, porque já era assim e não é pedido.

## Item 3: «Enviando para a nuvem…» / «Salvo na nuvem» (D2)

**Antes** (`item3-antes.txt`): o teste espera «Enviando para a nuvem…» depois de cadastrar um exercício com a rede lenta, e falha. **Depois** (`item3-depois.txt`): a faixa mostrou exatamente «Enviando para a nuvem…», depois «Salvo na nuvem», depois nada; uma leitura da nuvem sem mudança não mostra nada nem envia nada; sem internet, o aviso de hoje. Capturas: `indicador-1-enviando.png`, `indicador-2-salvo.png`, `indicador-3-sem-internet.png`. Modo local: o componente só existe com a nuvem ligada (não mudou). Avisos de erro, conflito e alterações guardadas vêm antes.

## Item 4: texto do backup (D3)

**Antes** (`item4-antes.txt`): o cartão dizia «Backup integral de alunos, treinos…». **Depois** (`item4-depois.txt`, 6/6): «A cópia tem os dados da plataforma de treinos deste computador: alunos, treinos, históricos, cargas, pontos, conquistas e imagens especiais. O jogo Planeta Terrinha (crianças, fila, histórico, baús e partidas) não entra na cópia: ele fica só no banco de dados da nuvem.» Mudei também a ajuda de gerar e de restaurar e a dica do tutorial, no mesmo tom. O Kids não entrou no backup. Nenhum outro teste lia o texto antigo.

## Item 5: arquivar criança com partida salva (D4)

`arquivarCrianca` lê a partida salva da criança pela leitura que já existe (`lerPartida`) antes de gravar. Partida com estado: recusa com «Há uma partida salva de <nome>. Termine ou encerre essa partida antes de arquivar.» Sem a 006, ou com erro de rede: recusa com «Não deu para conferir se há uma partida salva de <nome>…». Sem tabela nova, sem SQL.

**Antes** (`item5-antes.txt`): 6 falhas. **Depois**: 18/18 (`item5-depois.txt`). Navegador: `navegador-kids-admin-ajustes-2` 5/5 (o teste 8 agora vê a recusa, encerra a partida e arquiva), `navegador-kids-admin` 3/3, `navegador-kids-sair` 7/7. Captura: `arquivar-recusado-partida-salva.png`.

## Item 6: marca de parada (já no primeiro commit)

**Antes** (`item6-antes.txt`): 0/1, a marca aparecia sob a névoa (o índice da célula estava trocado). **Depois** (`item6-depois.txt`): 1/1.

## Fechamento

- typecheck: exit 0 (`final-typecheck.txt`). lint: 0 erros, 1 aviso que já existia na `main` (`estadoGravacao` em `tests/navegador-kids-mapas.test.mjs`; `final-lint.txt`). O lint pegou um erro meu no Item 3 (`setState` dentro do efeito); consertei e rodei o teste do indicador de novo. build: exit 0 (`final-build.txt`).
- test:rápido: 1656 testes, 1656 passam, 0 falham, 1 pulado (precisa do `build:pages`) (`test-rapido-base.txt`).
- Suíte inteira depois do commit do Item 1: interrompida por mim (`suite-apos-item1.txt`, 1283 testes vistos). Os testes de navegador que abrem um endereço interno direto (`/treinador/…`) davam 404: o meu modo `TERRA_SEM_WORKERD` não tinha a regra do Worker que manda esses endereços para a página principal. Consertei (`vite.config.ts`, só nesse modo) e rodei sozinhos os que falharam: `navegador-base-vazia` 4/4, `navegador-conquistas-reais` 10/10, `navegador-acesso-alunos` 4/5.
- Suíte inteira no fim (`suite-final.txt`, com `TERRA_SEM_WORKERD=1` e 120 s por teste): **1795 testes, 1791 passam, 2 falham, 2 pulados**. As duas falhas, rodadas sozinhas:
  - `navegador-acesso-alunos` F2: falha também sozinha; precisa do D1 local (`/api/workout-history`), que só existe no Worker, bloqueado neste PC (ver «O que não tem prova»).
  - `navegador-kids-monstro` «encontro completo»: falha também sozinha (`sozinho-monstro.txt`) **e também com os arquivos do Item 6 voltados aos da `main`** (`sozinho-monstro-sem-item6.txt`): o teste olha os quadros da animação do jokenpô e, neste PC, só viu o quadro 0. Não vem desta branch; não consertei.

## Decisões que tomei sozinho

1. **`TERRA_SEM_WORKERD=1`**: o Controle Inteligente de Aplicativos do Windows bloqueia o `workerd.exe` neste PC. Com a variável, o Vite sobe sem o Worker/D1 (que o app com a nuvem não usa) e repete a regra de endereços do Worker. Sem a variável nada muda; o CI não usa.
2. **Frequência conferida pelo histórico**: quando os dois lados marcam o mesmo dia, ou não há base, a quantidade de datas é corrigida pelos registros do histórico daquele dia, na carga seguinte.
3. **Documento criado dos dois lados** (`semNuvem`): junta a partir de uma base vazia, em vez de guardar o documento inteiro.
4. **Chave nova `terra-nuvem-base-valores-v1`** (classe `exclude`, só deste navegador): o texto da base de cada documento, com teto de 1.000.000 de caracteres. Passou do teto: aquele documento volta ao jeito antigo (inteiro na fila). Não precisa de migração: sem ela, a junção começa na próxima vez que o documento vier da nuvem.
5. **Conquistas**: vale a ativação mais antiga; notificação «vista» ganha de «não vista».
6. **Número de remoção**: reserva daqui que choca com outra já na nuvem é recusada (volta à da nuvem), e a exclusão de vez responde «conflito» e tenta de novo (`recusadasNaJuncao`).
7. **Sem base, contagem maior** em datas e cargas (sem somar), para não dobrar.
8. **«Usar esta versão» junta** (aplica só o que a versão guardada mudou em relação à base dela), em vez de trocar a parte inteira. Item antigo, sem base guardada: troca como antes, com o aviso «deixa de valer».
9. **Base e pendências compartilhadas entre abas**: vale a versão maior; a aba que envia leva o que outra aba deixou na fila.
10. **2ª confirmação do Descartar** pede o nome técnico do documento (ex.: `terra-alunos`), como o prompt pediu, com uma frase dizendo que só a versão guardada é apagada.
11. **Texto do Item 4** fala do Planeta Terrinha como «só no banco de dados da nuvem»; no modo local (sem nuvem) o Kids não funciona, então a frase só vale para o modo nuvem, que é o usado.
12. **Teste 8 do Kids** adaptado à D4: antes arquivava uma criança com partida salva; agora confere a recusa, encerra a partida e arquiva.

## O que não tem prova

- **`navegador-acesso-alunos` F2** (excluir um registro do histórico no modo local) falha neste PC porque a exclusão chama `/api/workout-history`, que só existe no Worker (D1), bloqueado aqui. O diff desde 3738c82 não toca nessa parte (`use-app-controller.tsx` e `excluir-registro-historico.mjs` não mudaram). Os outros testes que usam essa API (`navegador-treinos`, `navegador-celebracao-treino`) podem falhar aqui pelo mesmo motivo. O CI só roda na `main`, depois do merge.
- **Achados menores do revisor, sem conserto**: (a) exclusão de vez aqui e mudança de XP do mesmo aluno lá: o nome volta da nuvem por um instante e a nova tentativa termina a exclusão; (b) uma aba pode tirar da fila uma pendência que outra aba pôs no mesmo instante, e ela volta na próxima gravação. Nenhum perde dado.
- **Frequência sem base** fica certa só na carga seguinte de quem juntou: entre uma coisa e outra (minutos, ou até recarregar), um painel pode mostrar uma data a menos. O histórico e o XP não ficam errados.
- **Marca «reservasRecusadas» velha** pode fazer uma exclusão de vez tentar uma vez a mais. Sem efeito no dado.
- **Navegadores de verdade**: «Chrome» e «Firefox» nos testes são dois perfis do Chrome sem janela. Firefox real não foi testado.
- **Supabase real**: nada foi rodado contra ele (nem leitura).

## Propostas para o Vinicius (não feitas: mudam a tela ou o comportamento)

Da avaliação cega da tela «Alterações guardadas»:
1. Mostrar a versão atual (a que vale) ao lado da guardada, para comparar antes de escolher.
2. A faixa do topo cobre o título da tela e repete «Veja em Segurança dos dados» quando a pessoa já está lá. Opção: nessa tela, a faixa diz «Há 1 alteração esperando sua decisão abaixo.», ou some.
3. «Usar esta versão» tem uma confirmação só, e também substitui o que o outro computador gravou naquela parte. Opção: o mesmo peso do Descartar (duas confirmações).
4. Botões «← Menu» e «Registrar erro» ficam por cima do cartão quando se rola a página (já era assim nas outras telas).

## Dados reais × demonstração

Tudo aqui foi com **dados de demonstração**: nuvem falsa no próprio computador (com estado), alunos e treinos criados pelos testes. Nenhum dado real da academia nem do Planeta Terrinha foi lido ou gravado. Nada foi rodado contra o Supabase real.

## Calibração (M-20261231-01)

- Classe: nova:sync-juncao-conflitos. Pedido: Opus 5.6 · Alto. Rodou: Opus 5.5 (`claude-opus-5-5`), potência [NÃO VERIFICADO]; o motor não mudou durante a sessão.
- Tempo: das 02:05 às 07:14 (cerca de 6 h). Divisão estimada: ~120 min de código e ~240 min de verificação (suítes, ensaios de navegador, medição, revisor e avaliação cega).
- Voltas: 1 (um pedido, sem volta do Vinicius).
- Testes que falharam por erro meu: o teste do indicador usava a troca de PIN, que recarrega a página; o E2E esperava uma ordem fixa de recarga; o lint pegou `setState` dentro do efeito no Item 3.
- Erros de julgamento: (1) «Usar esta versão» trocando a parte inteira e (2) datas dobradas sem base, pegos pelo revisor novo; um motor mais forte talvez evitasse. (3) Não vi que a base, como a fila, era compartilhada entre abas; pego pelo E2E (o defeito já existia). (4) O atalho `TERRA_SEM_WORKERD` sem a regra de endereços do Worker; pego pela suíte. (5) Texto «O resto não muda» enganoso; pego pelo revisor.
- Erros de ferramenta: suíte depois do Item 1 interrompida por mim (estouros de tempo por causa do atalho sem a regra de endereços); Vite que eu subi à mão ficou aberto e derrubou um teste; captura do Kids salva sem rolar até o aviso; capturas a mais gravadas pelo teste do Kids (apagadas).

Motor que rodou: Opus 5.5 · [potência NÃO VERIFICADA] (pedido: Opus 5.6 · Alto; diferente) — suficiente
