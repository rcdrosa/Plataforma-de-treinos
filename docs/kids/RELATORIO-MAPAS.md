# Planeta Terrinha: mapas por treino e lugares dos baús (M-20261225-02)

Ramo `planeta-terrinha-mapas-1`, criado da `main` 5dcb329. As saídas completas estão em
`docs/kids/verificacao-mapas/` e as capturas em `docs/kids/capturas-mapas/`. Os caminhos do computador
aparecem como `<usuario>`.

**A migração 009 NÃO foi aplicada.** Quem aplica é o Claude do Vinicius, depois de revisar o PR. Sem ela o app
funciona como hoje: usa os 4 mapas, esconde a escolha de mapas e usa a lista de demonstração nos baús.

**Antes da próxima partida, logo depois do 009:** a lista dos baús na nuvem começa VAZIA, e com ela vazia
«▶ Começar o jogo» fica desligado, com o aviso «Cadastre os lugares dos baús na aba Baús.». O Ricardo precisa
abrir a aba Baús e fazer uma destas duas coisas:
- colar a planilha e clicar em «Trocar a lista»;
- ou clicar em «Usar lista de demonstração».

## Item 1: mapas por treino (risco alto)

O que mudou:
- **Uma regra só para ler os mapas** (`biomas-treino.mjs`, `biomasLidos`). O campo ausente, vazio ou inválido vale
  pelos 4 mapas. Mapa repetido conta uma vez, e a ordem é a de `BIOMAS`.
- **Capacidade.** Um treino com m mapas cabe até 6·m − 1 blocos (`capacidadeDoTreino`), número calculado de
  `LUGARES_PARADA`.
- **O editor** (`AbaTreinos`) ganhou:
  - as 4 caixas «Mapas deste treino», na ordem Floresta, Gelo, Deserto, Pântano, todas marcadas num treino novo;
  - a dica «Quanto menos mapas, mais curta a partida.»;
  - a regra de pelo menos 1 mapa («Deixe pelo menos 1 mapa marcado.»);
  - a recusa ao desmarcar quando os blocos não cabem («Com 1 mapa cabem até 5 blocos.» / «Com 2 mapas, até 11
    blocos.»);
  - «+ Novo bloco» avisa e não põe o bloco quando passa do limite; o Salvar recusa pelo repositório com a mesma
    mensagem;
  - o cartão mostra «N blocos · dado 1 a N+2 · 2 mapas» (com 1 mapa, «1 mapa»).
- **«Quem vai jogar agora?»** mostra as caixas para cada criança marcada, com as mesmas regras.
  - A escolha vale só para aquela partida: o treino salvo não muda.
  - As caixas somem em «Continuar partida».
- **Sorteio.** As paradas caem só nos mapas escolhidos, sem repetir lugar e com rodízio equilibrado. Capacidade
  estourada dá um erro claro.
- **Mapa fechado.**
  - A saída da Vila para um mapa fechado não deixa passar.
  - O balão «Hoje não vamos por aí!» aparece por cerca de 2 s, uma vez só enquanto a criança continua encostada
    na saída. Não abre janela, não trava o teclado, não faz o efeito de íris e não troca de cena.
  - No minimapa, o mapa fechado fica escuro com um cadeado.
  - A seta da Vila, o placar, o véu roxo e «revelar tudo» não mudaram.

Falha antes e resultado depois:
- Os testes foram escritos antes do código. `item1-antes.txt` mostra a falha, que acontece já na importação
  (`biomas-treino.mjs` ainda não existia). Essa é uma prova fraca; as provas fortes são as mutações abaixo.
- **Mutação manual** (`item1-mutacao.txt`): fiz o sorteio ignorar os mapas do treino. Resultado: 7 testes
  falharam (sorteio com 1, 2 e 3 mapas, capacidade, sessão e os 2 ensaios de ponta a ponta). A mutação foi
  desfeita e o `git diff` ficou vazio.
