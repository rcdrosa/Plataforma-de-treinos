# Planeta Terrinha: relatório do bloco (ramo `planeta-terrinha`)

Pedido M-20261221-05, classe `sessao-longa-alto`, projeto Academia Terra. Ramo criado da `origin/main` `7d85684`
(merge do PR 23). Começo: 22/12/2026, 05:34. Comandos rodados por `node scripts/local.mjs <comando>` (as
dependências ficam fora do Drive). **Nada foi aplicado no Supabase real**: o 006 é só um arquivo. Não usei o
conector do Supabase e não rodei `kids:enviar` nem `smoke:nuvem`. Todo teste usou dados falsos: o modo local do
navegador, a nuvem falsa (`tests/helpers/fake-cloud.mjs` e `kids-postgrest-falso.mjs`), o Postgres em memória
(PGlite) e arquivos de jogo falsos (PNG de uma cor). A arte de verdade do pacote foi só LIDA, em duas rodadas
de captura que ficam fora do git.

Saídas completas de cada comando: `docs/kids/verificacao-planeta-terrinha/`. Plano com as provas de cada fase:
`docs/kids/PLANO-PLANETA-TERRINHA.md`.

## 1. O plano final (o que ficou feito)

| Fase | O que é | Commit |
|---|---|---|
| 0 | ramo, inventário do pacote, plano | `5af947f` |
| 1 | fila deduzida das sessões (D2), dado forçado D20, abandono, partida salva, repositório com "falta o 006" (D5), leitor tolerante dos itens antigos (D3), chaves locais (D4), `006_kids_admin.sql` (só arquivo) com teste PGlite | `4fe1497` |
| 2 | administração com 4 abas (Crianças, Treinos, Exercícios, Histórico); "▶ Começar o jogo"; "Quem vai jogar agora?"; carregamento; travas síncronas; "Salvando… / Salvo" | `1b5ecde` |
| 3 | fila no jogo; Sair (Continuar mais tarde / Encerrar); partida salva (Continuar partida / Começar nova); dado D20 3D com o 2D de reserva | `70b4623` |
| 4 | monstro de cada bioma, jokenpô animado, derrota, maldição, véu roxo, 3 lugares novos | `b76e3c8` |
| 5 | Professor Terrinha (ciclo de exercícios, acena, fala) e a comemoração (high five, pose, placar) | `1de7135` |
| 6 | cabeçalho do 005, música desligada lembrada, `Jogo Kids/` fora do `.gitignore` | `e5c77fe` |
| 7.2 | achados do revisor: Encerrar pela metade, partida encerrada em outro aparelho, leitura das partidas que falha, 006 pela metade | `827b7e1` |
| 7.3–7.5 | capturas, PR em rascunho, este relatório | (último commit) |

A ordem das telas (D7) é: PIN → administração → "▶ Começar o jogo" → "Quem vai jogar agora?" → carregamento →
bichinho → dado → jogo. As constantes ficam em `src/funcionalidades/kids/config/temporada-1.mjs` (D8). Os lugares
das paradas, as senhas e as charadas dos baús NÃO foram mexidos (continuam provisórios). A música do Deserto e do
Pântano continua silêncio. Nenhuma arte nova foi gerada.

## 2. Os comandos do 006, na ordem (um por vez)

Arquivo: `supabase/migrations/006_kids_admin.sql`. Explicação de cada parte: `supabase/LEIA-ME.md`, seção do 006.
**Ainda não aplicado.** Só comandos que não destroem: nenhum drop, delete, truncate, revoke, rename nem update em
massa. O 11 dá um valor padrão à coluna nova; não reescreve linhas uma a uma.

