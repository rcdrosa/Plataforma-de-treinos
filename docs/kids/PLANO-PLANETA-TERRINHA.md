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
| 3 | 3a | fila no jogo | `KidsJogo.tsx`, `sessao.mjs` | `tests/navegador-kids-fila.test.mjs` | em parte (Fase 2: a sessão já nasce do `proximoItem` com o `fila_item_id`; falta o teste) |
| 3 | 3b | botão Sair: Continuar mais tarde e Encerrar | `componentes/JanelaSair.tsx` | idem | pendente |
| 3 | 3c | Continuar partida e Começar nova | `JanelaQuemJoga.tsx`, `KidsJogo.tsx` | idem | em parte (Fase 2: a janela já oferece; falta salvar a partida e o teste) |
| 3 | 3d | testes de navegador da fila e da partida salva | `tests/navegador-kids-fila.test.mjs` | — | pendente |
| 3 | 3e | dado 3D (C1) | `componentes/TelaDado.tsx`, `motor/dado-3d.mjs` | captura com N = 3 e N = 7 e tamanho do pacote | pendente |
| 4 | 4a–4e | monstros, pedra-papel-tesoura animado, amaldiçoado, véu, lugares novos | `AreaZoom.tsx`, `PedraPapelTesoura.tsx`, `motor/cena-zoom.mjs`, `motor/sprites.mjs`, config | capturas e teste de encontro inteiro | pendente |
| 5 | 5a–5c | Professor Terrinha e comemoração | `motor/motor-mapa.mjs`, `TelaConclusao.tsx`, `motor/cor-mascara.mjs` | `tests/kids-cor-mascara.test.mjs` e capturas | pendente |
| 6 | G1 | cabeçalho do 005 | `supabase/migrations/005_kids.sql` (só comentário) | teste PGlite do 005 continua passando | pendente |
| 6 | G2 | música desligada lembrada ao recarregar | `motor/musica.mjs`, catálogo do backup | teste | pendente |
| 6 | G3 | tirar "Jogo Kids/" do `.gitignore` | `.gitignore` | `kids-arquivos-fora-do-site` | pendente |
| 7 | 7.1–7.5 | conferência, revisor, capturas, PR em rascunho, relatório | `docs/kids/RELATORIO-PLANETA-TERRINHA.md` | saídas gravadas | pendente |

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
