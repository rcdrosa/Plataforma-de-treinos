# Relatório do lote final (M-20261230-02)

Ramo `plataforma-lote-final`, criado da `main` em 3da0878 (merge do PR 32). Commits: df73378 (A1), 96dc310 (A2), 0d4a1b4 (revisão do A1), 42d68d8 (A2 iv + A3), 428a645 (Parte B), d2621c7 (Parte C) e o deste relatório.
Saídas completas: `docs/verificacao-lote-final/`. Capturas: `docs/capturas-lote-final/`.
Não mexi em música, na arte do Pântano, no Supabase real (nenhum SQL, nenhuma escrita) nem no registro da Joy.

## Parte A

### A1: a nuvem só apaga o que o usuário mandou excluir

**Antes.** O envio do histórico (`pushHistorico`) comparava a base com o navegador. Se um registro estava na base e não estava no navegador, ele era marcado como apagado (`deleted_at`). Foi isso que apagou a conclusão da Joy de 30/12: uma aba com o histórico velho regravou o navegador sem a conclusão, e o envio seguinte tratou o sumiço como exclusão.

**Depois (o desenho).**
- **A lista.** A fila `terra-nuvem-fila-v1` ganhou o campo `exclusoesHistorico`, com os ids que o usuário excluiu. Não é chave nova: a fila já existia e já estava classificada. O motor relê a lista a cada gravação da fila, então nunca trabalha com uma cópia velha.
- **No envio:**
  - um id da lista que não está no navegador é apagado na nuvem, mesmo que a base desta aba nunca o tenha conhecido (achado da revisão, corrigido);
  - um id que está na base, não está no navegador e não está na lista não é apagado. Ele sai da base, a próxima leitura é completa e o registro volta da nuvem. O console mostra `[nuvem] registro restaurado da nuvem: <id>`.
- **Na leitura.** Uma linha que está na lista e não está no navegador continua pendente de envio. A lista é limpa:
  - quando a nuvem confirma o `deleted_at`;
  - quando uma leitura completa não traz mais aquele id;
  - quando a restauração de backup é «Não» (a nuvem vence), caso em que a lista é esvaziada.
- **Versão.** `VERSAO_DADOS_APP` foi de 3 para 4. Uma aba antiga, da versão 3 (que apaga por sumiço), para de enviar assim que um computador com a 4 abre.

**As 5 remoções legítimas, cada uma com teste** (`tests/nuvem-exclusoes-legitimas.test.mjs`):

| # | Remoção | O que acontece na nuvem |
|---|---|---|
| a | Excluir um registro de treino pela tela | Grava a exclusão na lista antes de tirar o registro do navegador; apaga na nuvem e o registro não volta. Se a gravação do histórico falhar, a exclusão sai da lista. |
| b | Arquivar ou excluir um aluno de vez | Igual a antes: os registros ficam na nuvem, anônimos, e nada é apagado. |
| c | Excluir o aluno de demonstração | Apaga na nuvem só os registros dele; os da Joy ficam. |
| d | Restaurar um backup respondendo «Sim» | O que a cópia restaurada não tem é apagado na nuvem. Com «Não», a nuvem vence e nada é apagado. |
| e | Descartar um grupo em «pendentes por nome» | Apaga na nuvem só os registros descartados. |

**Outros testes pedidos:**
- a sequência da Joy das 01:19 às 01:23 (`tests/nuvem-exclusao-explicita.test.mjs`): nenhuma conclusão ganha `deleted_at`, e a de 01:19 volta;
- uma exclusão feita sem internet ainda apaga quando a internet volta, e não ressuscita;
- uma fila antiga, sem a lista, continua lendo: os envios pendentes e os conflitos guardados ficam;
- uma aba da versão 3 não envia nada;
- dois navegadores pela tela (`navegador-treino-some`, teste «A1 dois navegadores»): um histórico regravado sem a conclusão não apaga, e a exclusão pela tela apaga só o registro pedido.

Os testes falharam antes do conserto (`a1-*-antes.txt`) e passaram depois (`a1-*-depois.txt`).

