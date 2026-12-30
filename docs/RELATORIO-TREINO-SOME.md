# Relatório: treino concluído que some (M-20261230-01)

Branch `plataforma-treino-some`, a partir da `main` em e08eb63. Kids, música, SQL e Supabase real ficaram de fora. A nuvem foi testada só com a nuvem falsa com estado (`tests/helpers/nuvem-falsa-servidor.mjs`). Os dados são de demonstração: «Joy Demonstração», «Treino para testar», «Agachamento demonstração».

Saídas completas em `docs/verificacao-treino-some/` e capturas em `docs/capturas-treino-some/`.

## Resumo

| Item | Antes | Depois |
|---|---|---|
| 1.1 temporizador | O envio agendado da nuvem lançava «Illegal invocation» no Chrome e nunca disparava sozinho. | O envio dispara; teste `sincronizacao-nuvem-temporizador` (falhou antes). |
| 1 eco entre abas | Com 2 abas abertas, cada aba regravava a fila da nuvem ~2.000 vezes em 4 s, parada. A aba do aluno travava e caía sem memória («out of memory»), sem conseguir nem abrir a confirmação da conclusão. | 0 gravações em repouso com 2 e 3 abas. Teste de navegador `navegador-treino-some` (falhou antes com «chrome#2 gravou terra-nuvem-fila-v1 2060 vezes em 4 s»). |
| 1.4 diagnóstico | Nada registrava o que a conclusão gravou. | Depois de cada conclusão sai uma linha `[diagnóstico]` no console e no relato de erro (`console_erros`): histórico, plano, frequência, XP e se ainda está na fila da nuvem. Não há tela nova nem texto novo na tela. A linha vai ao relato por uma chamada direta (`registrarDiagnostico`), sem trocar o `console.info` da página (ver Fechamento). |
| 1.5b dois navegadores | — | 4 conclusões, recargas em várias ordens, foco e atualização de 30 s: nenhum registro apagado, e os totais batem nas 3 telas e na nuvem (2/2). |
| 2 conquistas | Quando a sessão que ativou as conquistas some do histórico, nada é concedido e a tela de treino concluído fica muda. | Nada é concedido, como antes, mas a tela de treino concluído mostra o aviso que a Galeria já usa. Testes puro e de navegador falharam antes. |
| 3 listas `<select>` | Relato: não abrem com o mouse. | Não reproduzido no código atual (16 min, 1 e 3 abas: as listas recebem o clique e o foco). Com o código antigo, ver 3/3B. A lista própria **não** foi feita: aguarda decisão. |
| 3B lentidão | Eco entre abas (acima). | Medido por 16 min: ~5 gravações/min por aba, heap estável, quase nenhuma tarefa longa. |
| 4 «+ Novo treino» | Botão só na Biblioteca. | Botão na linha das sub-abas, visível em Prescrever e Biblioteca (um só), escondido em «Treinos ocultos». Teste com base vazia falhou antes. |

## Item 1: treino concluído que some

### Causa provada: eco entre abas

`appStorage.setItem` avisava a sincronização (markDirty) mesmo quando o valor gravado era igual ao que já estava lá. O ciclo funcionava assim:

1. A aba B recebe o evento `storage` vindo da aba A.
2. O controlador relê o histórico, os planos, a biblioteca e as substituições, e regrava tudo (mesmo valor).
3. Cada regravação marca a fila da nuvem (`terra-nuvem-fila-v1`), que é compartilhada entre as abas.
4. Isso gera um evento `storage` na aba A, que faz o mesmo, sem parar.

| Medição | Resultado |
|---|---|
| Admin sozinho | 0 gravações em 4 s |
| Admin + aba do aluno, código antigo | ~2.000 gravações da fila em 4 s por aba, mais ~1.100 de XP, ~500 de histórico e ~300 de planos |
| Consequência | A aba do aluno trava e cai («DataCloneError … out of memory»); a conclusão nem chega a ser confirmada (`item1-perda-antes.txt`) |

Correção (`app-storage.ts`): gravar um valor igual ao atual não faz nada, nem grava nem avisa a nuvem; remover uma chave que não existe também não. Com isso não há mais nada a ecoar.

Isso explica o travamento, a lentidão e o «Firefox trava». Também é a causa mais provável das listas que não abriam (ver item 3).

### O registro apagado na nuvem: provado no motor, não observado no navegador

O motor de sincronização tem um caminho que apaga sem exclusão do usuário. A reprodução está em `sequencia-0119-0123.test.mjs`, que é evidência e fica fora da suíte:

1. O histórico local é regravado sem a conclusão de 01:19.
2. A página é aberta de novo.
3. O motor envia, nesta ordem: `upsert:h-0119 | update:terra-planos-ciclo | softDelete:h-0119`.

Ou seja, a conclusão sobe e logo depois ganha `deleted_at`. O gatilho provável é uma regravação local vinda do eco, mas isso **não** foi visto acontecer no navegador. Depois da correção do eco, nenhum passo da reprodução apagou nada.

**Decisão: não mudei a regra de exclusão neste lote.**
- Por quê: ela é usada por 5 remoções legítimas (excluir registro, arquivar aluno, aluno de demonstração, restauração «Sim» e pendentes por nome), e o pedido diz para mexer «só depois de provada a causa».
- Desenho proposto, para um lote próprio de ~2 h:
  - uma lista de exclusões explícitas dentro do JSON da fila que já existe, sem chave nova;
  - quando um registro some sem estar nessa lista, ele é restaurado: apaga-se `base.history[id]` e `historySince` volta ao início.

### 1.3 Tabela passo × painel × tela × nuvem

Código atual, `tabela-passos.json`. Cada célula mostra local/nuvem.

| Passo | Aba | Histórico | Frequência | Ciclos | XP | Conquistas | Cargas | Apagados na nuvem |
|---|---|---|---|---|---|---|---|---|
| 1. prescrito | admin | 0/0 | 0/0 | 0/0 | 0/0 | 0 | 0/0 | 0 |
| 2. 1ª conclusão (aba nova do aluno) | aluno | 1/1 | 1/1 | 1/1 | 900/900 | 1 | 0/0 | 0 |
| 3. volta ao admin (foco + atualização) | admin | 1/1 | 1/1 | 1/1 | 900/900 | 1 | 0/0 | 0 |
| 4. 2ª conclusão (outra aba nova) | aluno 2 | 2/2 | 2/2 | 2/2 | 1800/1800 | 1 | 0/0 | 0 |
| 5. admin recarregado | admin | 2/2 | 2/2 | 2/2 | 1800/1800 | 1 | 0/0 | 0 |
| B1. 2º navegador abre o admin | B | 2/2 | 2/2 | 2/2 | 1800/1800 | 1 | 0/0 | 0 |
| B2. 3ª conclusão no A | A | 3/3 | 3/3 | 3/3 | 2700/2700 | 1 | 0/0 | 0 |
| B3. abertura de página logo depois (01:19–01:23) | A | 3/3 | 3/3 | 3/3 | 2700/2700 | 1 | 0/0 | 0 |
| B4. foco no B + atualização | B | 3/3 | 3/3 | 3/3 | 2700/2700 | 1 | 0/0 | 0 |
| B5. recarrega B, depois A | B | 3/3 | 3/3 | 3/3 | 2700/2700 | 1 | 0/0 | 0 |
| B6. 4ª conclusão no B | B | 4/4 | 4/4 | 4/4 | 5100/5100 | 1 | 0/0 | 0 |
| B7. foco no A + 2 atualizações | A | 4/4 | 4/4 | 4/4 | 5100/5100 | 1 | 0/0 | 0 |
| B8. recarrega A, B e a aba do aluno | A | 4/4 | 4/4 | 4/4 | 5100/5100 | 1 | 0/0 | 0 |

Notas sobre a tabela:
- «Conquistas» conta perfis com inventário.
- «Cargas» fica em 0 porque o treino de teste não registra carga.
- Os 5100 de XP no passo B6 incluem o bônus de uma conquista.
- Com o código antigo (`reproducao-antes/tabela-passos.json`) a reprodução para no passo 2: a aba do aluno trava com o eco e a conclusão não acontece.

### 1.5c Firefox

Não foi possível: a máquina só tem Chrome e o Chromium do Playwright. O «2º navegador» é um Chrome com perfil separado, ou seja, com `localStorage` separado, como o Chrome e o Firefox do Ricardo. O laço que fazia o Firefox travar, o eco, é o mesmo nos dois navegadores, porque vem do evento `storage`, que é padrão.

## Item 2: conquistas que não ativam

**Qual caso foi:** consequência do item 1. A conclusão que ativou as conquistas sumiu do histórico. Por cima disso havia um defeito próprio do app: a conclusão ficava muda, sem nenhum aviso.

**Opção escolhida:** mostrar o aviso, sem reancorar, por ser a menor e a mais segura.
- Reancorar mudaria `terra-conquistas-ativacoes-v1` já gravado.
- Também contrariaria o teste antigo e deliberado «âncora ausente falha fechada sem ampliar histórico ou inventário».
- O aviso não muda nenhum dado e reaproveita o texto já aprovado da Galeria: «A sessão que ativou as conquistas não foi localizada. O histórico foi preservado e nenhuma contagem foi ampliada.»

**Onde ficou:**
- Regra pura em `gamificacao/aviso-conquistas-conclusao.mjs`; a Galeria passa a usar a mesma constante.
- Na tela, uma linha `gr-mute` com `role="status"` na tela de treino concluído.

**Testes:**
- `aviso-conquistas-conclusao.test.mjs`: âncora ausente, caso saudável e regra pura.
- Subteste novo em `navegador-conquistas-reais.test.mjs`.
- Sem o aviso na tela, o teste de navegador falhou (`item2-navegador-sem-aviso.txt`).
- Nada de XP retroativo; nenhum `terra-conquistas-*` gravado foi alterado.

Captura: `capturas-treino-some/item2-aviso-ancora-ausente.png`.

## Item 3: listas `<select>` que não abrem com o mouse

### 3.1 Clique real

A cada minuto, um clique de mouse de verdade (CDP `Input.dispatchMouseEvent`) nas listas «Aluno» e «Nível» de Prescrever. Script em `medicao-sessao-longa.test.mjs`.

| Condição | Código atual | Código e08eb63 |
|---|---|---|
| (a) 8 min, 1 aba, nuvem com atualização de 30 s | 18 de 18 cliques: mousedown recebido, não cancelado, lista com foco, mesmo nó; 26–100 ms | 6 de 6 cliques OK (3 min, só a aba do admin; 30–91 ms) |
| (b) 3 abas, trocando a aba da frente a cada 20 s | 20 de 20 cliques OK; 33–107 ms | **não deu para medir**: ao abrir a aba do aluno e concluir, a aba parou de responder (DevTools sem resposta por 60 s), igual ao item 1. O teste foi encerrado por isso (`medicao-e08eb63-4min.txt`) |
| (c) depois de concluir treino e cadastrar aluno | coberto em (b): a conclusão e o cadastro acontecem antes da fase de 3 abas | idem (b): travou na conclusão |

(d) A `main` atual é a própria e08eb63. A comparação «antes» rodou nesta branch com as duas correções do item 1 desfeitas (`app-storage.ts` e `sincronizacao-nuvem.mjs` da e08eb63); o resto do código é o desta branch.

### 3.2 Causas procuradas no código

- **Nenhum `preventDefault` em mousedown/pointerdown sobre `<select>`.** O único `onMouseDown` com `preventDefault` é a lista de sugestões do campo de exercício, que não é um `<select>`.
- **Nenhum roubo de foco automático.** Os dois `.focus()` do controlador só rodam por ação do usuário.
- **Nenhum CSS que cubra os `<select>`** (`pointer-events`, `appearance`).
- **Causa mais provável: a página ocupada pelo eco.**
  - Com o eco, a página fica ocupada sem parar, com milhares de gravações e redesenhos por segundo; o clique demora ou se perde.
  - Os redesenhos também deslocam a tela, e o Chrome fecha a lista nativa aberta quando ela muda de lugar.
  - Isso é hipótese apoiada pela medição antiga, não observado com o Ricardo.

### 3.3 Lista própria: DECISÃO DO VINICIUS AGUARDANDO (não feita)

Plano, se for SIM:
- Componente `src/compartilhado/ui/ListaEscolha.tsx`: botão com lista `role=listbox`; teclado (setas, Home/End, busca por letra, Esc, Enter); fecha ao clicar fora.
- Regra pura do teclado em `.mjs` com teste, mais um teste de navegador.
- Trocar os **29** `<select>` do código:
  - 24 fora do Kids, em 14 arquivos;
  - 5 no Kids, que está FORA deste pedido.
- Até ~15 arquivos de teste de navegador citam «select». Não conferi um a um quais preenchem um `<select>` pelo valor nativo; esses precisam ser ajustados.
- Tempo: ~1 dia.

Riscos:
- Perde-se a roda nativa do iPhone e a lista nativa do Android.
- Acessibilidade: a lista nativa já é acessível; a nova precisa ser provada.
- É mudança de aparência, que pela regra 5 pede opções antes.
- Os testes de navegador precisam ser refeitos.

Recomendação: primeiro o Ricardo usar a versão com o eco corrigido. Se a lista ainda não abrir, decidir.

Captura das listas de hoje: `capturas-treino-some/item3-prescrever-listas.png`. Em modo sem janela, a lista nativa aberta não aparece na captura.

## Item 3B: lentidão

Sessão de 16 min (8 min com 1 aba, 8 min com 3 abas), código atual, modo de desenvolvimento do Vite, nuvem falsa. Arquivo `medicao-atual-16min.json`.

| Medida | 1 aba | 3 abas |
|---|---|---|
| Gravações no localStorage por minuto, por aba | 4–7 (as da atualização de 30 s: fila e base) | 0–7 |
| Tarefas longas (>50 ms), sessão inteira | 2 (máx. 80 ms), ambas no primeiro minuto | 1–2 por aba (máx. 129 ms, na conclusão) |
| Heap | 7,4–17,8 MB, cai e fica estável | 8,5–23,4 MB, sem crescer |
| Ouvintes de evento | 210 estável | 207–998, sobe e desce com a coleta de lixo, sem crescer |
| `terra-nuvem-fila-v1` | 35 bytes | 35–1.513 bytes |
| `terra-nuvem-base-v1` | 666 bytes | 1.175 bytes |
| Registros apagados na nuvem | 0 | 0 |

Código antigo (e08eb63, 4 min): com 1 aba, igual ao atual (4 a 40 gravações/min, 3 tarefas longas, máx. 74 ms). Ao abrir a 2ª aba e concluir, a aba do aluno travou e deixou de responder; não houve amostra de 3 abas (`medicao-e08eb63-progresso.txt`). É o mesmo eco medido no item 1 (~2.000 gravações da fila em 4 s por aba).

Relação com o item 3: a lentidão e as listas têm a mesma origem, o eco. No código atual não há trabalho de fundo que segure a página.

Nada mais foi corrigido no 3B, porque nada mais foi provado.

## Item 4: «+ Novo treino» também em Prescrever

- O botão fica na linha das sub-abas Prescrever/Biblioteca:
  - mesmo texto, classe `primary`, a mesma `openWorkoutBuilder()` e a mesma permissão (quem vê a aba Treinos);
  - é um botão só (saiu da barra da Biblioteca);
  - fica escondido em «Treinos ocultos».
- Prescrever com zero treinos mostra: «Nenhum treino criado ainda. Use «+ Novo treino», no alto desta aba, para criar o primeiro.»
- **Ao fechar ou salvar, o construtor volta sempre para a sub-aba Biblioteca**, mesmo quando foi aberto de Prescrever. A rota de retorno é `treinador/treinos`, que abre a Biblioteca. Não mudei isso.
- A linha «Início» do cadastro não foi tocada.
- Teste `navegador-novo-treino-prescrever.test.mjs` com base vazia; falhou antes com «Prescrever: um botão «+ Novo treino»», esperado 1 e recebido 0.
- Capturas: `item4-prescrever-zero-treinos.png` e `item4-biblioteca.png`.

## Fechamento (saídas em `docs/verificacao-treino-some/fechamento-*.txt`)

Cada comando rodou uma vez, um por vez, com a saída completa no arquivo indicado.

| Passo | Resultado | Arquivo |
|---|---|---|
| typecheck | 0 erros | `fechamento-1-typecheck.txt`, de novo depois do conserto em `fechamento-9-typecheck.txt` |
| lint | 0 erros, 1 aviso (`estadoGravacao` sem uso em `tests/navegador-kids-mapas.test.mjs`, que já estava na main e08eb63 e não é deste trabalho) | `fechamento-2-lint.txt`, `fechamento-10-lint.txt` |
| build | ok, artefato validado | `fechamento-3-build.txt` |
| test:rapido | 1.586 testes: 1.585 passam, 0 falham, 1 pulado | `fechamento-4-test-rapido.txt` |
| navegador dos arquivos tocados | Rodados juntos, 3 falharam com «Vite exited before ready» (3 servidores Vite ao mesmo tempo). Sozinhos: `navegador-novo-treino-prescrever` 1/1, `navegador-conquistas-reais` 10/10, `navegador-treino-some` 2/2 | `fechamento-5-*.txt` |
| suíte inteira (uma vez, 120 s por teste) | 1.716 testes: 1.703 passam, 10 falham, 1 cancelado, 2 pulados; 92 min. Todas as falhas são de navegador do Jogo Kids | `fechamento-6-suite-inteira.txt` |

### Defeito que a suíte achou (meu) e o conserto

1. **Os 3 arquivos do Kids que falharam também falharam sozinhos nesta branch.** Comemoração 0/1, monstro 0/1, kids 0/9 (`fechamento-7-*`).
2. **Na main, o teste da comemoração passou** (`fechamento-8-kids-comemoracao-na-main.txt`).
3. **Bisseção:**
   - com o `src/` todo da main, passa;
   - desfazendo nuvem, captura do console e CSS, passa;
   - desfazendo **só** a captura do console, passa;
   - desfazendo só o `app-storage.ts`, falha (`fechamento-8-*`).
4. **Causa apontada pela bisseção:** a minha 1ª versão do diagnóstico trocava o `console.info` da página inteira para pescar a linha.
   - Não achei quem, no jogo, chama `console.info` com frequência. **O mecanismo exato ficou sem explicação.**
   - Ver também o item 6.
5. **Conserto (teste primeiro):**
   - o `console.info` fica intacto;
   - a linha vai ao relato por `registrarDiagnostico`;
   - o teste novo falhou antes (`fechamento-9-console-antes.txt`) e passa depois, 9/9 (`fechamento-9-console-depois.txt`).
6. **Depois do conserto:**
   - `navegador-kids` 9/9, `navegador-treino-some` 2/2, `navegador-relato-erro` 2/2;
   - na mesma rodada, comemoração e monstro ainda falharam por tempo (207 s e animação de 3,9 s; `fechamento-9-*`);
   - rodei os dois na main logo em seguida: passaram em 56 s e 77 s (`navegador-kids-*-main-2.txt`);
   - e nesta branch logo depois: **monstro 1/1 em 53 s, comemoração 1/1 em 75 s** (`fechamento-10-*`).
   - Esses dois testes medem animação em tempo real e oscilam muito com a carga da máquina: um mesmo teste levou de 75 a 229 s.
   - Por isso **a bisseção não separa com certeza o efeito da troca do `console.info` da lentidão da máquina.**
   - O conserto fica porque é o desenho mais seguro: não mexe em nada global da página.

## Leitura crítica do meu próprio diff

- `app-storage.ts` (gravação igual não faz nada):
  - O texto guardado nunca muda. Só deixa de haver o aviso à nuvem quando nada mudou.
  - Conferi quem depende desse aviso. A restauração «Sim» (`enviarDadosRestaurados`) marca as chaves direto no motor, e o envio confirmado (`confirmarEnvio`) compara o local com a nuvem antes. Nenhum dos dois depende de regravar o mesmo valor.
  - Risco residual: um valor que já estava diferente da nuvem e fora da fila (gravado durante uma pausa de restauração respondida com «Não») antes subia na próxima regravação igual. Agora só sobe na próxima mudança real ou num envio confirmado. Antes disso, qualquer regravação igual furava o «Não»; agora o «Não» se mantém.
- `sincronizacao-nuvem.mjs`: só o temporizador padrão virou função que chama `setTimeout` direto. Os testes injetam o seu próprio temporizador.
- `diagnostico-conclusao.mjs`:
  - só lê;
  - roda depois da gravação, dentro de `try/catch`, sem bloquear a conclusão;
  - usa `propriaDe` para as chaves do aluno;
  - não escreve nome de aluno, só ids.
- Captura do console: não troca mais o `console.info`. O diagnóstico entra por `registrarDiagnostico(window, texto)`, que não faz nada se a captura não estiver instalada.
- Item 2: nada grava; o aviso só aparece quando o motivo é exatamente `activation_anchor_missing`.
- Item 4:
  - o botão chama a mesma `openWorkoutBuilder()`, que já confere autoria e quarentena;
  - não há botão novo na Biblioteca;
  - a regra CSS nova só alinha a linha, sem cor nem tamanho novos.

## O que ficou sem prova

- O gatilho exato do «apagado na nuvem» no navegador do Ricardo:
  - provado só no motor;
  - o eco é o gatilho provável;
  - a regra de exclusão não foi mudada.
- Firefox: não testado (ver 1.5c).
- Listas que não abrem: não reproduzidas no código atual; a ligação com o eco é hipótese apoiada pela medição.
- As medições rodaram no modo de desenvolvimento, com o React de desenvolvimento, que é mais lento. No site publicado (build) os números tendem a ser menores.

## Real × demonstração

Todos os dados usados são de demonstração, numa nuvem falsa local. Nada foi lido ou gravado no Supabase real. Não houve SQL.

## Observações

- A pasta `Fotos academia/` (não rastreada) já existia antes deste trabalho. Não foi tocada nem entrou no commit.
- O `local.mjs` grava a cópia de trabalho em `%LOCALAPPDATA%` no C:; é o desenho do projeto.
- Uma cópia temporária de `TelaTreinoConcluido.tsx` foi guardada em `%TEMP%` (C:) por alguns segundos, durante a prova de que o teste falha sem o aviso, e apagada logo depois.

Motor que rodou: Opus 5.5 · potência [NÃO VERIFICADO] (pedido: Opus 5.6 · Alto; diferente) — suficiente para achar e provar o eco entre abas e fechar os itens 2 a 4; a minha 1ª versão do diagnóstico (troca do console.info) só foi pega pela suíte inteira, e o gatilho exato do «apagado na nuvem» ficou sem prova no navegador; um motor mais forte talvez evitasse a troca do console.info.
