# Relatório: planeta-terrinha-ajustes-2 (relatos de 22 e 23/12/2026)

Base: `main` em 5ff8c02 (merge do PR 27). Ramo `planeta-terrinha-ajustes-2`, um commit por item.
Saídas completas em `docs/kids/verificacao-ajustes-2/` (com `<usuario>` no lugar do nome da pasta do Windows).
Capturas em `docs/kids/capturas-ajustes-2/` (só arquivos FALSOS do jogo; as capturas com arte real ficaram em `com-arte/`, que o git ignora).

**O 007 NÃO foi aplicado.** Sem ele, o site no ar continua funcionando como hoje: os botões novos de arquivar e de
excluir de vez ficam desligados, com uma faixa que diz o que falta (ver «Pendência: falta o 007»).

## Dado real × demonstração

- **Tudo foi testado com dados de demonstração** (crianças Ana, Beto, Lia, Caio; treinos e exercícios inventados),
  com o Supabase FALSO dos testes (`tests/helpers/fake-cloud.mjs`, `tests/helpers/kids-postgrest-falso.mjs`) e com o
  Postgres em memória (PGlite) para o SQL. Nenhum SQL no Supabase real, nenhum conector, nenhum `smoke:nuvem`.
- Arte real foi só LIDA, no Drive: as medidas do item 3 e uma captura do bichinho (item 4) em `com-arte/` (fora do git).
  Nenhum envio, nenhuma conversão, nenhum `kids:enviar`.
- Portanto: **nada aqui foi provado com dado real.** A primeira rodada do Ricardo no site (depois do 007) é o teste real.

## Item por item: a falha antes e a saída depois

| Item | Antes (o teste falhando no código antigo) | Depois |
|---|---|---|
| 1. Música | `1-antes-unidade-musica.txt`: 3 de 3 falham (o estado não existia; `resume()` recusado era engolido e o botão dizia «ligada»; a falha de leitura ficava em cache como silêncio) | `1-depois-unidade-musica.txt` 3/3; `1-depois-navegador-kids-musica-2.txt` 4/4; `1-depois-navegador-kids.txt` 9/9 |
| 2. Sair por criança | `2-antes-navegador-sair.txt`: 4 de 4 falham (não havia «Quem sai?»; Encerrar tirava todas) | `2-unidade-saida.txt` 15/15; `2-depois-navegador-sair.txt` 4/4; fila 8/8; reiniciar 7/7. Mutação (Encerrar tira todas): `2-mutacao-encerrar-todas.txt` falha |
| 3. Pântano | só diagnóstico | `3-medidas-cenarios.txt` (ver seção do item 3) |
| 4. Bichinho no mapa | `4-antes-unidade-bichinho.txt` falha (sem o quadro do bichinho); mutação «nenhum bichinho» derruba os 2 testes de navegador (`4-antes-navegador-bichinho-mutacao.txt`) | `4-depois-unidade-bichinho.txt` 3/3; `4-depois-navegador-bichinho.txt` 2/2 (também com arte real) |
| 5. Resumo | `5-antes-unidade-resumo.txt` falha (não havia resumo para a tela) | `5-depois-unidade-resumo.txt` 4/4 |
| 6. Excluir treino com 2 confirmações | `6-antes-navegador-excluir-treino.txt`: teste 6 falha (esperou a 1ª confirmação, que não existia: excluía num clique) | `6-depois-navegador-kids-admin.txt` 3/3; `56-depois-navegador-admin-ajustes-2.txt` 2/2 |
| 7. Exercícios aposentados | `78-antes-unidade-arquivar-excluir.txt` falha (as regras não existiam) | `78-depois-unidade-arquivar-excluir.txt` 10/10; `78-depois-supabase-007.txt` 6/6; `78-depois-navegador-admin-ajustes-2.txt` 5/5 |
| 8. Arquivar / excluir criança | o mesmo antes do 7 | os mesmos depois do 7; `8-depois-navegador-sair-5.txt` 1/1 (criança arquivada some de Quem joga). Mutações: «excluir sem estar arquivada» no app local (`8-mutacao-so-arquivada-local.txt`) e no SQL (`8-mutacao-so-arquivada-sql.txt`) falham; «um clique só libera» + «aposentados na lista principal» derruba os testes 7 e 8 (`78-mutacao-navegador.txt`) |
| 9. Cartão RR | `9-antes-navegador-selecao-perfil.txt` falha («sem recorte em círculo») | `9-depois-navegador-selecao-perfil.txt` 1/1 |