1. Tabela `kids_exercicios` (nome de 1 a 40 letras; medida `repeticoes` ou `segundos`; `aposentado`).
2. Índice único em `lower(btrim(nome))`: nome repetido recusado, sem ligar para maiúscula e espaço nas pontas.
3. RLS ligada em `kids_exercicios`.
4. `grant select, insert, update` em `kids_exercicios` para `authenticated` (sem delete).
5. Políticas de `kids_exercicios`, só para quem está em `team_members` (`(select public.is_team_member())`), dentro de `do $$` que confere `pg_policies`.
6. `kids_treinos.arquivado` (coluna nova, `add column if not exists`, padrão `false`).
7. Tabela `kids_filas` (`crianca_id` chave, `itens` = [{ id, treino_id }], `versao`).
8. RLS ligada em `kids_filas`.
9. `grant select, insert, update` em `kids_filas` para `authenticated` (sem delete).
10. Políticas de `kids_filas`, só para a equipe.
11. `kids_sessoes.resultado` (`concluida` | `abandonada`, padrão `concluida`).
12. `kids_sessoes.fila_item_id` (null nas sessões antigas).
13. Índice para achar as sessões de um item da fila.
14. Tabela `kids_partidas_salvas` (uma por criança; `estado` null = descartada, nunca delete).
15. RLS ligada em `kids_partidas_salvas`.
16. `grant select, insert, update` em `kids_partidas_salvas` para `authenticated` (sem delete).
17. Políticas de `kids_partidas_salvas`, só para a equipe.
18. Semente: os nomes de exercício dos treinos antigos viram exercícios Kids, em repetições (`insert … select … on conflict do nothing`).

Nada para `anon`. Ninguém apaga. Testado em PGlite partindo do 001 como foi aplicado + 002 a 005, rodado DUAS vezes
seguidas no mesmo banco (`tests/kids-supabase-006.test.mjs`). As consultas de conferência estão comentadas no fim do
arquivo.

## 3. Inventário do pacote (33 arquivos do v3, conferidos nome por nome)

