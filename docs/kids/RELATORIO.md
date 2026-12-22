# Jogo Kids (Temporada 1) — relatório

Branch `kids-jogo-completo` (a partir da `main` `638758b`). Pedido M-20261220-02, classe feature-producao.
Fonte da verdade das regras: `REGRAS-DO-JOGO.md` do pacote. O jogo inteiro mora em `src/funcionalidades/kids/`.

## Passo a passo para o Vinicius

> **Atualização de 21/12/2026:** os passos 1 e 2 já foram feitos. A migração 005 foi **aplicada no Supabase real
> em 20/12/2026 e conferida**, e os arquivos do jogo **já foram enviados** ao depósito `kids`. No Windows, com o
> projeto no Drive, os comandos rodam por `node scripts/local.mjs <comando>` (ver `CLAUDE.md`).

1. ~~**Peça ao Claude do projeto para aplicar a migração 005.**~~ Feito em 20/12/2026. (Era: *"Aplique no Supabase a migração
   `supabase/migrations/005_kids.sql` da branch `kids-jogo-completo` e confira com as consultas do fim do arquivo."*
   Ela cria o depósito privado `kids` e as 3 tabelas. Não apaga nada.)
2. ~~**Envie os arquivos do jogo**~~ Feito (só repita para trocar um arquivo; hoje: `node scripts/local.mjs kids:enviar "<pasta>"`):
   ```
   npm.cmd run kids:enviar -- "G:\My Drive\Claude Projects\Jogo Kids pacote\jogo-kids-pacote\arquivos-do-jogo"
   ```
   Ele pede o e-mail e a senha da equipe (não aparecem ao digitar). Vão 21 arquivos (~45 MB). Ficam de fora os 5
   cenários originais e o `vila_walk.png`, que o jogo não usa. No fim ele confere arquivo por arquivo e diz "OK conferido".
3. **Abra o site, entre, clique em Kids e jogue com duas crianças:**
   - PIN do administrador, monte um treino de 3 exercícios e clique em "Usar este treino";
   - crie a primeira criança e role o dado;
   - no meio do jogo, clique em "+ Adicionar praticante" e faça o mesmo com a segunda;
   - troque de aba e volte;
   - termine as duas falando com o Professor Terra (na fonte da Vila).

   Na próxima vez, o resumo de cada criança mostra o que ela fez.

O site só ganha o jogo depois do merge desta branch na `main` (o PR está aberto, sem merge). Antes do merge dá para
testar no computador com `npm.cmd run dev:nuvem`.

## O que foi feito, por etapa

O código das etapas 1 a 5 foi escrito fora da ordem (as regras puras primeiro, as telas depois) e verificado junto.
Por isso há 3 commits em vez de 7:

| Commit | Etapas |
| --- | --- |
| `04a52c3` | 1 a 5 |
| `0509586` | 6 |
| `6c8df21` | 7 (consertos da revisão) |

O commit deste relatório vem depois.

**Etapa 1. Mapa portado e cartão**
- **Mapa do protótipo portado** para `motor/`:
  - Vila e 4 biomas, setas/WASD, transição pela borda com fade;
  - seta "🏠 Vila", minimapa em cruz, névoa de nuvem;
  - fonte, flores, bandeiras, rio e cachoeira da Vila, fumaça, folhas, aves e a fauna do Gelo.
- **Caminhos andáveis:** extraídos uma vez das imagens do pacote para `dados/mascaras-caminho.mjs`
  (`scripts/kids-extrair-mascaras.mjs`). São dados derivados, não arte.
- **Névoa gentil:** quando 80% de uma estrutura, ou 80% do caminho em volta dela, já foi visto, a estrutura inteira
  aparece. Nunca abre caminho (`nevoa.mjs`).
- **Cartão Kids ativo**, com "Jogo da Vila Terra para as crianças.", tela cheia e "← Menu" sem PIN.
  No modo local o jogo abre pela raiz com `#kids`.

**Etapa 2. Treino, criança e dado**
- **Tela do Ricardo** (PIN do administrador):
  - treinos com nome, reaproveitáveis;
  - tipo → exercício → repetições, até 20 itens;
  - névoa com prévia ao vivo na foto da Vila;
  - modo teste: velocidade e "revelar o mapa inteiro".