Cada mutação foi desfeita, e o `git diff` saiu vazio antes do commit.

### 1. A música «não toca»

- **Não reproduziu na Vila** no Chrome sem janela: com um mp3 curto de verdade, a música toca (o teste agora confere
  o estado «tocando»). As causas mais prováveis do relato: (a) o Ricardo estava no **Deserto ou no Pântano, que não
  têm música** no depósito; ou (c) o navegador bloqueou o som e o botão dizia «ligada» mesmo assim.
- Agora o botão diz a verdade (`data-som`): 🔊 Música ligada · 🔇 Música desligada · 🔈 Sem música neste lugar ·
  🔇 O navegador bloqueou o som: toque aqui. Falha de leitura ou de decodificação não fica guardada como silêncio:
  na próxima troca de faixa tenta de novo. Os arquivos de áudio não foram tocados.

| Cena | Música da cena | Música do monstro | O botão mostra |
|---|---|---|---|
| Vila | `vila_musica` ✔ | não tem monstro | Música ligada |
| Gelo | `gelo_musica` ✔ | `gelo_monstro` ✔ | Música ligada |
| Floresta | `floresta_musica` ✔ | `floresta_monstro` ✔ | Música ligada |
| Deserto | ✘ | ✘ | Sem música neste lugar |
| Pântano | ✘ | ✘ | Sem música neste lugar |

### 2. Sair por criança

Com duas ou mais crianças, «Sair» pergunta «Quem sai?» (ninguém marcado no começo; «Todas» marca todas). Só as
marcadas saem; as outras continuam jogando, sem PIN. Encerrar: a sessão vira abandonada (o treino volta na fila) e a
partida salva dela é descartada. Continuar mais tarde: a partida dela fica salva. Só quando ninguém sobra o jogo volta à
administração com PIN. A criança que não gravou fica no grupo com o erro; as outras seguem. Com uma criança, a janela é
a de sempre. Capturas: `sair-quem-sai.png`, `sair-confirmar.png`.

### 4. O bichinho fica no mapa

O monstro derrotado vira bichinho (quadro 5 da tira `monstro_<bioma>_derrotado.png`) no ponto onde estava, depois que a
névoa abriu ali. Depois de recarregar a página, continua. Captura: `bichinho-gelo.png` (tira falsa). Na captura com arte
real (fora do git), o bichinho do yeti saiu um pouco menor que o unicórnio: a altura é fixa (26 px na base do mapa).

### 5. Resumo

Cartão «Resumo de <nome>» acima do histórico, na aba Crianças: treinos concluídos, tempo de aventura, monstros, baús e
figurinhas. Sem jogo: «Ainda não jogou.». Captura: `resumo-ana.png`.

**Consequência da regra (não mudei):** a sessão abandonada (Encerrar) conta **só no tempo**. Os monstros, baús e a
figurinha de uma sessão encerrada no meio NÃO entram no resumo, nem ela conta como treino concluído. A versão para a
criança não está neste lote.

### 6. Excluir treino

Duas confirmações (componente `ConfirmarDuas`, reaproveitado nos itens 7 e 8): «Excluir o treino X?» → «Sim, continuar»,
depois «Tem certeza? O treino sai da lista e das escolhas; o histórico das crianças fica guardado» → «Sim, excluir».
O foco começa em «Não»; Esc e «Não» cancelam; a trava contra duplo clique é síncrona. O treino que está na fila de uma
criança continua recusado. Captura: `excluir-treino-passo-2.png`.

### 7. Exercícios aposentados

A lista principal mostra só os ativos. Os aposentados ficam no cartão «🗄️ Aposentados (N)», com «Voltar a usar» e
«Excluir de vez» (duas confirmações). Se o exercício está num treino ativo, a exclusão é recusada na hora e diz qual
treino. Sem o 007 o botão fica desligado, com a explicação. Os treinos antigos e o histórico guardam o nome e a medida.
Captura: `excluir-exercicio-passo-2.png`.

### 8. Arquivar e excluir criança