- **Depois:**
  - `tests/kids-mapas.test.mjs`: 15/15 (`itens1e3-puros-depois.txt` tem 30/30 somando os baús);
  - ensaio de ponta a ponta no repositório: nuvem falsa com o 009 e modo local, 12 partidas cada, nenhuma parada
    fora dos 2 mapas;
  - navegador (`tests/navegador-kids-mapas.test.mjs`, testes 1 e 2): treino de 3 blocos em 2 mapas jogado até o
    Professor, sem parada fora; a saída fechada não trocou de cena e avisou 1 vez; o minimapa mostrou
    `fechado` nos 3; uma partida salva antiga abre e fecha igual (teste node).

## Item 2: velocidade padrão (baixo)

`criarSessao` usa `VELOCIDADE.padrao` no lugar do `?? 70` (commit aa3d104).

## Item 3: lugares dos baús numa lista privada (risco alto)

O que mudou:
- **A lista saiu do código.** `LUGARES_REAIS` deixou de existir na configuração pública
  (`seguranca-grep.txt`: nenhum «senha:» em `config/temporada-1.mjs`). A lista de DEMONSTRAÇÃO (8 lugares
  inventados) fica em `dados/lugares-demonstracao.mjs`.
- **Repositório (nuvem e local):**
  - `listarLugares` devolve os ativos, na ordem;
  - `importarLugares` embaralha uma vez com o gerador criptográfico, grava a ordem 1..M e aposenta a lista
    antiga com `ativo = false`, sem nunca apagar;
  - `lerPosicao` / `gravarPosicao`;
  - a chave local é `terra-kids-lugares-v1`, classificada como `exclude` no backup; a posição fica no cadastro da
    criança (`bau_pos`).
- **Sorteio.** O k-ésimo baú pega `lugares[(posição + k) mod n]`. A parada guarda o id e o retrato
  `{lugar, charada, senha}`. Se faltar o retrato, o jogo procura pelo id na lista atual e, se não achar, usa o
  primeiro da lista. A senha pode ter qualquer tamanho; o visor e o teclado se ajustam.
- **Mesma rodada.** A posição da 2ª criança anda só nesta rodada, para os códigos não se repetirem. Se a lista
  for curta demais, aceita repetir.
- **A posição só anda na conclusão:** `bau_pos = posição usada + baús`. Desistir, encerrar, reiniciar,
  abandonar e «Guardar» não fazem a posição andar. Se gravar a posição falhar, o registro do treino continua
  gravado e a conclusão mostra um aviso.
- **A aba Baús:**
  - mostra a lista com a senha escondida e o botão «Ver senhas»;
  - «Colar da planilha» aceita tabulação, «;» e «,», ou um arquivo .csv/.txt;
  - a prévia mostra os erros por linha em português, e senha repetida aparece como aviso;
  - «Trocar a lista» pede confirmação;
  - há o botão «Usar lista de demonstração».

Falha antes e resultado depois:
- `item3-antes.txt` mostra a falha na importação (o módulo ainda não existia).
- **PGlite** (005 a 009, o 009 rodado duas vezes): `sql009-depois.txt`, 6/6.
- **Duas mutações da política de leitura:**
  - `using (true)`: 2 testes falharam (`sql009-mutacao-politica.txt`);
  - sem a política: 2 testes falharam (`sql009-mutacao-sem-politica.txt`).
- **Node** (`tests/kids-baus.test.mjs`): 17/17 cobrem:
  - concluir anda a posição; abandonar não anda;
  - duas crianças na mesma rodada não repetem código;
  - a lista volta ao começo depois do fim;
  - trocar a lista mantém as posições;
  - falha ao gravar a posição dá aviso;
  - sem o 009 a lista é a de demonstração;
  - o ensaio de ponta a ponta.
- **Navegador** (teste 3): demonstração com senha escondida, prévia com 2 erros e 1 aviso, troca com a
  confirmação, posição mantida, e «Começar o jogo» desligado com a lista vazia.

**Defeito achado pelo teste de navegador e consertado:**
- **O problema:** a 1ª linha colada que tivesse «lugar» no nome (por exemplo «Lugar do sofá») era tratada como
  cabeçalho e o baú sumia sem aviso.
