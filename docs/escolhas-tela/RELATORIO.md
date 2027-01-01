# Escolhas de tela: o que mudou (bloco M-20270101-01)

Ramo `plataforma-escolhas-tela`, a partir da `main` em fc6d96a. Nada foi publicado e nenhum merge foi feito.
As saídas completas estão em `docs/verificacao-escolhas/` e as capturas em `docs/escolhas-tela/capturas/`.

## Resumo

- **Tudo da lista foi feito**, um commit por item, e cada teste foi visto falhando antes da correção.
- **A publicação do site está travada por um teste, não pelo site.** Ele falhava em todo dia 1 do mês. O conserto está também num PR pequeno, separado.
- **Uma revisão independente achou um erro sério no item E6, já corrigido:** depois de fechar e reabrir o treino, a tela mostrava 20 kg e o
  registro gravava 10 kg.
- **A cópia de segurança com senha agora tem prova no Firefox do Playwright.** No Firefox baixado da Mozilla continua sem prova.
- **Três decisões são suas** (seção 5).

## 1. Tabela por item

| Item | Situação | O que muda para quem usa | Prova | Commit |
|---|---|---|---|---|
| 0 · teste do dia 1 | feito | nada; destrava a publicação | falhou com a data simulada em 01/02 e passa nas 5 datas (seção 1.1) | 21889eb |
| E3 · «Usar esta versão» | feito | pede duas confirmações, a segunda com o nome digitado, como «Descartar» | uma só não aplica, as duas aplicam, cancelar não aplica; sem a 2ª confirmação o teste falha | 653312a |
| E2 · faixa em Segurança dos dados | feito | «Há N alterações esperando sua decisão abaixo.», sem cobrir o título | `e2-antes-falha.txt`, `e2-depois-passa.txt` | cace0a8 |
| E4 · espaço no fim da página | feito | o «⋯» do último treino abre e o «Salvar» de Exercícios fica à vista | clique do mouse em 1366×768 e 390×844 | 208818d, f4aa81b |
| E7 · tela «bloqueado» | feito | uma frase nova abaixo de «Tentar de novo» | `e7-antes-falha.txt`, `e7-depois-passa.txt` | d01cbd8 |
| E9 · senha do baú | feito | «A senha tem até 12 algarismos.» O limite não mudou | `e9-antes-falha.txt`, `e9-depois-passa.txt` | 2fd3139 |
| E1 · versão atual ao lado | feito | cada item mostra a versão guardada e a que vale agora | mesma função de resumo nos dois lados; o PIN não aparece em nenhum | 9cf40de |
| E5 · fim da prescrição | feito | o perfil diz «Prescrição concluída» em vez de «Iniciar treino A» | registros, frequência, XP e ciclo iguais antes e depois | a29ce78 |
| 7B · quem vê a faixa | feito | aluno e treinador não veem mais «Há alterações guardadas…» | três capturas; o conflito continua na fila | 0346cac |
| 7C · mesmos nomes | feito | «Treinos ocultos» e «Exercícios aposentados» | nomes comparados com os da aba de origem | 977ef40 |
| E6 · fechar o treino no meio | feito | os blocos marcados voltam ao reabrir | fluxo j nos dois navegadores; mutações das regras (a) e (d) pegas | 836c44d, eb7754e |
| 9 · cópia com senha no Firefox | prova feita no Firefox do Playwright | nada muda | seção 1.3 | 61f8733 |

Cada mudança de tela tem captura no Chrome e no Firefox do Playwright. Os roteiros são `tests/ensaio/escolhas.ensaio.mjs` e `escolhas-bau.ensaio.mjs`.

### 1.1 Item 0: o teste que quebrava no dia 1

O teste F2 apaga o registro mais recente da aluna. Ele supunha que o de hoje, às 08h, era mais novo que o do dia 1, às 10h. No dia 1 os dois são
do mesmo dia e a ordem se inverte. A tela sempre esteve certa. Troquei as horas: o do dia 1 às 08h, o de hoje às 10h.
Os registros do GitHub confirmam que essa foi a única falha nos PRs 34 e 35.