«Arquivar <nome>» (uma confirmação): ela sai de «Quem joga», dos avisos da administração e da lista; histórico, fila e
partida salva ficam. Recusado se ela está jogando neste aparelho («Tire X do jogo (botão Sair) antes de arquivar.»).
As arquivadas ficam no cartão «🗄️ Arquivadas (N)», com o resumo, «Voltar a ativas» e «Excluir de vez». Excluir de vez:
1º passo lista o que some (N sessões do histórico, N treinos na fila, a partida salva); 2º passo pede o nome digitado
(maiúscula e espaços não importam). Só criança arquivada pode ser excluída (o app confere e o SQL confere de novo).
Capturas: `arquivadas.png`, `excluir-crianca-passo-2.png`, `sem-007.png`.

### 9. Cartão do administrador (RR)

| Medida | Antes | Depois | Cartão do aluno |
|---|---|---|---|
| Cartão | 632×90 (faixa larga) | 200×254 | 200×254 |
| Caixa do avatar | — | 198×176 | 198×176 |
| Avatar | 60×60, recorte em círculo | 166×166, sem recorte | 166×166, sem recorte |

O destino é o mesmo de antes, em aba nova (o teste confere o `href` e o `target`). Arte: `public/avatars/mestre-ricardo-rr.png`,
1024×1024, 1.777.447 bytes, exibida a 166×166. Capturas: `selecao-perfil-antes.png`, `selecao-perfil-depois.png`.

**O cartão do treinador não mudou** (círculo de 60×60), mas agora divide a linha com o RR e estica até 254 px de altura,
com o avatar pequeno no meio de um cartão alto. Fica para o Vinicius decidir: deixar assim, ou dar ao treinador a mesma
estrutura.

## Item 3: a resolução do Pântano (só diagnóstico; nada enviado, nada convertido)

| Arquivo | Formato | Pixels | Bytes |
|---|---|---|---|
| vila_ia.webp | webp com perda | 6688×3764 | 6.803.326 |
| gelo_ia.webp | webp com perda | 6688×3764 | 6.820.710 |
| floresta_ia.webp | webp com perda | 6688×3764 | 4.954.002 |
| deserto_ia.webp | webp com perda | 6688×3764 | 4.372.192 |
| **pantano_ia.webp** | webp com perda | **3840×2160** | **2.118.458** |
| pantano.png (base) | png | 1672×941 | 3.589.069 |
| arte-17-12/Cenario/Pantano/Pantano_Original.png | png | 1672×941 | 4.251.233 |

- **Causa mais provável:** o Pântano do depósito tem 57% da resolução linear dos outros (3840 contra 6688 de largura).
  No zoom do mapa ele fica visivelmente mais borrado.
- **Escala e máscaras:** o código converte a largura real da imagem para a base 1672×941; as máscaras continuam
  alinhadas (diferença vertical de ~0,06%, a proporção 1,7778 contra 1,7768). Não é desalinhamento.
- **Qual arte está no pantano_ia.webp:** não é a ampliação do Pântano aprovado. É uma **arte nova, «bayou» dourado de
  fim de tarde** (lanternas, cabanas de madeira sobre palafitas, barba-de-velho, árvores vermelhas, pontes com
  corrimão de ferro), com o mesmo desenho de caminhos, pontes, ruínas e cachoeiras. O Pântano aprovado
  (`Pantano_Original.png`) é a versão clara de água turquesa e pontes de madeira simples.
- **Outras artes do Pântano encontradas:** em `arte-17-12/Cenario/Pantano/`, os ladrilhos `Pantano_rXX_cYY.webp` e o
  `Pantano_Original.png`. **Não achei nenhum Pântano em 6688.**

Opções (decisão do Vinicius; nenhuma foi feita):

1. **Usar a versão aprovada em 6688.** Só existe se a ampliação foi feita e está em outro lugar; aqui não achei. Se ela
   existir: custo zero de IA, um envio pelo `kids:enviar`.
2. **Ampliar com IA a arte nova (bayou) para 6688.** Custa créditos; o resultado fica do mesmo tamanho dos outros
   cenários e mantém a arte nova.
3. **Deixar como está.** O Pântano continua mais borrado que os outros no zoom.

(Também vi um defeito antigo, fora do escopo: as marcas de parada conferem a névoa com `n[celulaDoPonto(...)]`, que
usa uma lista como índice. Não mexi.)

## O 007 em linguagem simples

Arquivo: `supabase/migrations/007_kids_arquivar_excluir.sql`. **Não aplicado.** Testado no Postgres em memória,
rodado duas vezes seguidas (pode rodar de novo sem mudar nada).

**O que ele altera:**

1. A tabela das crianças (`kids_praticantes`) ganha a coluna «arquivado» (sim/não). Todas as crianças que existem ficam
   «não arquivadas»: nada muda para elas.