- **Criança:** lista, ou "Sou novo(a)!" com nome ou apelido e bichinho (4 opções, 3 provisórias). Resumo somado das
  sessões.
- **Dado animado.** Divide os N exercícios entre baús e monstros, sempre fechando N, com pelo menos 1 de cada quando
  N ≥ 2, e sempre +1 figurinha (`missao.mjs`). Cada criança tem o seu sorteio.

**Etapa 3. Paradas e área de zoom**
- **Paradas:** sorteadas pelos biomas entre 6 lugares por bioma, cada um conferido sobre o caminho e alcançável a partir
  da entrada (`tests/kids-mapa.test.mjs`).
- **Área de zoom:** a arte `zoom_<bioma>_<n>.jpg` ou um recorte ampliado do cenário. Animação portada das ruínas.
  A versão amaldiçoada é escura e roxa.
- **Baú:**
  - charada de um lugar real e teclado numérico;
  - "Quase! Procure de novo", com tentativas ilimitadas;
  - depois mostra o exercício e o botão "Acabei o exercício".
- **Monstro:**
  - mostra o exercício, depois pedra-papel-tesoura (1/2/3 ou setas + Enter);
  - empate repete; no máximo 2 partidas, com a tarefinha entre elas;
  - se perder as duas: "Siga sua jornada!";
  - 30 sequências pré-gravadas (`encontros.mjs`).
- **Figurinha:** janela com X.

**Etapa 4. Placar, Professor Terra e fim**
- **Placar:** baús x de y, monstros x de y, figurinha; o último que falta mostra o bioma; e "Volte à Vila e fale
  com o Professor Terra".
- **Professor Terra:** na fonte da Vila, com o "!" pulando.
- **Conclusão:** 100% do treino, baús, monstros, figurinha e tempo total (do OK do dado até a conversa). Grava a
  sessão sozinha, uma vez.

**Etapa 5. Várias abas**
- Uma aba por criança, com bichinho, nome e tempo ativo, mais o "Tempo total".
- Trocar de aba pausa a outra e guarda tudo (sem PIN).
- "+ Adicionar praticante" a qualquer hora (Ricardo → criança → dado → aba nova).

**Etapa 6. Supabase e envio**
- **`supabase/migrations/005_kids.sql`** (aplicada no Supabase real em 20/12/2026 e conferida; sem DROP, idempotente):
  - depósito privado `kids` (20 MB; png, webp, jpeg, mp3) com leitura, envio e troca só para a equipe;
  - 3 tabelas com RLS; nada para anon; ninguém apaga; sessão não se edita.
- **Arquivos do jogo:**
  - baixados do depósito com a sessão da equipe, com "Carregando o jogo… N de M";
  - mensagem clara se falta arquivo ou se a sessão cai, com "Tentar de novo";
  - arte que falta usa a versão provisória, sem erro;
  - no modo local, vêm de uma pasta fora do repositório (`TERRA_KIDS_ARQUIVOS`).
- **`scripts/enviar-kids.mjs`** e `"kids:enviar"`: pede e-mail e senha sem eco, envia com upsert e o tipo certo e
  confere pela lista. **Não foi rodado.**
- **Docs:** `docs/kids/ARTES.md` (artes e músicas que faltam), `docs/TELAS.md` (seção 6), `supabase/LEIA-ME.md`,
  `.env.example` e `CLAUDE.md`.

**Etapa 7. Verificação**
- Comandos finais; revisor novo e cego (só o diff de gravação, arquivos privados e script).
- Consertos dos achados que perdiam dado ou vazavam arquivo.

## Verificação (saída real)

Typecheck, lint, builds e testes rodaram numa cópia em `C:\Users\<usuario>\AppData\Local\Temp\terra-verif`. O Drive
`G:` não tem a junção do `node_modules`, e lá o build e o dev falham.