- **O conserto:** agora só é cabeçalho se a 1ª coluna tiver «lugar» **e** a última coluna não for só números.
- **Provas:** o teste falhou antes (`cabecalho-antes.txt`) e passa depois (`cabecalho-depois.txt`, 17/17).

**Revisor novo (sem contexto) sobre o SQL e o acesso da nuvem:** nenhum bloqueio.
- anon e quem está logado mas não é da equipe não leem a lista nem mudam `bau_pos`.
- A política nova soma uma condição igual à do 007, então não abre nada a mais.
- As colunas novas têm padrão constante, então a tabela não é reescrita.

Consertei agora o que era barato e estava no SQL ainda não aplicado. O teste falhou antes
(`sql009-indice-antes.txt`) e passa depois:
- um índice único na ordem dos lugares ativos: «Trocar a lista» em dois aparelhos ao mesmo tempo não mistura as
  duas listas, porque a 2ª inserção falha;
- `criado_em not null`;
- as consultas «Para conferir» no fim do 009.

## Item 4

- **4.1** «Bloco: 1 volta». O teste falhou antes (`item4-1-antes.txt`, 2 falhas) e passa depois
  (`item4-1-depois.txt`, 21/21).
- **4.2** Exercícios e Crianças: o aviso vermelho some quando a pessoa mexe no que estava errado (nome ou medida;
  nome da criança; treino da fila). Não some com o tempo, e o «Adicionar» confere de novo.
  - Há um teste de navegador por aba (teste 1).
  - **Mutação** (`item4-2-mutacao.txt`): tirei o `limparErro` do nome em Exercícios e o teste 1 falhou
    (esperou o aviso sumir e ele não sumiu). Desfeita; `git diff` vazio.
  - O caminho dos treinos não foi mexido.

## Fechamento

Cada comando rodou sozinho, com a saída inteira em `fechamento-*.txt`:

| Verificação | Resultado |
| --- | --- |
| typecheck | 0 erros |
| lint | 0 erros, 0 avisos |
| build | ok |
| test:rapido | 1579 testes: 1578 passam, 0 falham, 1 pulado |
| navegador Kids (15 arquivos, um por vez) | 1ª volta: 56 passam, 4 falham (admin 2, admin-ajustes-2 1, séries 1), todas por causa deste lote (abaixo). Depois do conserto: os 3 arquivos de novo (`*-depois.txt`), 10/10. Total: 60/60 |
| suíte inteira (`test:all`, uma vez, 120 s por teste) | 1698 testes: 1691 passam, 4 falham, 1 cancelado, 2 pulados. As falhas são todas fora do Kids, em 2 arquivos (`navegador-celebracao-treino`, `navegador-conquistas-reais`): tempo esgotado e «Vite did not start» com a máquina cheia. Sozinhos, depois da suíte: 6/6 e 9/9 (`fechamento-7-sozinho-*.txt`). Como passam sozinhos neste ramo, não rodei na `main` |

As 4 falhas da 1ª volta tiveram duas causas:
- **O Supabase falso por HTTP não conhecia o 009** (admin e admin-ajustes-2). Ele respondia a tabela nova como se
  existisse, e o app concluía «009 aplicado, lista vazia», então «Começar o jogo» ficava desligado. Corrigi o
  falso (`tests/helpers/kids-postgrest-falso.mjs`) para imitar o banco de hoje, como já fazia com o 006 e o 007:
  sem o `com009`, a tabela não existe (PGRST205) e as colunas `biomas` e `bau_pos` também não (42703/PGRST204).
  Não é defeito do app. O teste mostrou que o app responde certo ao que o banco diz.
- **Séries:** no modo local (que se comporta como o banco com o 009), o cartão agora mostra «· 4 mapas», como o
  pedido manda. Atualizei a expectativa. O «Treino antigo», sem o campo, aparece com os 4 mapas: é a leitura
  única funcionando.

## Decisões que tomei sozinho

1. No modo local sem lista (a chave ausente), uso a lista de demonstração. Na nuvem com o 009 e a tabela vazia,
   a lista fica vazia e «Começar o jogo» desliga.