**Outros caminhos que tiram registro do histórico.** Nenhum deles apaga na nuvem. Se tirarem um registro sem passar pela lista, o registro volta da nuvem.
- `apagarAlunoSemRegistro`: só vale para aluno sem treino concluído, então não há registro para apagar.
- `renomearAlunoNoHistorico`: troca o nome, não remove.
- A importação ou envio inicial da nuvem (`importacao-nuvem.mjs`): só acrescenta.
- A época de base zerada (`epoca-base.mjs`): descarta o cache local da época velha, não apaga linhas.
- Qualquer aba antiga, ou uma gravação com o histórico velho: agora o registro volta.

**Bug encontrado na nuvem falsa dos testes de navegador.** A função `filtro()` decodificava o endereço duas vezes. Por isso o pedido que marca uma linha como apagada não achava a linha. Isso escondia exclusões, inclusive na prova de «nada apagado» do PR 32: aquela prova, pela tela, não valia. Está corrigido, e o teste de dois navegadores passa com a nuvem falsa certa.

**Revisão do diff por um revisor novo** (que não escreveu o código). Seis achados:
1. Uma exclusão era ignorada quando a base da aba não conhecia o id. **Corrigido.**
2. Ficavam exclusões velhas na lista. **Corrigido** em três pontos: na falha da gravação, no «Sim» e no «Não».
3. Duas abas gravando a fila ao mesmo tempo (ler, mudar, gravar) podem perder a última mudança de uma delas. **Risco que já existia**, não corrigido. Mitigação: a exclusão é gravada antes de o registro sair, e o teste de duas abas passa.
4. Uma aba da versão 3 que grava a fila descarta a lista. **Não corrigido.** Fica coberto quando a versão 4 passar a ser a mínima: a aba velha para de enviar.
5. O «Sim» ignorava a falha ao registrar as exclusões. **Corrigido:** registra depois de gravar a fila e escreve um aviso no console se falhar.
6. Um aviso de console enganoso e um detalhe do teste da versão 3. **Anotados**, sem mudança.

Os 5 testes da revisão falharam antes (`a1-revisao-antes.txt`) e passaram depois (41/41).

**Suíte inteira depois do commit do A1** (`a1-suite-inteira.txt`): 1739 testes, 1737 passaram, 0 falharam, 2 pulados.

### A2: reancorar a ativação das conquistas (decisão)

**A regra.** `reancorarAtivacaoConquistas` (`src/funcionalidades/gamificacao/reancorar-ativacao-conquistas.mjs`) é uma função pura e não está ligada a nenhuma tela.
- Ela só reancora quando a âncora sumiu do histórico.
- A âncora nova é a conclusão mais antiga que existe, de uma aluna elegível: não é de teste, está ativa, é praticante e concluiu na própria sessão de PIN.
- Ela devolve o antes e o depois sem gravar nada, e não concede conquista nem XP.
- A regra «âncora ausente falha fechada» continua igual.

Testes: 22/22 (`a2-reancorar.txt`).

**O que aconteceria com a Joy.** Hoje ela tem 0 conquistas retroativas, porque a âncora aponta para o 27/12, que sumiu, e a avaliação falha fechada. Se a função for aplicada um dia (fora deste lote), a âncora passa para a conclusão mais antiga que existe. As conclusões de 29 e 30/12 contam a partir dela, e o 27/12 não volta. A função em si não concede nada. Mas, na próxima vez que o app recalcular, o inventário cresce a partir da âncora nova, e o XP das conquistas pode ser creditado.

**A aluna de teste do Vinicius precisa ser uma aluna normal?** Sim: cadastrada pela tela comum, sem marca de teste e diferente do «Aluno Demonstração». Perfil de teste ou de demonstração não conta para conquistas nem para XP.

**(iv) Pela tela, com uma aluna nova** (`a2-iv-navegador.txt`, 3/3): a aluna é cadastrada pela tela normal.
- A 1ª conclusão cria a ativação ancorada nela.
- A 2ª conclusão, com «Tomei café», mantém a âncora e aumenta o inventário com a conquista do café (`achievement-coffee-workouts-v1`).

### A3: linha de diagnóstico e medição de gravações

- A linha `[diagnóstico]` continua aparecendo na conclusão (o teste confere).
- Medição com o mesmo roteiro do PR 32 (`a3-medicao.txt` e `.json`), 6 minutos agora contra 16 no PR 32. Gravações por minuto, por aba:

| Chave | 1 aba agora | 1 aba no PR 32 | 3 abas agora | 3 abas no PR 32 |
|---|---|---|---|---|
| terra-nuvem-fila-v1 | 7,6 | 12,3 | 16,0 | 22,5 |
| terra-nuvem-base-v1 | 6,6 | 10,4 | 8,1 | 12,4 |

- As chaves de dado do usuário foram gravadas uma vez cada, na conclusão, como no PR 32.
- Nenhuma linha foi apagada na nuvem falsa. O ritmo de gravação não piorou.

## Parte B: relatos antigos conferidos na tela do navegador de teste

| Relato | Resultado | Prova |
|---|---|---|
| Canto inferior esquerdo da Vila / erro do degradê | **Confirmado** (sem defeito) | testes R1 e R2; `vila-canto.png` (arte falsa dos testes; já sem névoa, do C3) |
| PIN do administrador pelo mouse | **Confirmado** | cliques reais de mouse; `pin-admin-mouse-2-digitos.png`, `pin-admin-mouse-aceito.png` |
| Formato do card do RR | **Confirmado** (mesmo formato do card da aluna) | `selecao-perfil.png`. Observação: o card do treinador «Dai Teste» é mais largo e diferente; só anotei, porque mudar a aparência pede decisão |
| Os 5 números do resumo da criança | **Confirmado** (os cinco aparecem) | `resumo-ana.png` |
| Bichinho no mapa | **Confirmado** | `bichinho-gelo.png` |
| Funções do Kids | **Confirmado** | testes `navegador-kids-*` e suíte inteira |
| Aviso do THREE `toNonIndexed` | **Consertado** | o icosaedro do dado já vem sem índice; agora só converte quando há índice. O teste falhou com o aviso antes (`b-tononindexed-antes.txt`) e passou depois (2/2) |

## Parte C

- **C1. «Sair da conta»** no topo de «O que você quer abrir hoje?».
  - Sai da sessão da equipe só neste computador; os dados do navegador ficam.
  - Funciona sem internet.
  - O botão tem trava contra duplo clique.
  - Teste pela tela: o login volta, a chave `terra-` fica e o token da sessão sai. Captura: `c1-menu-sair-da-conta.png`.
- **C2. «Fechar treino»** na aba do próprio aluno.
  - Tenta fechar a aba. Se ela não fechar em 300 ms (`ESPERA_FECHAR_ABA_MS`), volta à escolha de perfil.
  - Em outras rotas, nada mudou.
  - Teste de navegador com os dois caminhos: uma aba aberta pelo site fecha; uma aba comum mostra «Sessão encerrada».
- **C3. A Vila sem névoa.**
  - Lista `CENAS_SEM_NEVOA = ["vila"]` em `config/temporada-1.mjs`.
  - O estado salvo da névoa continua intacto: se a Vila sair da lista, a névoa volta como estava.
  - O teste confere que não há pixel cor de nuvem na Vila.
- **C4. Professor em loop, maior e mais baixo.**
  - `PROFESSOR_DESENHO = { cicloSempre: true, escala: 1.2, descerPx: 40 }` em `config/temporada-1.mjs`.
  - O ciclo de exercício continua até a conversa. Antes, a criança nascia dentro do raio de «perto» e o Professor ficava parado acenando.
  - Três capturas lado a lado (+10%/20 px, +20%/40 px, +30%/60 px), com a arte real, ficam **fora do repositório**, porque a arte do Kids não pode ir para o git: `G:\My Drive\Claude Projects\Jogo Kids pacote\capturas-lote-final-c4\professor-c4-lado-a-lado.png`, mais uma captura de cada tamanho.
  - Padrão adotado: +20% e 40 px.
- **C5. De onde vem o 12 da senha** (nada foi mudado): 12 é o maior número de dígitos que uma senha de baú pode ter quando a lista é importada na aba Baús; o programa e o banco recusam senhas maiores. No jogo, cada baú pede exatamente quantos dígitos a própria senha tem.

## O que ficou sem prova de causa ou fora do lote