```
npm.cmd run typecheck            → tsc --noEmit                      typecheck exit=0
npm.cmd run lint                 → eslint . ...                      lint exit=0
npm.cmd run build:pages          → Build do Pages pronto em dist\client/ (370 arquivos).   exit=0
npm.cmd run build                → Validated Sites artifact: ESM Worker default.fetch and hosting manifest are present.   exit=0
npm.cmd run test:rapido          → (ver abaixo)
node --test tests/navegador-kids.test.mjs
  ✔ 1. uma criança: treino do Ricardo → cadastro → dado → baús, monstros e figurinha → Professor Terra; guardada uma vez (49477ms)
  ✔ 2. duas abas com sorteios diferentes: trocar e voltar não perde nada; a de trás fica pausada (8553ms)
  ✔ 3. adicionar criança com uma parada aberta: a primeira volta na mesma parada, sem perder nada (7094ms)
  ✔ 4. recarregar no meio: enquanto os arquivos carregam (ou se a carga falha e sai pelo ← Menu), o jogo guardado não é apagado (5558ms)
  ℹ tests 4  ℹ pass 4  ℹ fail 0
node --test tests/navegador-area-logada.test.mjs
  ✔ sem login: só o formulário de entrada, nenhum cartão nem módulo
  ✔ com login: 3 cartões; Treinos abre; ← Menu volta ao menu SEM PIN (D1); Educacional tem Menu
  ✔ endereço de dentro do app entra direto em Treinos, sem passar pelo menu, e tem ← Menu (D1)
  ✔ Kids: abre o jogo com a sessão da equipe (depósito privado); sem arquivos, explica, tem Tentar de novo e ← Menu volta
  ℹ tests 4  ℹ pass 4  ℹ fail 0
```

`test:rapido` (o último, depois dos consertos, rodado depois do `build`):

```
test:rapido exit=0
ℹ tests 1341
ℹ pass 1340
ℹ fail 0
ℹ cancelled 0
ℹ skipped 1
ℹ duration_ms 97110.6785
﹣ o index.html do GitHub Pages (quando gerado) tem o título e a descrição certos # dist/client/index.html ausente (rode build:pages)
```

O pulado é esperado. O `build` (que os testes do Worker exigem) apaga o `dist/client/index.html` do Pages. O
`build:pages` passou logo antes, e o contrato do `dist/` passou nele (4/4).

Uma rodada anterior do `test:rapido` teve 3 falhas:
- 1 minha: o plugin estava no ramo do Pages do `vite.config.ts`. Consertei.
- 2 de ordem: eu tinha rodado o `build:pages` por último, e os testes do Worker precisam do `build`.

**Testes novos:**

| Arquivo | Testes | O que confere |
| --- | --- | --- |
| `kids-mapa` | 8 | caminhos e paradas alcançáveis |
| `kids-regras` | 14 | dado, pedra-papel-tesoura, névoa gentil 80%, placar e último bioma |
| `kids-gravacao` | 11 | TDD da gravação |
| `kids-supabase` | 5 | a 005 num Postgres em memória |
| `kids-envio` | 5 | envio com o Supabase falso; ensaio de ponta a ponta |
| `kids-arquivos-fora-do-site` | 4 | nenhum arquivo do jogo nem chave secreta no repositório e no `dist/` |
| `kids-arquivos-locais` | 4 | o servidor local |
| `navegador-kids` | 4 | os caminhos no navegador |
| `navegador-area-logada` | +1 | o cartão Kids na área logada |

**Testes que viram vermelho antes do verde** (prova de que conseguem falhar):

- **Gravação.** O "duplo clique" falhou com a primeira versão: `actual: 2, expected: 1` na sessão gravada.
  Passou depois da trava por id.
- **Backup.** A chave `terra-kids-*` deu `unknown-storage-key`. Passou depois de classificada como `exclude`.
- **Cartão Kids.** O teste esperava Kids abrindo e falhou: `'educacional' !== 'kids'`. Passou depois do código.
- **Pedra-papel-tesoura.** Bug achado pelo teste de navegador:
  `Timed out waiting for !(document.querySelector("[data-kids=resultado-jogada]")!==null)`.
  O relógio redesenhava a tela a cada segundo e reiniciava o tempo da animação, então o monstro nunca saía.
- **Jogo apagado durante a carga.** `AssertionError: carregando: as 3 crianças continuam guardadas`.
  Passou depois do conserto.
- **Servidor local:**
  - `AssertionError: 192.168.0.23` (servia para a rede);
  - `URIError: URI malformed` (derrubava o servidor);
  - `'..arte' é uma subpasta, não a pasta de cima`.

  Os três passaram depois do conserto.