Para simular a data sem mexer no relógio do Windows criei `tests/helpers/data-simulada.mjs`. Ele só age com uma variável que o site não lê.

| Teste | 01/02/2027 (dia 1) | 02/02/2027 (dia 2) | 31/01/2027 (último dia) | 01/01/2028 | 29/02/2028 |
|---|---|---|---|---|---|
| F2, antes do conserto | **falha** | passa | não rodei | não rodei | não rodei |
| F2, depois | passa | passa | passa | passa | passa |
| Sem navegador, 1693 | 0 falhas | 0 falhas | 0 falhas | 0 falhas | 0 falhas |
| Com navegador, 86 em 29 arquivos | 0 falhas | 0 falhas | 0 falhas | 0 falhas | 0 falhas |

- «Sem navegador» são os 1693 testes que não abrem o Chrome. «Com navegador» são os 29 arquivos da plataforma de treinos.
- 31/01/2027 é um domingo: cobre também o primeiro dia da semana e um mês de 31 dias.
- **Ficaram de fora** os arquivos de navegador do Planeta Terrinha: ali a data só serve de carimbo de hora.
- Janelas que o próprio site abre usam a data de verdade nesse ensaio.

**Nenhum outro teste tem essa armadilha e nenhum defeito do site por causa de data apareceu.** O conserto está também no
[PR 36](https://github.com/rcdrosa/Plataforma-de-treinos/pull/36), em rascunho, só com esse commit. Ele destrava a publicação sem esperar este bloco.

### 1.2 O que você pediu por escrito

**E5: o que «Iniciar treino A» fazia no fim do plano.** Era resíduo. O botão só abria a aba Treino, com «Fale com seu treinador para uma nova
prescrição». Não havia treino livre nem recomeço do ciclo por ali. Perfis de teste que podem repetir o ciclo continuam como antes.

**7B: quem vê a faixa.** O administrador e a escolha de perfil, onde ninguém entrou ainda. A regra usada é a que já existia: quem pode abrir
Segurança dos dados. Um administrador dentro do perfil de um aluno também não a vê. Sem internet, sessão expirada e «Salvo na nuvem» não mudaram.

**7C: o que é `terra-treinos-arquivados-v1`.** É outra lista, por isso ficou «Treinos arquivados». Guarda uma cópia de todo treino que já saiu da
biblioteca, para que prescrições antigas ainda o mostrem. Não tem aba própria (`src/funcionalidades/treinos/operacoes-treino.mjs`).

**E1: quando aparece «versão atual indisponível».** Em nenhum documento por regra fixa. Aparece quando ele não existe neste navegador ou não dá para ler.

**E6: onde ficam as marcas.** Só no navegador em que o aluno treinou, na chave `terra-blocos-marcados-v1`. Não vão para a nuvem nem para a cópia
de segurança. Guardam o id do aluno, o treino, a prescrição e os blocos marcados; sem nome, sem PIN. Em outro computador o treino começa do zero.

**O que a revisão independente achou no E6 e no E4, já corrigido com teste que falhava:**

- o registro levava a carga do último treino concluído, e não a que o aluno tinha acabado de salvar. Agora ele usa a mesma ordem da tela em
  todo treino, não só nos reabertos;
- trocar de treino e voltar devolvia as marcas, contra a regra;
- um aluno concluir numa aba apagava as marcas de outro aluno em outra aba;
- com o navegador sem espaço, marcar um bloco derrubava a tela;
- o espaço do fim criava rolagem à toa no criador de treino e somava 76 px no celular do aluno.

### 1.3 Item 9: cópia de segurança com senha

- **Não há Firefox da Mozilla** em Program Files nem em Program Files (x86). Não instalei nada.
- **No Firefox do Playwright 162 o fluxo inteiro passou**, como no Chrome 159: baixar, recusar senha errada, verificar, restaurar e mandar para a
  nuvem falsa. O Windows, que bloqueou um arquivo desse Firefox à 01h17, não o bloqueou às 04h14. A proteção do Windows estava ligada e não foi tocada.

O que o código usa do navegador, em `src/funcionalidades/backup/`:

| Recurso | Onde | No Firefox |
|---|---|---|
| Criptografia (PBKDF2 com 600 mil voltas, AES-GCM, SHA-256) | `exportacao-backup.mjs:56,68`, `verificacao-backup.mjs:22` | igual; 61 ms aqui, 70 ms no Chrome |
| Sorteio (`getRandomValues`, `randomUUID`) | `exportacao-backup.mjs:66,68` | igual, se o Windows não bloquear o arquivo |
| Lista de bancos locais (`indexedDB.databases`) | `exportacao-backup.mjs:64` | **só existe desde o Firefox 126, de maio de 2024**. Em versão mais antiga a cópia é recusada com aviso |
| Arquivo e download (`Blob`, link, endereço apagado logo depois) | `exportacao-backup.mjs:71`, `componentes/DataSecurityBackup.tsx:36` | baixou 20 MB sem falha; versões antes da 50 tinham defeito nisso |
| Ler o arquivo escolhido (`file.text`) | `verificacao-backup.mjs:38` | igual |
| Aviso entre abas (`BroadcastChannel`) | `restauracao-backup.mjs:53` | existe; não testei a restauração com duas abas abertas no Firefox |

Fontes: [notas do Firefox 126](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/126) e
[defeito 1282407 da Mozilla](https://bugzilla.mozilla.org/show_bug.cgi?id=1282407).

## 2. O que NÃO tem prova

- O Firefox baixado da Mozilla, em qualquer item.
- Celular de verdade: as telas de 390 px foram simuladas no computador.
- O Supabase real, rede lenta e dados reais.
- As marcas do E6 com o mesmo aluno aberto em duas abas ao mesmo tempo: pela leitura, vale a última que gravou.
- O teste do dia 1 rodando no próprio GitHub: só a publicação, depois do merge, mostra isso.

## 3. Dados reais × demonstração

Tudo com dados de demonstração e nuvem falsa. Nenhum SQL, nada contra o Supabase real, nenhum dado de praticante.

## 4. Verificação final

| Verificação | Resultado |
|---|---|
| Tipos e lint | sem erro; 1 aviso antigo em `navegador-kids-mapas.test.mjs:45` |
| Build, feito sem `TERRA_SEM_WORKERD` | passou e foi validado (`final-build.txt`) |
| Suíte inteira, 120 s por teste | 1841 testes: 1839 passam, 0 falham, 2 pulados (`final-suite.txt`) |
| Ensaio geral, fluxos a a g, i, j e l, Chrome e Firefox | sem falha (`ensaio-plataforma.txt`) |
| Ensaio das escolhas, nos dois | sem falha (`ensaio-escolhas.txt`, `ensaio-escolhas-bau.txt`) |
| Mutações: E3 sem a 2ª confirmação; E6 registrando ao fechar; E6 sem conferir os blocos | os testes pegaram as três; desfeitas |

Depois da suíte só mudaram testes e documentos. Os testes que mudaram rodaram de novo nas 5 datas.

## 5. Escolhas para o Vinicius

| # | Escolha | Recomendo | Custo |
|---|---|---|---|
| 1 | Guardar as marcas de **vários alunos** ao mesmo tempo. Hoje, como você pediu, abrir o treino de outro aluno no mesmo navegador descarta as do anterior, mesmo sem ele marcar nada. Num computador dividido isso vai acontecer todo dia | **SIM** | ~30 min |
| 2 | Dar validade às marcas. Hoje um bloco marcado na segunda volta marcado na quinta e conta no registro de quinta | **SIM**, só valem no mesmo dia | ~20 min |
| 3 | No fim do plano, tirar a frase «Toque numa sessão para escolher o treino», que já não vale | **SIM** | minutos |

## 6. Achados fora da lista, não consertados

| Achado | Custo |
|---|---|
| Segurança dos dados no celular: 29 px de rolagem lateral, por causa de «Mostrar senhas». Já existia | minutos |
| Telas do aluno no celular: 8 px de rolagem lateral. Já existia | ~20 min |
| Exercícios, no computador: ao rolar, os filtros aparecem por trás da busca. Já existia | ~30 min |
| No alto de Exercícios, «Registrar erro» ainda cobre um pedaço do «Salvar» até rolar a página | ~30 min |
| Botões «Descartar» e «Sim» apertados, com o texto encostado na borda. Já existia | minutos |
| O resumo pode sair igual nos dois lados quando a diferença está num campo que ele não mostra, como o PIN | ~30 min |
| Com o login da equipe vencido **e** sem internet, a faixa «Sem internet» não apareceu em 30 s. Vi só na nuvem falsa, com a data adiantada | ~1 h para investigar |
| O histórico de treinos, se aparecer inteiro nas alterações guardadas, mostra o nome técnico | minutos |

## 7. Calibração

- Bloco M-20270101-01, classe nova:escolhas-tela-sync, projeto Plataforma Terra.
- **Pedido:** Opus 5.6 · Alto, porque dois itens mexem em dado (confirmação que apaga mudança de outro computador; gravação do treino) e o resto é
  pequeno, mas toca telas com dado de aluno.
- **Rodou:** Opus 5.6 (`claude-opus-5-6`); potência: [NÃO VERIFICADO]. O modelo não mudou no meio.
- **Pedido × rodou:** mesmo modelo, sem troca para comparar. Foi bem nos itens pequenos, na leitura do E5 e do 7C e em achar a causa do teste do dia 1. Foi
  mal no E6: entregou com um erro de dado que só o revisor novo viu.
- **Tempo:** ~2 h 50 (03:30 a 06:20). Estimativa: 55 min de código e 115 de verificação. Mais da metade da verificação foi espera de testes.
- **Voltas:** 3. Refazer o E6 e o E4 depois da revisão; repetir a suíte; repetir duas datas.
- **Erros de julgamento:** 4, três pegos pelo revisor novo e um por mim. **De ferramenta:** 5, nenhum perdeu dado. O detalhe está na linha abaixo.
- **Um motor mais forte teria evitado?** Talvez o da carga; provavelmente ao menos um dos três casos esquecidos do E6.
- **Fora do pedido, e acertou:** o revisor novo; a ordem da carga no registro; o ensaio da cópia com senha no Firefox, que passou a ser possível;
  os roteiros `escolhas` e a atualização de `docs/TELAS.md`.

Linha acrescentada em «Calibracao motores Claude.csv»:

```
2027-01-02,M-20270101-01,Academia Terra,nova:escolhas-tela-sync,Opus 5.6 · Alto,Opus 5.6 (claude-opus-5-6),[NÃO VERIFICADO],55,115,3,"4 (no E6 guardei as marcas sem conferir de onde o registro tira a carga: a tela mostrava 20 kg e o registro gravava 10, pego pelo revisor novo, um motor mais forte talvez evitasse; no E6 faltaram 3 casos, trocar de treino e voltar, outra aba concluindo e navegador sem espaço, pegos pelo revisor novo, um motor mais forte provavelmente evitasse ao menos um; o espaço do E4 somava em 2 telas que já o tinham, pego pelo revisor novo; chamei de corrida uma falha que se repetia, corrigido por mim na 2ª data)","5 (suíte rodada sem o atalho que o servidor de testes precisa neste PC, 119 falhas falsas; data simulada aplicada duas vezes na mesma página, falha falsa e 2 datas refeitas; cenários de teste errados no E6 e no ensaio; mutação da regra (a) feita 2 vezes na função errada; setState dentro do efeito, pego pelo lint; nenhum perdeu dado)","suficiente; 12 itens feitos com teste visto falhando antes; F2 reproduzido com data simulada e 5 datas sem outra falha; suíte 1841: 1839 passam, 0 falham, 2 pulados; ensaio geral em Chrome e Firefox sem falha; mutações do E3 e do E6 pegas; revisor novo com 5 achados consertados; cópia com senha provada no Firefox do Playwright; ~2 h 50, divisão estimada"
```

Motor que rodou: Opus 5.6 · potência [NÃO VERIFICADO] (pedido: Opus 5.6 · Alto; igual no modelo, potência não conferida) — suficiente
