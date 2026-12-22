# Plano do bloco PLANETA TERRINHA (ramo `planeta-terrinha`)

**Se esta sessão parar, continue pela primeira linha pendente.**

Começo: 22/12/2026, 05:34. Ramo criado a partir da `origin/main` `7d85684`, que é o merge do PR 23 (`modo-base-real`).
Fonte das regras: `REGRAS-DO-JOGO-v3.md` do pacote (seções 1 a 12). Desenho técnico: D1 a D8 do pedido (M-20261221-05).

## Inventário do pacote (Fase 0, conferido nome por nome em 22/12 05:30)

- Pasta: `G:\My Drive\Claude Projects\Jogo Kids pacote\jogo-kids-pacote\`.
  - Tem `REGRAS-DO-JOGO-v3.md`, `LEIA-ME-v3.txt` e `referencias\`:
    - `admin-kids\index.html`;
    - `dado-3d\` (`index.html`, `three.module.min.js`, `RoomEnvironment.js`);
    - `final-comemoracao-v1.jpg` e `lugares-amaldicoados.jpg`;
    - `SPRITES.md` e `sprites-manifesto.json`.
- `.env.local`: `TERRA_KIDS_ARQUIVOS=G:\My Drive\Claude Projects\Jogo Kids pacote\jogo-kids-pacote\arquivos-do-jogo`, que é o caminho certo.
- Os 33 arquivos do v3 estão em `arquivos-do-jogo\`, todos presentes (nenhum falta):
  - monstros, 16: `monstro_{floresta,gelo,deserto,pantano}_{base,jokenpo,reacoes,derrotado}.png`;
  - unicórnio, 2: `unicornio_jokenpo.png` e `unicornio_reacoes.png`;
  - Terrinha, 9:
    - `terrinha_base.png`;
    - `terrinha_flexao.png`, `terrinha_polichinelo.png`, `terrinha_barra.png` e `terrinha_agua.png`;
    - `terrinha_comemoracao_highfive.png` e `terrinha_comemoracao_poses.png`;
    - as duas `_mascara.png`;
  - lugares, 6: `zoom_gelo_2`, `zoom_deserto_6` e `zoom_pantano_3`, cada um em `.jpg` e `_maldito.jpg`.
- A pasta tem **60 arquivos** no total: 27 do v2 e 33 do v3.

## Itens

Legenda: pendente | feito | feito com ressalva | não feito.

| Fase | Item | O que é | Arquivos | Teste que prova | Estado |
|---|---|---|---|---|---|
| 0 | — | ramo, inventário, plano | este arquivo | — | feito |
| 1 | 1a | fila deduzida das sessões (D2) | `kids/fila.mjs` (+ `.d.mts`) | `tests/kids-fila.test.mjs` | feito |
| 1 | 1b | dado forçado D20 e divisão (D8) | `kids/missao.mjs`, `config/temporada-1.mjs` | `tests/kids-regras.test.mjs` (dado), `tests/kids-fila.test.mjs` | feito |
| 1 | 1c | `registroDoAbandono` e sessão com `resultado` e `fila_item_id` | `kids/registro-sessao.mjs` | `tests/kids-gravacao.test.mjs` | feito |
| 1 | 1d | partida salva: `partidaParaJson` e `partidaDoJson` | `kids/partida-salva.mjs` | `tests/kids-partida-salva.test.mjs` | feito |
| 1 | 1e | repositório: operações novas nos 2 adaptadores e "falta o 006" (D5) | `kids/repositorio-kids.mjs`, `kids/itens-treino.mjs` (D3), `tests/helpers/fake-cloud.mjs` | `tests/kids-repositorio-admin.test.mjs` | feito |
| 1 | 1f | `006_kids_admin.sql` (só arquivo) e teste PGlite | `supabase/migrations/006_kids_admin.sql` | `tests/kids-supabase-006.test.mjs` | feito |
| 1 | 1g | mutação manual das 2 regras críticas | `kids/fila.mjs` | saída anotada abaixo | feito |
| 2 | A1/A2 | nome "Planeta Terrinha"; «praticante» → «criança» nos textos visíveis | componentes do Kids, cartão do menu (`AreaLogada.tsx`, `data-modulo` continua `kids`), título da aba | `tests/navegador-kids-admin.test.mjs`, `tests/navegador-area-logada.test.mjs` | feito |
| 2 | 2b | administração com 4 abas (substitui a TelaRicardo e a TelaCrianca, apagadas) | `componentes/admin/*`, `TelaPinKids.tsx`, `TelaPersonagem.tsx`, `kids.css` | `tests/navegador-kids-admin.test.mjs` | feito |
| 2 | 2c | "▶ Começar o jogo", "Quem vai jogar agora?" e carregamento | `componentes/admin/JanelaQuemJoga.tsx`, `CarregandoKids.tsx`, `KidsJogo.tsx` | idem e `tests/navegador-kids.test.mjs` (8 casos no fluxo novo) | feito |
| 2 | 2d | travas síncronas e "Salvando… / Salvo" | `componentes/admin/comum.tsx` (`useGravacao`) | duplo clique no Salvar grava 1 vez (`navegador-kids-admin`) | feito |
| 3 | 3a | fila no jogo | `KidsJogo.tsx`, `sessao.mjs` | `tests/navegador-kids-fila.test.mjs` | feito (Fase 3) |
| 3 | 3b | botão Sair: Continuar mais tarde e Encerrar | `componentes/JanelaSair.tsx` | idem | feito (Fase 3; o Sair vale para TODAS as abas) |
| 3 | 3c | Continuar partida e Começar nova | `JanelaQuemJoga.tsx`, `KidsJogo.tsx` | idem | feito (Fase 3) |
| 3 | 3d | testes de navegador da fila e da partida salva | `tests/navegador-kids-fila.test.mjs` | — | feito (Fase 3: 0 de 6 antes do código, 6 de 6 depois) |
| 3 | 3e | dado 3D (C1) | `componentes/TelaDado.tsx`, `motor/dado-3d.ts` | captura com N = 3 e N = 7 e tamanho do pacote | feito (Fase 3) |
| 4 | 4a–4e | monstros, pedra-papel-tesoura animado, amaldiçoado, véu, lugares novos | `AreaZoom.tsx`, `PedraPapelTesoura.tsx`, `motor/cena-zoom.mjs`, `motor/sprites.mjs`, config | capturas e teste de encontro inteiro | feito (Fase 4) |
| 5 | 5a–5c | Professor Terrinha e comemoração | `motor/motor-mapa.mjs`, `TelaConclusao.tsx`, `motor/cor-mascara.mjs` | `tests/kids-cor-mascara.test.mjs` e capturas | feito (Fase 5) |
| 6 | G1 | cabeçalho do 005 | `supabase/migrations/005_kids.sql` (só comentário) | teste PGlite do 005 continua passando | feito (Fase 6) |
| 6 | G2 | música desligada lembrada ao recarregar | `motor/musica.mjs`, catálogo do backup | teste | feito (Fase 6) |
| 6 | G3 | tirar "Jogo Kids/" do `.gitignore` | `.gitignore` | `kids-arquivos-fora-do-site` | feito (Fase 6) |
| 7 | 7.1–7.5 | conferência, revisor, capturas, PR em rascunho, relatório | `docs/kids/RELATORIO-PLANETA-TERRINHA.md` | saídas gravadas | feito (Fase 7) |

## Decisões de desenho tomadas na Fase 0 (detalhe no relatório)

1. Os testes de navegador do JOGO rodam no modo local. Os do modo local usam `remotoKidsLocal`, que passa pelo
   mesmo repositório do Supabase. Os testes de unidade rodam os mesmos casos nos dois adaptadores, com a nuvem
   falsa. A administração tem também um teste de navegador com a nuvem falsa por HTTP, nos dois estados: com o 006 e
   sem o 006.
2. O bichinho escolhido no jogo não é regravado em `kids_praticantes`: o 006 não dá `update` nessa tabela, e o D1
   não pede. Ele vai na cópia da criança dentro da sessão (`missao.personagem`). Na próxima vez, a tela de
   personagem já vem com ele marcado.
3. `kids_partidas_salvas.versao` guarda a versão do formato da partida (1).
4. Sem o 006, faltam a biblioteca de exercícios e as filas. Por isso:
   - os treinos já gravados continuam valendo para jogar, e o "Quem vai jogar agora?" deixa escolher o treino;
   - criar e editar treino fica desativado, com a faixa;
   - a sessão é gravada sem `resultado` e sem `fila_item_id`.
5. Recarregar a página no meio do jogo volta direto ao jogo pelo grupo local (`terra-kids-jogo-v1`), sem PIN, como
   hoje. Sem jogo em andamento, a entrada é PIN → administração.

## Saídas das provas (preenchidas a cada fase)

### Fase 1 (22/12, 05:40 → 06:35)

**Antes do código**, os 6 arquivos de teste falharam ao carregar, porque o código não existia:

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '...\kids\fila.mjs' imported from ...\tests\kids-fila.test.mjs
SyntaxError: The requested module '../src/funcionalidades/kids/registro-sessao.mjs' does not provide an export named 'registroDoAbandono'
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '...\kids\partida-salva.mjs'
SyntaxError: The requested module '../src/funcionalidades/kids/missao.mjs' does not provide an export named 'faceDoResultado'
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '...\kids\itens-treino.mjs'
```

**Primeira rodada com o código:** 4 falhas.
- Backup: `unknown-storage-key`. As chaves novas ainda não estavam no catálogo; agora estão.
- `salvarTreino` gravava o item antigo sem o `exercicio_id`, que ele deveria achar na biblioteca. Conserto: o item é
  procurado pelo nome ao salvar.
- 2 erros meus nos testes:
  - o teste montava uma sessão "terminada" que não terminava;
  - a mensagem passada ao `assert.throws` ficou ambígua.

**Depois:** os 10 arquivos (os novos e os `kids-*` antigos do 005, das regras, da gravação, dos ajustes, do mapa e
do envio) passaram:

```
ℹ tests 95
ℹ pass 95
ℹ fail 0
```

O teste PGlite roda o 006 duas vezes no mesmo banco, e o teste da semente roda quatro vezes. Tudo passa.

**Mutação manual (1g), em `fila.mjs`:**
- M1 tirou a regra "abandono não conclui": qualquer sessão com `fila_item_id` passava a concluir. Resultado: 4 de 29
  falharam:
  - "abandonar não anda";
  - "sessão sem item de fila e resultado desconhecido";
  - "ponta a ponta da fila", nos dois adaptadores.
- M2 tirou a regra "concluído = sessão concluída COM AQUELE item": a fila passava a andar pela contagem de sessões
  concluídas. Resultado: 8 de 29 falharam, entre eles:
  - "a mesma sessão gravada duas vezes";
  - "duas crianças com o mesmo treino";
  - "estado da fila";
  - "avisos";
  - "treino em fila pendente";
  - "ponta a ponta", nos dois adaptadores.
- Depois de desfazer, os 29 voltaram a passar. As duas linhas da regra foram conferidas por `grep`. O `git diff`
  não serve porque `fila.mjs` é arquivo novo, ainda sem commit.

`typecheck`: saída 0. `lint`: saída 0.

Ressalvas da Fase 1:
- A `TelaRicardo` antiga ganhou um tipo local do formato antigo só para compilar. Ela sai na Fase 2.
- Os 2 testes antigos do dado de 1 a 6 foram trocados por 2 de força igual (detalhe no comentário em
  `tests/kids-regras.test.mjs`).
- O teste de treinos de `kids-gravacao` passou a conferir o formato novo, gravado e lido.
- O teste do 005 (`kids-supabase`) passou a gravar a sessão sem as colunas do 006, como o app faz sem o 006.
- A constante `TIPOS_EXERCICIO` continua no config e é usada só pela `TelaRicardo` antiga.

## Provas da Fase 2 (22/12/2026)

- `node --test tests/navegador-kids-admin.test.mjs`: `✔ 1. com o 006 …` e `✔ 2. sem o 006 …` (ℹ pass 2, ℹ fail 0).
- `node --test tests/navegador-area-logada.test.mjs`: ℹ pass 4, ℹ fail 0 (cartão "Planeta Terrinha"; a administração não pede a lista do depósito; ao começar sem arquivos, "Faltam arquivos…").
- `node --test tests/navegador-kids.test.mjs`: ℹ pass 8, ℹ fail 0 (os 8 casos antigos no fluxo novo: PIN → administração → quem joga → bichinho → dado).
- testes rápidos do Kids + área logada: ℹ tests 106, ℹ pass 106, ℹ fail 0.
- typecheck: saída 0; lint: 0 erros, 0 avisos.
- Capturas (dados de teste do Supabase falso, sem arte): `docs/kids/capturas-planeta-terrinha/admin-inicio.png`, `admin-criancas.png`, `admin-treinos.png`, `admin-exercicios.png`, `admin-quem-joga.png`, `admin-sem-006.png`.
- Decisões da Fase 2: (6) o PIN pede o do administrador da Terra (`tentarPin`, o mesmo da TelaRicardo); (7) o cartão do menu mudou de título mas o `data-modulo` continua `kids`; (8) a prévia da névoa na administração baixa só `thumb_vila.jpg` (sem ela, fundo liso); (9) "+ Adicionar criança" no jogo pede o PIN e abre a administração já com a janela "Quem vai jogar agora?"; (10) fechar a última aba volta ao PIN.

## Provas da Fase 3 (22/12/2026)

- Antes do código: `tests/navegador-kids-fila.test.mjs` com ℹ pass 0, ℹ fail 6 (`docs/kids/verificacao-planeta-terrinha/fase3-antes-do-codigo.txt`). O caso 1 passava antes (a fila já tinha sido ligada na Fase 2) e foi reforçado com a partida salva sozinha no fim da 1ª parada; aí os 6 falharam.
- Depois do código, rodado sozinho: ℹ pass 6, ℹ fail 0 (`fase3-depois-do-codigo-fila.txt`). Rodado junto com `navegador-kids` (`fase3-depois-kids-e-fila-em-paralelo.txt`), o Vite do arquivo da fila caiu ao subir ("Vite exited before ready", dois Vite ao mesmo tempo); os 8 de `navegador-kids` passaram.
- Mutações manuais (restauradas, conferido com grep): M3, sem salvar a partida no fim da parada → o caso 1 falha; M4, Encerrar sem gravar a abandonada → o caso 2 falha; M5, o dado 3D mirando a face seguinte → os casos 1 e 2 do dado falham com "actual '4', expected '3'" e "actual '8', expected '7'".
- `tests/navegador-kids-dado.test.mjs`: ℹ pass 3, ℹ fail 0 (N = 3 com faces 1 a 5; N = 7 com faces 1 a 9; sem WebGL, dado 2D). A face conferida é a que ficou virada para a câmera pela rotação real do dado, não o alvo pedido. O teste do dado foi escrito junto com o código (não há "antes"); a prova de que ele pega erro é a M5. Ele pegou um defeito de verdade no dado 2D (a lista de faces recriada a cada desenho reiniciava a contagem e o dado girava para sempre), corrigido com `useMemo`.
- `navegador-kids` ℹ pass 8; `navegador-kids-admin` ℹ pass 2; `navegador-area-logada` ℹ pass 4; typecheck saída 0; lint 0 erros, 0 avisos.
- Pacote principal do `build:pages` (os .js do `modulepreload`, medido por `scripts/tamanho-pacote-pages.mjs`): antes 1.227.010 bytes, depois 1.227.039 bytes; three.js ausente do principal; está só em `dado-3d-*.js` (488.902 bytes), baixado na tela do dado (`pacote-antes-do-three.txt`, `pacote-depois-do-three.txt`). three 0.170.0 e @types/three 0.170.0 fixos via npm (o módulo do protótipo não é publicado como pacote; o npm com versão exata é o caminho mais leve e conferível).
- Capturas (dado desenhado por código, sem arte do pacote; fundo e bichinhos falsos): `docs/kids/capturas-planeta-terrinha/dado-n3.png`, `dado-n7.png`, `dado-2d.png`.
- Decisões da Fase 3: (11) o **Sair vale para TODAS as abas** (todas as crianças da sessão); (12) sem o 006, "Continuar mais tarde" guarda o grupo só neste navegador (como hoje) e volta ao PIN; (13) abas ainda no dado são largadas no Sair (o treino delas continua o próximo da fila; não havia progresso); (14) abas que já terminaram e ainda não foram guardadas são guardadas no Sair (Continuar mais tarde e Encerrar); (15) o dado 3D tem um botão "🎲 Rolar o dado" (o arrasto gira o cristal; clicar no cristal não rola, para o arrasto não virar rolagem sem querer); (16) a face mostrada é a primeira face com o número N (`faceDoResultado`).

## Provas da Fase 4 (22/12/2026)

- `tests/kids-sprites.test.mjs` (regras puras dos quadros: recorte, rugido, derrota com 0/4/5 e poeira no Deserto, sacudir, jogada, reações; sem tocar no navegador): ℹ pass 7. Todos os testes `kids-*`: ℹ tests 110, ℹ pass 110, ℹ fail 0.
- `tests/navegador-kids-monstro.test.mjs` (tiras FALSAS de uma cor só): um encontro inteiro: véu 0,15 no bioma com monstro → rugido (`base:1`) e parado (`base:0`) → maldição 1,00 → exercício → 1ª partida perdida de propósito (sacode 0..2, jogadas 3/4/5 certas, monstro ri 0..2, unicórnio triste e termina no 5) → tarefinha → 2ª ganha (monstro triste 3..5, unicórnio feliz 0..2) → tira `derrotado` até `derrotado:5` → maldição 0,00 em menos de 2,5 s → mapa sem véu. ℹ pass 1.
- Mutação M6 (reações trocadas em `quadrosDoJokenpo`): o teste falha com "monstro ri"; restaurado.
- O mesmo teste com a arte de verdade (`TERRA_KIDS_ARQUIVOS_REAIS` apontando para o pacote, só leitura): ℹ pass 1. Capturas em `docs/kids/capturas-planeta-terrinha/com-arte/` (chegada, derrota, vitória, derrotado), **fora do git** (`.gitignore`): têm arte e o repositório é público.
- `navegador-kids` ℹ pass 8 e `navegador-kids-fila` ℹ pass 6 (sem tiras: monstro provisório e mãozinhas continuam funcionando).
- Decisões da Fase 4: (17) as 4 artes de zoom têm o mesmo enquadramento: a chegada da Floresta 1 (`CENA_RUINAS`) serve para Gelo 2, Deserto 6 e Pântano 3, conferido olhando as 4 imagens; (18) a largura de cada quadro sai da largura da tira ÷ número de quadros (sem tamanhos fixos no código); (19) sem a tira `derrotado`, o monstro mostra o quadro 5 da `base` (versão fofa); (20) o véu do mapa é desenhado por cima do cenário e das figuras e por baixo da névoa; (21) com as tiras, a revelação da jogada dura 2,0 s (antes 1,6 s) para caber a reação.

## Provas da Fase 5 (22/12/2026)

- `tests/kids-cor-mascara.test.mjs`: a cor gira 190° só no pixel da máscara branca; o pixel do Terrinha e o de máscara transparente ficam iguais byte a byte; o quadro do Professor (ciclo de 4 exercícios × 2 voltas × 6 quadros a 8/s, acena perto, fala na conversa); nada toca no navegador. ℹ pass 4. Todos os `kids-*`: ℹ tests 114, ℹ pass 114.
- `tests/navegador-kids-comemoracao.test.mjs` (tiras falsas): longe, o Professor troca de exercício; perto, `terrinha_base:4` (acena); a conversa abre a comemoração: `highfive:0`, `:3`, `:5` e depois `pose:0|1`; a Vila falsa escurece para ~40% de cada canal (pixel conferido); placar com "Missão cumprida!", "Parabéns, Lia!", "Treino 100% concluído" e Continuar. ℹ pass 1. Com a arte de verdade também passa; capturas `professor-exercicio.png`, `professor-acena.png`, `comemoracao.png` em `docs/kids/capturas-planeta-terrinha/com-arte/` (fora do git).
- `navegador-kids` ℹ pass 8, `navegador-kids-fila` ℹ pass 6, `navegador-kids-monstro` ℹ pass 1.
- Defeito achado pela captura e corrigido: o placar cortava "2 de 2 baús" em janela estreita (grade de 2 colunas fixas).
- Decisões da Fase 5: (22) "perto" do Professor = 4 × `raioConversa` (`PERTO_PROFESSOR`); (23) "fala" é o quadro do momento da conversa e o "joinha" aparece na pose final da comemoração (o mapa troca para a comemoração logo que a conversa começa); (24) o "!" sai quando há a tira (fica no professor provisório); (25) a pose final "alterna entre jogos" pela paridade da semente do sorteio de cada jogo (não é uma alternância estrita: guardar a última pose exigiria uma chave nova no navegador); (26) o tempo do placar é o tempo ATIVO (`tempoAtivoMs`), o mesmo do histórico; (27) Continuar é o antigo "Fechar esta aba" (mesmo `data-kids=fechar-aba`): vai para a próxima criança ou, se era a última, para o PIN.

## Provas da Fase 6 (22/12/2026)

- G1: o cabeçalho do `005_kids.sql` diz "APLICADO NO SUPABASE REAL EM 20/12/2026 E CONFERIDO" (só comentário). `kids-supabase` e `kids-supabase-006` (PGlite): ℹ tests 13, ℹ pass 13. O `supabase/LEIA-ME.md` ganhou a seção do 006 ("AINDA NÃO APLICADO", 18 comandos, um por vez).
- G2: teste novo `7b` em `navegador-kids`: antes do código ℹ pass 8, ℹ fail 1 ("a escolha fica guardada", `fase6-g2-antes-do-codigo.txt`); depois ℹ pass 9, ℹ fail 0 (`fase6-g2-depois-do-codigo.txt`). A escolha fica em `terra-kids-musica-v1` pelo `appStorage` (já classificada `exclude` na Fase 1). O OK do dado passou a respeitar a escolha (antes ligava sempre).
- G3: `Jogo Kids/` saiu do `.gitignore`. O teste de contrato `kids-arquivos-fora-do-site` deixou de pular essa pasta (agora ela é conferida como qualquer outra) e passou a reconhecer as tiras novas (`terrinha_*`, `unicornio_*`): ℹ pass 4.

## Provas da Fase 7 (22/12/2026)

- 7.1: typecheck 0; lint 0; build 0; build:pages 0 (pacote 1.227.039 bytes, three só no `dado-3d`); test:rapido 1441/1443 (as 2 do `build:pages` antes do `build`, que passam depois do `build`); navegador do Kids um por vez 26/26; **suíte completa `test:all`, uma vez, depois do `build`: 1530 testes, 1529 passaram, 0 falharam, 1 pulado** (o do `index.html` do Pages, que se pula sem `dist/client` e passou no test:rapido). Saídas `7-1-*.txt`.
- 7.2: revisor novo (texto em `7-2-revisor.txt`). Corrigidos: achado 1, achado 2 (ao reabrir), achado 3 e a ressalva (d); 4 e 5 ficam no relatório com o custo. Testes vistos falhar antes e passar depois (`7-2-*antes*.txt` e `7-2-depois-da-correcao.txt`: admin + fila 11/11; unidade 47/47). Commit `827b7e1`.
- 7.3: capturas novas sem arte (`sair`, `sair-encerrar`, `quem-joga-partida-salva`, `aviso-outro-aparelho`); as com arte ficam em `com-arte/` (fora do git).
- 7.4 e 7.5: PR em rascunho e `docs/kids/RELATORIO-PLANETA-TERRINHA.md`.