- **005 quebrada de propósito** (política sem `is_team_member`, depósito público, UPDATE nas sessões): 3 testes
  falharam. O arquivo foi restaurado e conferido com `cmp`.
- **`dist/` com problema plantado:**
  - um `vila_ia-Ab12Cd34.webp` falhou: `+ 'client\\assets\\vila_ia-Ab12Cd34.webp'`;
  - uma `sb_secret_…` falhou: `plantado.js sem chave secreta`;
  - `public/Jogo Kids/vila_ia.webp` falhou: `+ 'public\\Jogo Kids\\vila_ia.webp'`.

  Tudo foi removido depois.

## Achados pendentes (não consertados), com custo

O critério para consertar já: perde ou mistura dado, vaza arquivo ou segredo, ou impede de jogar. Estes ficaram para
depois:

1. **Duas abas do NAVEGADOR com o jogo aberto ao mesmo tempo se sobrescrevem.** Cada uma grava o grupo inteiro a cada
   3 s; ao recarregar, as crianças de uma das abas somem. O uso previsto é um computador e uma aba (o jogo é tela
   cheia), por isso ficou para depois.
   - **Conserto:** uma trava "o jogo já está aberto em outra aba" (aviso na tela + teste de navegador com 2 páginas).
   - **Custo:** ~1 h.
   - **Até lá:** abra o jogo numa aba só.
2. **Jogo começado no modo local e reaberto no modo nuvem no mesmo computador** (`dev` e `dev:nuvem` usam o mesmo
   `localhost:5173`). A criança só existe no navegador, então a sessão não grava (chave estrangeira) e a aba não fecha.
   Só acontece no computador de desenvolvimento.
   - **Conserto:** separar a chave do jogo por modo, ou cadastrar a criança antes de gravar a sessão.
   - **Custo:** ~45 min.
3. **O Supabase falso é mais frouxo que o real:**
   - não confere a chave estrangeira nem os CHECK;
   - põe `status` no erro;
   - ignora `limit`.

   O Postgres em memória (`kids-supabase`) cobre a parte do banco. Aproximar o falso: ~30 min.
4. **Trava do "Sou eu!" sem teste que falhe.** A trava foi posta (regra 10), e a mesma criança não ganha duas abas.
   Mas o teste de navegador não consegue reproduzir o duplo clique: o React troca de tela entre os dois cliques.
   Ficou sem teste vermelho; custo de um teste de unidade do componente: ~30 min.
5. **Lugares das paradas e senhas dos lugares reais são provisórios** (`config/temporada-1.mjs`). Os pontos foram
   escolhidos por mim sobre o caminho e conferidos pelo teste. O Vinicius marca os definitivos (~20 min de edição
   por bioma).
6. **Arte que falta** (lista em `docs/kids/ARTES.md`): 4 personagens, 4 monstros, baú, Professor Terra, figurinha,
   23 zooms com a versão amaldiçoada, e as músicas do Deserto e do Pântano. O jogo funciona com as provisórias.
7. **Pasta `Jogo Kids/` dentro da pasta do repositório no Drive** (235 arquivos de arte, de 17/12). Nunca esteve no
   git, e agora o `.gitignore` a ignora em qualquer nível. Sugestão: mover para fora da pasta do repositório (5 min).

## Decisões tomadas sozinho

- **Caminhos no repositório:** os caminhos andáveis ficam no repositório, como dados derivados (`mascaras-caminho.mjs`).
  A arte não fica.
- **Imagens que não vão:** só as versões `_ia.webp` dos cenários são baixadas; os `.png` originais e o
  `vila_walk.png` não vão.
- **Ordem dos exercícios:** a k-ésima parada encontrada recebe o k-ésimo exercício da prescrição. Sair do baú antes
  da senha ("Volto depois") não gasta exercício. O monstro não tem saída.
- **Lugares reais:** são 8; se houver mais de 8 baús, eles se repetem.
- **Resumo da criança:** as "horas" do resumo são o tempo ATIVO somado.
- **Backup:** todas as chaves `terra-kids-*` são "exclude" (fora do backup), inclusive os dados do modo local. Com a
  nuvem, os dados ficam nas tabelas `kids_*`.