2. A senha só aceita números, porque o teclado do jogo só tem números. Isso é um erro de importação, não um aviso.
3. Linha com erro bloqueia «Trocar a lista». O aviso de senha repetida não mostra a senha.
4. O limite do editor é o menor entre a capacidade e `MAX_BLOCOS` (20).
5. A posição só anda para a frente e uma vez por conclusão (gravar de novo não anda), depois do registro do treino.
6. Reiniciar a partida mantém os mesmos baús e a mesma posição usada.
7. A lista de demonstração manteve os ids e o conteúdo da lista sintética de antes, para as partidas salvas
   antigas continuarem iguais.
8. A ordem das caixas é Floresta, Gelo, Deserto, Pântano. Sem o 009, a escolha de mapas fica escondida no editor
   e na janela.
9. A política nova de `kids_praticantes` repete a condição da equipe (não enfraquece a do 007).
10. O 009 ganhou verificações a mais:
    - de 1 a 4 mapas, só os 4 nomes;
    - `bau_pos >= 0`;
    - `ordem >= 1`;
    - lugar e charada não vazios;
    - o índice da ordem ativa.
11. Trocar a lista primeiro aposenta a antiga e depois insere a nova. Se a inserção falhar, a antiga é reativada.
12. O 009 não tem `begin/commit`, no estilo do 007/008, que foram aplicados um comando por vez.

## Dado real ou demonstração

Tudo foi provado **só com dados inventados**: a lista de demonstração, as linhas «Lugar inventado A…» e o
Supabase falso. Nenhuma senha, charada ou lugar real entrou no repositório, nos testes, nos documentos ou nas
capturas. O uso real começa quando o 009 for aplicado e o Ricardo colar a planilha na aba Baús.

## Achados que ficaram para depois (com custo)

1. **As senhas chegam ao navegador da equipe logada.** Isso vale para a lista da aba Baús, o retrato salvo em cada
   parada (`terra-kids-jogo-v1` e `kids_partidas_salvas.estado`, ambos só da equipe) e partidas salvas que guardam
   senhas de uma lista já aposentada. O histórico (`kids_sessoes`) não guarda senha (os testes conferem).
   Esconder a senha também da equipe pediria conferir a senha no banco: cerca de 3 h e um SQL novo.
2. **O 009 precisa ser aplicado pelo Claude do Vinicius.** Depois de aplicar, rode as consultas «Para conferir»
   do fim do arquivo e cadastre a lista na aba Baús.
3. **A posição pode voltar se dois aparelhos concluírem ao mesmo tempo** (achado do revisor). O `avancarBaus` lê
   e depois grava, então um aparelho pode gravar uma posição velha. O efeito é baús repetidos, sem perda de
   registro. Conserto: gravar só se a posição guardada for menor (`.lt("bau_pos", nova)`), com o suporte no
   Supabase falso e um teste; cerca de 30 min.
4. **Trocar a lista com a internet caindo no meio** (achado do revisor). Se a inserção falhar e a reativação da
   lista antiga também falhar, não sobra lista ativa. «Começar o jogo» fica desligado até colar de novo; nada é
   apagado. Conserto definitivo: fazer a troca numa função do banco, numa transação só, que confere se é da
   equipe. Cerca de 1 h 30, com SQL novo.
5. **Privilégio MAINTAIN no PG17** (nit do revisor). O padrão do Supabase dá MAINTAIN ao `authenticated`, e o 009
   não o tira, como também não tira o 006. Não dá para usar pela API, então o impacto é nulo. Cerca de 5 min.
6. **Versão do Postgres do teste.** O PGlite do teste é de outra versão que a da produção. As consultas
   «Para conferir» existem para confirmar no banco real.

## Tempo

De 04:39 a cerca de 06:55 (26/12), umas 2 h 15, abaixo das 3,5–4,5 h previstas. A divisão é estimada: uns 60 min
de código e uns 75 min de verificação. A suíte inteira levou 49 min.

Motor que rodou: Opus 5.5 · potência [NÃO VERIFICADO] (pedido: Opus 5.6 · Alto; diferente) — suficiente