2. A equipe logada passa a poder mudar **só essa coluna** (o nome, o bichinho e a temporada continuam sem edição).
3. Duas funções novas: `kids_excluir_exercicio` e `kids_excluir_crianca`. Só a equipe pode chamar (nem visitante nem
   o público).

**O que ele apaga:** **nada, ao ser aplicado.** As únicas instruções que apagam ficam DENTRO das duas funções, e só
rodam quando o Professor confirma «Excluir de vez»:

- `kids_excluir_exercicio`: apaga 1 exercício, só se ele estiver aposentado e fora de qualquer treino ativo.
- `kids_excluir_crianca`: só se a criança estiver arquivada. Apaga, de uma vez (ou nada, se algo falhar): as sessões
  dela (histórico), os treinos na fila dela, a partida salva dela e, por fim, a própria criança.

Nenhuma tabela é apagada ou renomeada; nenhuma coluna sai; nenhuma atualização em massa. Os 001 a 006 não foram tocados.

## Pendência: falta o 007

Enquanto o 007 não for aplicado no Supabase real:

- a administração mostra a faixa «falta o 007» (`data-kids=faixa-007`) e os botões «Arquivar», «Excluir de vez»
  (exercício e criança) ficam desligados, com a explicação;
- tudo o que já existia continua funcionando (o app reconhece a falta pelo erro do Supabase e não quebra);
- quem aplica é o Claude do Vinicius, depois de revisar o arquivo. Depois de aplicar: recarregar a administração; a faixa
  some e os botões ligam.

## Decisões que tomei sozinho

- «Continuar mais tarde» só de parte das crianças, sem o 006 (sem partida salva no banco), é recusado; de todas, fica
  neste navegador como antes.
- Se descartar a partida salva falha ao encerrar, a janela mostra o erro (a criança não sai pela metade).
- No botão da música, «Sem música neste lugar» vence «bloqueada» (não adianta tocar para liberar um som que não existe).
- O bichinho tem altura fixa de 26 px na base do mapa.
- O nome digitado no «Excluir de vez» não diferencia maiúscula nem espaços repetidos.
- A recusa de arquivar uma criança que está jogando é feita na tela (pelo grupo que está jogando neste aparelho).
- A fila de uma criança arquivada continua contando: arquivar um treino que está na fila dela continua recusado
  («na fila de Ana»).
- O cartão Resumo usa os estilos que já existiam.
- No item 9 só mudaram as classes do cartão RR (nenhum estilo novo).
- «Exercício em uso» é conferido no app (para dizer QUAL treino) e de novo no SQL (para não depender da tela).

## Agentes cegos (sem ver o código, no papel do Professor)

**«Quem sai?» (nota 3 de 5).** Achados, que ficam para o Vinicius (os textos vieram do pedido, e a aparência é decisão dele):

- «Continuar mais tarde» e «Encerrar» se confundem. Custo: trocar 2 textos, ~15 min.
- A confirmação não diz que o Beto continua jogando. Custo: 1 frase, ~10 min.
- «Sim, encerrar» é o botão de destaque. Custo: trocar o destaque para «Não», ~10 min (aparência: decisão dele).
- «Todas» com um menino na lista. Custo: trocar por «Todos» ou «Marcar todos», ~5 min.
- «Marque quem sai.» fica embaixo. Custo: subir a frase, ~10 min.
- «de Lia» e falta de ponto final. Custo: ~5 min.

**«Excluir de vez» (nota 4 de 5).** Corrigi agora só um texto meu, pelo teste primeiro (`8-texto-antes-navegador.txt`:
o teste 8 falha esperando a frase nova; `8-texto-depois-navegador.txt`: 5/5; typecheck, lint e build com código 0 em
`8-texto-depois-*.txt`):

- o 2º passo dizia «sai» em vez de «apaga». Agora: «Tem certeza? Tudo de X será apagado em todos os aparelhos:
  histórico, fila e partida salva. Não dá para desfazer».

O agente também apontou a concordância «guardadas». Conferi no código: o texto já diz «com o histórico e a fila
guardados» (o agente leu errado). Nada a corrigir.

O resto fica para o Vinicius:

- «Arquivar Beto» não explica o que é arquivar antes do clique. Custo: uma dica no botão, ~10 min.
- «Excluir de vez» tem o mesmo peso de «Voltar a ativas». Custo: estilo de perigo, ~15 min (aparência: decisão dele).
- «Voltar a ativas» soa técnico. Custo: trocar o texto, ~5 min.
- O botão desligado não tem dica ao passar o mouse. Custo: ~10 min.
- «2 treinos concluídos» ao lado de «3 sessões» pode confundir (a abandonada conta como sessão). Custo: trocar
  «sessões» por «vezes que jogou», ~10 min.

## Telas novas: o que foi visto

Vistas nas capturas do navegador de teste (Vite com o Supabase falso e arquivos do jogo falsos), não no servidor do
Vinicius: «Quem sai?» e a confirmação, o bichinho, o Resumo, as duas confirmações de excluir treino, os aposentados, as
arquivadas, o «Excluir de vez» com nome, a faixa sem o 007 e a seleção de perfil antes e depois.
**NÃO VERIFICADA NA TELA** com dado real nem no celular: todas elas.

## Fechamento

Saídas `fechamento-*.txt`, uma de cada vez, no código do commit 55835e7 (antes da correção de texto acima, que tem as
próprias saídas):

| Verificação | Resultado | Arquivo |
|---|---|---|
| typecheck | código 0 | `fechamento-1-typecheck.txt` |
| lint | código 0 (0 erros, 0 avisos) | `fechamento-2-lint.txt` |
| build | código 0 | `fechamento-3-build.txt` |
| test:rapido | 1501 passam, 0 falham | `fechamento-4-test-rapido.txt` |
| navegador: todos os `navegador-kids*` + seleção de perfil (13 arquivos) | 53 testes: 52 passam, 0 falham, 1 pulado (a captura opcional) | `fechamento-5-navegador-kids.txt` |
| suíte inteira (`test:all`, com build) | 1619 testes: 1616 passam, **1 falha**, 2 pulados; ~38 min | `fechamento-6-test-all.txt` |

**A falha da suíte:** `navegador-kids-monstro.test.mjs` («sacudiu (viu os quadros 0)»). É um teste de relógio medido
de fora do navegador, num arquivo que este ramo não mexeu (nem o teste, nem o jokenpô, nem a tela do zoom). Rodei o
arquivo sozinho mais três vezes:

| Rodada | Resultado |
|---|---|
| no passo 5 do fechamento | passa |
| na suíte inteira | falha: «sacudiu (viu os quadros 0)» (a leitura perdeu os quadros da sacudida) |
| sozinho, logo depois da suíte | falha: «a maldição saiu em ~1 s (2548 ms)» (o limite é 2500 ms) |
| sozinho, 2ª e 3ª vez, com a máquina parada | passa, passa |

Conclusão: instabilidade de tempo (as duas falhas são diferentes, e as duas são de relógio), não defeito do lote.
Não mexi no teste. Custo para tirar a instabilidade: medir o tempo dentro da página (o motor contaria os quadros e o
tempo da maldição) em vez de ler de fora, ~1 h. Fica registrado em `fechamento-6b-monstro-sozinho*.txt`.

As três falhas conhecidas sem build (html-renderizado, titulo-pagina, kids-arquivos-fora-do-site) não apareceram,
porque a suíte rodou depois do build.

- Processos: nenhum Chrome sem janela nem Vite ficou aberto (conferido pela linha de comando dos processos depois da
  suíte; só sobraram os `node` do leitor de PDF do editor, que não são meus).
- `git status` limpo depois de cada commit.

## Calibração (M-20261224-01, nova:kids-lote-admin-jogo)

- Pedido: Opus 5.5 · Alto. Rodou: Opus 5.5 (do próprio contexto). Potência: [NÃO VERIFICADO].
- Tempo: das 13:27 às ~16:15, ~95 min de código e ~75 min de verificação (a suíte inteira levou 38 min). Uma volta.
- Erros de julgamento: 3. A ordem alfabética num teste; as colunas da sessão no ensaio do 007; aceitei o achado
  «guardadas» do agente sem conferir antes (o texto já estava certo). Todos pegos por mim, antes do commit.
- Erros de ferramenta: 3. Um script de edição falhou num arquivo com CRLF; o bichinho «raposa» não existe (troquei
  por «unicornio-azul»); um comando com aspas quebrado. Nenhum afetou o código entregue.
- Decidi sozinho: ver «Decisões que tomei sozinho».

Motor que rodou: Opus 5.5 · potência [NÃO VERIFICADO] (pedido: Opus 5.5 · Alto; igual) — suficiente