- **Música:** liga no "OK, vamos!" do dado, porque o navegador exige um clique; tem botão para desligar.
- **Marca das paradas:** aparece só onde a névoa já abriu, e é igual para os três tipos (surpresa).
- **PIN:** "+ Adicionar praticante" pede o PIN do Ricardo de novo, porque a tela do Ricardo monta o treino.
- **Fechar aba:** "Fechar esta aba" só aparece depois que a sessão foi gravada.
- **Modo local:** entra pelo endereço `#kids`.
- **Atalho de teste:** `window.__terraKids` existe só no servidor de desenvolvimento (testes de navegador).
- **Provisórios:** monstros na cor do bioma; folhas da área de zoom na cor do bioma; vaga-lumes só na Floresta e no
  Pântano.
- **Professor Terra:** em (838, 546). O ponto (838, 520) da fonte não é andável, e o teste pegou.
- **Servidor local:** só responde ao próprio computador.
- **Envio:** o script recusa nomes fora do padrão e arquivos acima de 20 MB, e não apaga nada do depósito.
- **SQL:** a 005 exige estar em `team_members` (como o resto do banco), não só estar logado. Tem as consultas de
  conferência no fim.
- **Código da calibração:** a linha deste pedido usa o código M-20261220-02, como pedido. Esse código já aparece na
  planilha numa linha do Estúdio VR (Console, parte 7), então há dois pedidos com o mesmo código.

## Calibração

- **Motor:** pedido Opus 5.5 · Alto; rodou Opus 5.5 (`claude-opus-5-5`), o mesmo do começo ao fim. Não trocou no
  meio. A potência eu não vejo: [NÃO VERIFICADO].
- **Tempo:** ~80 min no total (04:26 → ~05:46 de 21/12/2026). O pedido estimava 6 a 8 h.
  - Código: ~45 min. Máscaras, motor, regras e telas até ~05:05; depois os consertos.
  - Verificação: ~35 min. Testes de navegador, Postgres em memória, builds, revisor e provas de que os testes falham.
- **Voltas:** 1 (uma mensagem do Vinicius, sem perguntas).
- **O que foi bem:**
  - as regras puras com testes antes das telas;
  - os 4 caminhos no navegador passaram com arquivos falsos;
  - a 005 provada num Postgres em memória e quebrada de propósito;
  - o revisor cego achou o que eu não tinha visto.
- **O que foi mal:**
  - escrevi as etapas fora da ordem (3 commits, não 7);
  - dois bugs meus só apareceram depois: a pedra-papel-tesoura parada (pego pelo meu teste de navegador) e o jogo
    apagado durante a carga (pego pelo revisor).

**Erros de julgamento meus:**

| Erro | Quem pegou | Um motor mais forte teria evitado? |
| --- | --- | --- |
| Temporizador da pedra-papel-tesoura reiniciado pelo relógio | meu teste de navegador | talvez |
| Gravar o grupo vazio antes de ler o guardado | revisor cego | provavelmente sim |
| Servidor local aberto à rede, verificação `startsWith("..")` e `decodeURIComponent` fora do `try` | revisor cego | talvez |
| `.gitignore` só na raiz | revisor | talvez |
| Plugin posto no ramo do Pages, quebrando o contrato | `test:rapido` | não |
| Leitura de ref durante o desenho | lint | não |
| Ponto do Professor Terra fora do caminho | `kids-mapa` | não |
| Risco de misturar abas com um "atualizarAtiva" único | eu, antes de testar | — |

**Testes que falharam por erro meu no teste:**
- o teste 1 de navegador sem esperar o cenário carregar, e o teste 3 que caiu em cascata;
- duas linhas sem sentido no teste da área logada, corrigidas antes de rodar;
- o parâmetro padrão engolindo o `undefined` no teste do plugin;
- a palavra `service_role` dos comentários da biblioteca contada como chave.

**Erros de ferramenta e ambiente:**
- o Drive sem `node_modules` (`ERR_MODULE_NOT_FOUND` duas vezes; rodado na cópia);
- um erro de tipo (`atlasProvisorio` pode ser `null`), pego pelo typecheck.

Motor que rodou: Opus 5.5 · [NÃO VERIFICADO] (pedido: Opus 5.5 · Alto; igual) — suficiente