Pasta `G:\My Drive\Claude Projects\Jogo Kids pacote\jogo-kids-pacote\arquivos-do-jogo\`. Só lida: nada copiado,
movido, apagado nem renomeado. Total da pasta: 60 arquivos (27 do v2 + 33 do v3).

| Grupo | Arquivos | Qtde |
|---|---|---|
| Monstros | `monstro_floresta_base`, `_jokenpo`, `_reacoes`, `_derrotado`; o mesmo para `gelo`, `deserto` e `pantano` (`.png`) | 16 |
| Unicórnio | `unicornio_jokenpo.png`, `unicornio_reacoes.png` | 2 |
| Terrinha | `terrinha_base.png`; `terrinha_flexao`, `_polichinelo`, `_barra`, `_agua` (`.png`); `terrinha_comemoracao_highfive.png`, `terrinha_comemoracao_poses.png` e as duas `_mascara.png` | 9 |
| Lugares | `zoom_gelo_2`, `zoom_deserto_6`, `zoom_pantano_3`, cada um em `.jpg` e `_maldito.jpg` | 6 |

Todos os 33 estão presentes. A arte nunca entra no repositório (o repositório é público). O teste de contrato
`kids-arquivos-fora-do-site` confere isso e passou a reconhecer as tiras novas (`terrinha_*`, `unicornio_*`).

## 4. Mutações (o teste pega o erro de propósito?)

Cada mutação foi feita à mão no código, o teste rodou, e o código foi restaurado e conferido com grep.

| # | O que estraguei | Resultado |
|---|---|---|
| M1 | `fila.mjs`: abandono passa a concluir | 4 de 29 falharam ("abandonar não anda", "ponta a ponta"…) |
| M2 | `fila.mjs`: a fila anda pela contagem de sessões, não pelo item | 8 de 29 falharam |
| M3 | não salvar a partida no fim da parada | o caso 1 da fila falha |
| M4 | Encerrar sem gravar a abandonada | o caso 2 da fila falha |
| M5 | o dado 3D mira a face seguinte | "actual '4', expected '3'" e "actual '8', expected '7'" |
| M6 | reações do jokenpô trocadas | o teste do monstro falha com "monstro ri" |

Nos achados do revisor (seção 5), cada teste novo foi visto falhar com o código antigo antes da correção. As saídas
estão em `7-2-antes-da-correcao.txt`, `7-2-unidade-antes.txt`, `7-2-fila-com-1-e-2-sem-o-3.txt`,
`7-2-admin-sem-a-correcao-3.txt` e `7-2-006-pela-metade-antes.txt`.

## 5. Revisor novo (7.2)

Um agente novo, que não escreveu o código, leu só o diff de `fila.mjs`, `repositorio-kids.mjs`, `sessao.mjs`,
`registro-sessao.mjs`, dos componentes que gravam (Sair, Continuar, conclusão) e do 006. O texto inteiro dele está em
`docs/kids/verificacao-planeta-terrinha/7-2-revisor.txt`.

**Veredito dele:** 1 achado ALTO confirmado, 1 ALTO plausível (dois aparelhos) e 3 baixos. Nada em (c): nenhum SQL
destrutivo, nenhuma política para `anon`, nenhum grant de delete. Em (d), nada grave, com uma ressalva para o
momento em que o 006 estiver sendo aplicado.

| Achado | O que podia acontecer | O que fiz | Prova |
|---|---|---|---|
| 1 (ALTO, a/b) | Encerrar falha no meio; a criança volta ao jogo, conclui, e a conclusão não grava (a sessão já estava gravada como abandonada) | **Corrigido.** Cada aba sai do jogo logo que a sessão dela está gravada (`tirarAba`); a partida salva que sobrar não volta (`lerPartida` ignora a partida cuja sessão já tem linha) | fila 7 e 8 (falharam antes, passam); unidade "tirarAba" e "partida salva cuja sessão já tem linha" |
| 2 (ALTO plausível, a/b) | Outro aparelho encerrou ou começou de novo; este navegador reabre direto no jogo e a conclusão se perde | **Corrigido em parte.** Ao reabrir, as sessões são conferidas na nuvem: a encerrada não volta e a administração avisa "A partida de <nome> já foi encerrada em outro aparelho". Sem resposta da nuvem, a aba fica (nada se perde) | fila 8 |
| 3 (baixo, b) | A leitura das partidas salvas falha; "Começar" segue ligado e a partida nova grava por cima da salva | **Corrigido.** "▶ Começar" fica desligado, com "Tentar de novo" | admin 3 (falhou antes, passa) |
| (d) ressalva | 006 aplicado pela metade (passos 7 a 11): a conclusão não grava e a criança fica presa na comemoração | **Corrigido.** `salvarSessao` grava de novo sem as colunas novas quando vem "falta o 006" | unidade "006 aplicado pela metade" (falhou antes, passa) |
| 4 (baixo, plausível) | Logo depois de recarregar, duas gravações da partida salva podem chegar fora de ordem | **Não corrigido** (ver seção 8) | — |
| 5 (baixo) | Com a janela "Quem vai jogar agora?" aberta enquanto outro aparelho conclui o mesmo item, o treino seguinte pode repetir (a fila não se corrompe) | **Não corrigido** (ver seção 8) | — |

## 6. O que foi testado, e com que dados

Tudo com dados FALSOS (o modo local do navegador, a nuvem falsa e o PGlite). Nenhum dado real foi tocado.

| Comando | Resultado | Saída |
|---|---|---|
| `typecheck` | saída 0 | `7-2-typecheck.txt` |
| `lint` | saída 0 (0 erros, 0 avisos) | `7-2-lint.txt` |
| `build` | saída 0 | `7-1-build.txt`, `7-1-build-antes-da-suite.txt` |
| `build:pages` | saída 0; pacote principal 1.227.039 bytes (antes do three: 1.227.010); three só no `dado-3d-*.js` | `7-1-build-pages.txt`, `7-1-pacote-final.txt` |
| `test:rapido` | 1443 testes, 1441 passaram, 2 falharam: `html-renderizado` e `titulo-pagina` ("worker.fetch is not a function"), porque rodei o `build:pages` depois do `build`; com o `build` de novo, os dois passam | `7-1-test-rapido.txt`, `7-1-dois-depois-do-build.txt` |
| navegador do Kids, um arquivo por vez (kids, fila, dado, monstro, comemoração, admin, área logada) | 26 de 26 | `7-1-navegador-kids.txt` |
| depois dos achados: admin + fila | 11 de 11 | `7-2-depois-da-correcao.txt` |
| unidade do Kids depois dos achados (regras, repositório, gravação) | 47 de 47 | `7-2-006-pela-metade-depois.txt` |
| suíte completa (`test:all`), uma vez, depois do `build` | **1530 testes, 1529 passaram, 0 falharam, 1 pulado** (o do `index.html` do Pages, que se pula sozinho sem `dist/client` e passou no `test:rapido`); 16 min | `7-1-test-all.txt` |

Comparação com as falhas conhecidas:
- `RELATORIO-AJUSTES-1`: só as 2 do `build:pages` antes do `build` (as mesmas daqui).
- `base-real`: as "conhecidas sem build" são `html-renderizado`, `titulo-pagina` e `kids-arquivos-fora-do-site`, e a suíte completa passou 1450 de 1452.

Conferido por grep: o código do Kids não importa nada das áreas dos adultos (alunos, treinos, nuvem, backup…).
A única exceção é a tela do PIN, que usa a conferência do PIN do administrador (`alunos/conferencia-pin.mjs` e
`perfis-selecao.mjs`). Ela já existia antes deste bloco (commit `04a52c3`) e foi mantida na decisão 6.

**Capturas** em `docs/kids/capturas-planeta-terrinha/`. As do repositório não têm arte do pacote:
- administração: `admin-inicio`, `admin-criancas`, `admin-treinos`, `admin-exercicios`, `admin-quem-joga`, `admin-sem-006`;
- dado: `dado-n3`, `dado-n7`, `dado-2d`;
- telas novas da Fase 7: `sair`, `sair-encerrar`, `quem-joga-partida-salva` e `aviso-outro-aparelho`. Saíram do teste da fila com `TERRA_CAPTURAS` (8 de 8, `7-3-fila-com-capturas.txt`) e eu as conferi olhando.

As que têm arte de verdade ficam em `com-arte/`, fora do git (`.gitignore`). Eu as conferi olhando:
`monstro-chegada`, `monstro-derrota`, `monstro-vitoria`, `monstro-derrotado`, `professor-exercicio`,
`professor-acena` e `comemoracao`.

## 7. Decisões que tomei sozinho

1. Os testes de navegador do jogo rodam no modo local, que passa pelo mesmo repositório do Supabase; os de unidade rodam nos dois adaptadores.
2. O bichinho escolhido vai na sessão (`missao.personagem`), não é regravado em `kids_praticantes` (o 006 não dá update nessa tabela).
3. `kids_partidas_salvas.versao` = versão do formato da partida (1).
4. Sem o 006: os treinos antigos continuam jogáveis (escolhe-se o treino na janela); criar e editar treino fica desligado; a sessão grava sem `resultado` e sem `fila_item_id`.
5. Recarregar no meio do jogo volta direto ao jogo, sem PIN (como antes).
6. O PIN é o do administrador da Terra.
7. O cartão do menu mudou de título, mas o `data-modulo` continua `kids`.
8. A prévia da névoa na administração baixa só `thumb_vila.jpg`.
9. "+ Adicionar criança" no jogo pede o PIN e abre a janela "Quem vai jogar agora?".
10. Fechar a última aba volta ao PIN.
11. **O Sair vale para TODAS as abas** (todas as crianças da sessão).
12. Sem o 006, "Continuar mais tarde" guarda o jogo só neste navegador.
13. Abas ainda no dado são largadas no Sair (não havia progresso).
14. Abas que já terminaram e ainda não foram guardadas são guardadas no Sair.
15. O dado 3D tem um botão "🎲 Rolar o dado"; arrastar só gira.
16. A face mostrada é a primeira face com o número N.
17. Os 3 lugares novos usam o enquadramento de chegada da Floresta 1.
18. A largura do quadro sai da largura da tira ÷ número de quadros.
19. Sem a tira `derrotado`, o monstro mostra a versão fofa da `base`.
20. O véu fica por cima das figuras e por baixo da névoa.
21. Com as tiras, a revelação da jogada dura 2,0 s (antes 1,6 s).
22. "Perto" do Professor = 4 × o raio da conversa.
23. "Fala" é o quadro da conversa; o "joinha" aparece na pose final.
24. O "!" sobre o Professor só fica no provisório.
25. A pose final alterna pela paridade da semente do jogo (não estritamente).
26. O tempo do placar é o tempo ativo, o mesmo do histórico.
27. "Continuar" é o antigo "Fechar esta aba".
28. (7.2) A partida salva cuja sessão já tem linha não volta; a linha da partida fica como está (não é apagada) e a próxima gravação a troca.
29. (7.2) Ao reabrir, a conferência das sessões acontece enquanto os arquivos baixam; sem resposta da nuvem, a aba fica.
30. (7.2) O teste da leitura que falha foi para `navegador-kids-admin` (nuvem falsa por HTTP): no modo local a leitura não falha nunca.
31. Para o dado 3D: three 0.170.0 e @types/three 0.170.0 por npm, com versão fixa. three é baixado só na tela do dado.

## 8. Achados pendentes, com o custo

| Achado | Risco | Custo para corrigir |
|---|---|---|
| Revisor 4: duas gravações da partida logo depois de recarregar, fora de ordem | baixo; o "Continuar" já percebe e avisa | ~30 min: guardar a promessa do "tem o 006?" e entrar na fila de gravações antes de qualquer espera; 1 teste de unidade |
| Revisor 5: treino repetido com a janela aberta enquanto outro aparelho conclui | baixo; a fila não se corrompe | ~30 min: no "Começar", recalcular o próximo item com as sessões recém-lidas; 1 teste |
| Revisor 2, resto: os dois aparelhos com "Continuar partida" da MESMA partida ao mesmo tempo | baixo (exige dois aparelhos abertos juntos) | ~1 h: gravar a partida só se a sessão dela for a esperada; teste com dois navegadores |
| Revisor 1, resto: a trava `salvas` vale por id, não por id + resultado | sem efeito hoje (a aba abandonada sai do jogo) | ~15 min |
| A tela do PIN do Kids lê o PIN do administrador da Terra (`alunos/`) | nenhum dado é lido nem gravado lá; só a conferência do PIN | decisão do Vinicius: PIN próprio do Kids = chave nova + tela de troca, ~1 h |
| O nome do usuário do Windows aparecia no caminho da cópia de trabalho dentro das saídas | o repositório é público | **trocado por `<usuario>`** nas saídas deste bloco. Continua nos commits antigos deste ramo (tirar de lá exigiria reescrever o histórico; não fiz) e em 3 documentos que já estão na `main` (`docs/design-grimorio/RELATORIO.md`, `docs/kids/RELATORIO.md`, `docs/renomeacao/antes/log-captura.txt`): ~10 min num commit à parte, se o Vinicius quiser |

## 9. Passeio em localhost para o Vinicius (depois de o 006 ser aplicado)

1. No PowerShell, na pasta do projeto: `node scripts/local.mjs dev:nuvem`; abra http://localhost:5173/ e entre com a equipe.
2. Abra o cartão "Planeta Terrinha", digite o PIN do administrador. A faixa amarela do 006 **não** deve aparecer.
3. Aba Exercícios: os nomes dos treinos antigos já estão lá (semente). Crie "Polichinelo" em segundos e tente criar "polichinelo" de novo: deve recusar.
4. Aba Treinos: crie "Treino A" com 3 exercícios e "Treino B" com 2. Salve; aparece "Salvo".
5. Aba Crianças: escolha uma criança, ponha Treino A e Treino B na fila. O aviso deve dizer "tem apenas mais 2 treinos".
6. "▶ Começar o jogo" → marque a criança → bichinho → dado. O dado deve parar em 3 (3 exercícios) e a missão dizer 2 baús e 1 monstro.
7. Faça uma parada, clique em Sair → "Continuar mais tarde". Recarregue a página, entre de novo, "▶ Começar o jogo": a criança mostra "partida salva" com "Continuar partida" marcado. Continue: ela volta no mesmo ponto.
8. Sair → Encerrar → "Sim, encerrar". Na aba Histórico a sessão aparece como Abandonado, e o próximo treino continua sendo o Treino A.
9. Jogue o Treino A até o fim e fale com o Professor Terrinha: high five, pose e placar. Clique em Continuar. Na fila, o Treino A fica concluído e o próximo passa a ser o Treino B; o aviso diz "tem apenas mais 1 treino".
10. Em outro computador (ou outra janela anônima), entre e confira que o histórico e a fila são os mesmos. Se algo não bater, guarde o print e avise o Claude do projeto.

## 10. Calibração

- Código M-20261221-05, classe `sessao-longa-alto`, projeto Academia Terra.
- Pedido: **Opus 5.5 · Alto**. Rodou: **Opus 5.5** (`claude-opus-5-5`, lido do meu próprio contexto); potência **[NÃO VERIFICADO]** (não aparece para mim). Pedido × rodou: modelo **igual**; potência não conferida.
- Tempo: 05:34 → ~08:20 (2 h 45 min). Código das Fases 0 a 6: ~100 min (05:34 → 07:14), contando os testes escritos junto. Verificação (Fase 7): ~65 min (07:15 → 08:20), quase tudo esperando testes de navegador. A sessão foi resumida uma vez (contexto cheio) e uma rodada de teste foi cortada quando a sessão fechou; foi rodada de novo.
- Voltas de retrabalho: **5**:
  1. Fase 1: o salvarTreino gravava sem o `exercicio_id`;
  2. Fase 3: o dado 2D girava para sempre (`useMemo`);
  3. Fase 5: o placar cortava "2 de 2 baús";
  4. Fase 7.1: a ordem `build:pages` → `build`;
  5. Fase 7.2: os achados do revisor.
- Testes que falharam por erro meu (no teste, não no código): **7**, todos pegos por mim:
  - Fase 1: a sessão "terminada" que não terminava;
  - Fase 1: a mensagem ambígua no `assert.throws`;
  - Fase 7.2: o teste 8 dependia do fim do teste 7;
  - Fase 7.2: o `assert.equal` de uma sessão inteira estourou a memória ao mostrar a diferença;
  - Fase 7.2: a linha falsa do "outro aparelho" procurava a criança por `crianca_id` (o certo é `praticante_id`);
  - Fase 7.2: o teste 9 forçava falha numa leitura que, no modo local, nunca falha;
  - lint: `react-hooks/refs` no jokenpô.
- Erros de julgamento: **4**. A coluna "um motor mais forte evitaria?" é a minha estimativa.

  | Erro | Quem pegou | Motor mais forte evitaria? |
  |---|---|---|
  | (1) o Encerrar não tirava a aba depois de gravar o abandono | o revisor | provavelmente sim |
  | (2) não conferir, ao reabrir, se a sessão já tinha sido encerrada em outro aparelho | o revisor | talvez |
  | (3) deixar o "Começar" ligado quando a leitura das partidas falha | o revisor | talvez |
  | (4) rodar o `build:pages` depois do `build` antes da suíte | eu | não (já era conhecido; foi descuido) |

- Erros de ferramenta: **3**, todos pegos por mim:
  - um `sed` renomeou por engano a assinatura em `desenhos.d.mts`;
  - dois arquivos de navegador rodados juntos derrubaram o Vite;
  - a rodada da fila cortada no fechamento da sessão.
- Decisões fora do pedido:
  - as decisões 1 a 31 da seção 7;
  - a captura das telas novas da Fase 7 no teste da fila (só com `TERRA_CAPTURAS`).

Motor que rodou: Opus 5.5 · [NÃO VERIFICADO] (pedido: Opus 5.5 · Alto; igual) — suficiente