- **Quem regravou o histórico da Joy sem a conclusão.** A causa provável é uma aba com histórico velho, mas não há registro que prove qual aba foi. O A1 impede o efeito (o apagamento), qualquer que seja a causa.
- **Os riscos 3, 4 e 6 da revisão** (descritos no A1).
- **Achado antigo, não mexido:** em `motor-mapa.mjs:353`, `n[celulaDoPonto(...)]` usa um par como índice e dá sempre `undefined`, então as marcas de parada são sempre desenhadas. A névoa as cobria, e na Vila sem névoa elas aparecem como antes.
- **Aviso de lint antigo (PR 31):** `tests/navegador-kids-mapas.test.mjs:45`, variável `estadoGravacao` sem uso.
- **Fora do lote, como pedido:** música, arte do Pântano, a lista personalizada de selects, reancoragem automática ou tela para ela, escrita em `terra_relatos_erro`, restauração do registro da Joy e SQL.

## Dado real e dado de demonstração

Tudo foi provado **só com dado de demonstração**: alunos e treinos criados pelos testes, nuvem falsa e arte falsa. A única exceção são as capturas do C4, feitas com a arte real do pacote no Drive. No Supabase real não houve SQL nem escrita. A prova com a Joy ou com a aluna de teste do Vinicius ainda falta, e depende de publicar e usar.

## Fechamento (saídas completas em `docs/verificacao-lote-final/`)

Um comando por vez, cada saída num arquivo:

| # | Comando | Resultado (arquivo) |
|---|---|---|
| 1 | typecheck | sem erro (`fechamento-1-typecheck.txt`) |
| 2 | lint | 0 erros, 1 aviso antigo do PR 31 (`fechamento-2-lint.txt`) |
| 3 | build | completo e artefato validado (`fechamento-3-build.txt`) |
| 4 | test:rapido | 1624 testes: 1623 passaram, 0 falharam, 1 pulado (o do `index.html` do Pages, que só roda depois do `build:pages`) (`fechamento-4-test-rapido.txt`) |
| 5 | test:navegador dos 10 arquivos mexidos, um por vez | todos passaram. treino-some 3/3, kids-relatos 3/3 + 1 pulado (captura que só roda com `TERRA_CAPTURAS`), kids-comemoracao 1/1, area-logada 5/5, fechar-aba-treino 2/2, celebracao-treino 6/6, conquistas-mestre 5/5, kids-dado 3/3, kids-bichinho 2/2, kids-mapas 3/3 (`fechamento-5-*.txt`) |
| 6 | suíte inteira (uma vez, 36 min) | 1758 testes: 1755 passaram, **1 falhou**, 2 pulados (`fechamento-6-suite-inteira.txt`) |

**A falha da suíte e o que fiz.**
- **Teste:** `navegador-kids.test.mjs`, teste 6, «névoa opaca». Esse arquivo não estava na minha lista de arquivos mexidos, e por isso a falha só apareceu na suíte inteira.
- **Causa:** o teste procurava névoa num canto não explorado da Vila, e o C3 tirou a névoa da Vila de propósito. Antes do C3 ele passava (passou na suíte do A1, `a1-suite-inteira.txt`). O código está certo; o que mudou foi o comportamento combinado.
- **Mudança no teste:** a prova da névoa opaca foi para a Floresta, cujo cenário falso (40,110,50) é bem diferente das nuvens. O Gelo falso é claro demais para provar. Na mesma amostra, o teste agora também confere que a Vila mostra o cenário, sem névoa.
- **Prova:** o arquivo sozinho passou 9/9 (`fechamento-7-navegador-kids-depois.txt`). Com o C3 desligado de propósito (lista vazia), a checagem nova falha com «Vila sem névoa: cor 205,216,242 é de nuvem» (`fechamento-7-navegador-kids-sem-c3.txt`). A configuração voltou ao original logo depois.
- **Lint depois da mudança:** 0 erros, o mesmo aviso antigo (`fechamento-8-lint-depois.txt`).
- **O que não rodei:** a suíte inteira não foi repetida, porque o pedido era rodá-la uma vez.

Tempo: das 06:25 às 09:15, cerca de 2 h 50, dentro do limite de 6 h.

Motor que rodou: Claude Opus 5.5 (claude-opus-5-5) · potência [NÃO VERIFICADO] (pedido: Opus 5.6 · Alto; diferente) — suficiente: tudo entregue com teste que falhou antes onde houve conserto. Os erros de julgamento foram pegos pelo revisor novo, pela suíte ou por mim antes do PR; um motor mais forte talvez pegasse sozinho as exclusões que a revisão achou no A1.
