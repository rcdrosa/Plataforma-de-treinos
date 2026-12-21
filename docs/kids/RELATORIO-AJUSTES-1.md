# Jogo Kids: ajustes depois do primeiro teste (ajustes 1)

Branch `kids-ajustes-1` (a partir da `main` `ba4a20d`). Pedido M-20261221-01, classe edicao-codigo-testes.
Comandos rodados por `node scripts/local.mjs <comando>` (dependências fora do Drive).

## O que foi feito, item por item

| # | Item | Feito | Onde |
|---|---|---|---|
| 1 | Teclado x caixa de texto | Com o foco numa caixa (input, textarea, select, contenteditable) ou com uma janela aberta por cima do jogo, W A S D e as setas não andam: a letra vai para a caixa. A anda para a esquerda e D para a direita (provado com teclas de verdade). | `movimento.mjs` (`tecladoOcupado`), `motor/motor-mapa.mjs` |
| 2 | Névoa totalmente fechada | A névoa é opaca: um fundo de nuvem sem transparência, com as nuvens claras ainda se mexendo por cima. No minimapa, o que não foi visto fica coberto. | `motor/motor-mapa.mjs`, `componentes/TelaRicardo.tsx` (prévia) |
| 3 | Onde passou fica aberto de vez | Cada pedacinho do caminho fica 100% aberto ou 100% fechado, e o que abriu não fecha mais: nem trocando de cena, nem de aba, nem recarregando. A borda suave fica só na beira do círculo de visão. Jogo antigo guardado é corrigido ao abrir. | `nevoa.mjs` (`ABERTO_ATE`, `revelarEmVolta`, `nevoaDoTexto`), `motor/motor-mapa.mjs` |
| 4 | Minimapa maior | Cerca de 3x maior: cada cena tem 200 px numa tela de 1920 (142 px em 1366, 133 em 1280, 83 em 800). Não cobre o placar nem o personagem; mantém a cruz, a bolinha e o "?". | `motor/minimapa.mjs` (novo) |
| 5 | Duas abas do navegador | A segunda aba mostra "O jogo já está aberto em outra aba" e não grava nada. Quando a primeira sai do jogo, a segunda assume sozinha. | `componentes/KidsJogo.tsx` (trava do navegador, `navigator.locks`) |
| 6 | Mover a pasta "Jogo Kids/" | Movida (não apagada) para `G:\My Drive\Claude Projects\Jogo Kids pacote\arte-17-12\`. Contagem abaixo. | fora do repositório |
| 7 | Documentos | `supabase/LEIA-ME.md` e `docs/kids/RELATORIO.md` agora dizem: 005 aplicada no Supabase real em 20/12/2026 e conferida; arquivos já enviados ao depósito `kids`. | |
| 8 | Transição tipo câmera | Íris: um círculo preto fecha em volta do personagem (0,35 s) e abre na cena nova (0,35 s). Vale na troca de cena pela borda e ao entrar e sair da área de zoom (baús, monstros, figurinha). | `motor/motor-mapa.mjs`, `componentes/Iris.tsx` (novo), `componentes/AreaZoom.tsx`, `kids.css` |
| 9 | Música ao reabrir | A música volta no primeiro clique ou tecla. O botão de som aparece sempre e mostra "🔊 Música ligada" ou "🔇 Música desligada". | `motor/musica.mjs`, `componentes/JogoMapa.tsx`, `componentes/KidsJogo.tsx` |
| 10 | Commit, push e PR | Branch `kids-ajustes-1` enviada; PR aberto para a `main`, sem merge. | |

Reabrir o jogo sem pedir a senha **é esperado**: o navegador guarda a sessão do Supabase da equipe. Não foi mexido.

## Causas encontradas (antes de mexer)

**Item 1, teclado.** O motor do mapa ouvia TODAS as teclas da janela e, para W A S D e as setas, cancelava a
tecla (`preventDefault`), mesmo com o foco na caixa "Registrar erro". Por isso a letra não entrava na caixa e o
personagem andava. "A anda para a direita" **não se reproduziu**:
- a figura do personagem está certa (a linha do leste olha para a direita e a do oeste para a esquerda);
- a conta das teclas está certa (A dá -1 em x);
- no navegador, a tecla A de verdade anda para a esquerda.

O mais provável é o efeito do mesmo defeito: ao digitar na caixa, letras como "d" moviam o personagem.

**Item 3, névoa que fechava.** Havia duas causas, medidas num passeio de 300 px:
- **1.265 das 1.829 casas abertas ficavam "meio abertas" para sempre.** O antigo `revelarEmVolta` guardava um degradê entre 40% e 100% do raio, e esse degradê ficava gravado no jogo.
- **A névoa era translúcida (62%).** Somada ao degradê, parecia que o caminho "fechava de novo" ao se afastar.

Foram descartados, lendo o código, o mapa dividido entre abas e a perda ao gravar. As regras nunca copiam o mapa, e
gravar e ler passam pelo mesmo texto compactado.

**Item 9, música.** Só o botão OK do dado ligava a música. Ao reabrir no meio do jogo a tela vai direto ao mapa,
então nada ligava o som. Além disso, o navegador só deixa tocar som depois de um clique ou tecla.

## Testes que falharam antes da correção (código antigo)

Unidade, `tests/kids-ajustes.test.mjs` (novo, 7 testes): antes da correção, 3 falharam:
- névoa, com 1.265 casas parciais;
- teclado;
- minimapa.

Depois da correção, 7 de 7 passam.

Navegador, `tests/navegador-kids.test.mjs`, testes novos 5 a 8, rodados com o código ANTIGO:

```
✖ 5. teclado …  Timed out waiting for …relato-texto.value==='wasd'
✖ 6. névoa …    névoa opaca (cor 180,205,197…)
✖ 7. música …   Timed out waiting for /🔊/
✖ 8. duas abas … Timed out waiting for [data-kids=outra-aba]
```

O teste 6 também pegou um defeito no meu primeiro conserto. O desfoque da máscara puxava transparência para dentro
da névoa, e a cor medida foi 184,207,206 (o cenário falso é 96,160,90). Agora a máscara é a nítida somada à
desfocada: a névoa fica 100% opaca, e a borda suave cai só do lado aberto.

## Saída real das verificações (código final)

```
typecheck saida=0      > tsc --noEmit
lint saida=0           > eslint . (0 erros, 0 avisos)
build:pages saida=0    Build do Pages pronto em dist\client/ (370 arquivos).

test:rapido
ℹ tests 1353
ℹ pass 1351
ℹ fail 2
✖ renders development preview metadata
✖ o index.html gerado pelo build tem o título e a descrição certos
  TypeError [Error]: worker.fetch is not a function
```

Os 2 que falharam não são do Kids: eles leem o servidor do `build` normal (Cloudflare), e o `build:pages`, rodado
logo antes, troca a pasta `dist`. Depois de rodar o `build` normal, os dois passam:

```
build saida=0
✔ renders development preview metadata
✔ o index.html gerado pelo build tem o título e a descrição certos
ℹ pass 2
ℹ fail 0
```

Navegador, só os arquivos do Kids:

```
tests/navegador-kids.test.mjs
✔ 1. uma criança: treino do Ricardo → cadastro → dado → baús, monstros e figurinha → Professor Terra; guardada uma vez
✔ 2. duas abas com sorteios diferentes: trocar e voltar não perde nada; a de trás fica pausada
✔ 3. adicionar criança com uma parada aberta: a primeira volta na mesma parada, sem perder nada
✔ 4. recarregar no meio: enquanto os arquivos carregam (ou se a carga falha e sai pelo ← Menu), o jogo guardado não é apagado
✔ 5. teclado: digitar 'wasd' na caixa Registrar erro vai para a caixa e não anda; A anda para a esquerda e D para a direita
✔ 6. névoa: opaca onde não passou; onde passou fica 255 ao trocar de cena, de aba e ao recarregar; troca pela borda com íris
✔ 7. música: depois de reabrir a página no meio do jogo, volta no primeiro clique; o botão mostra se está ligada
✔ 8. duas abas do navegador: a segunda mostra o aviso e não grava; quando a primeira sai do jogo, a segunda assume
ℹ tests 8
ℹ pass 8
ℹ fail 0

tests/navegador-area-logada.test.mjs (tem o teste "Kids: abre o jogo…")
✔ sem login: só o formulário de entrada, nenhum cartão nem módulo
✔ com login: 3 cartões; Treinos abre; ← Menu volta ao menu SEM PIN (D1); Educacional tem Menu
✔ endereço de dentro do app entra direto em Treinos, sem passar pelo menu, e tem ← Menu (D1)
✔ Kids: abre o jogo com a sessão da equipe (depósito privado); sem arquivos, explica, tem Tentar de novo e ← Menu volta
ℹ tests 4
ℹ pass 4
ℹ fail 0
```

Na primeira rodada filtrei só o teste do Kids desse arquivo, e ele falhou: o teste depende do login feito no teste 2
do mesmo arquivo. Esse foi um erro meu de filtro. Com o arquivo inteiro, os 4 passam.

Capturas de tela, com a arte falsa dos testes:
- minimapa a 1920 e a 1366, com a névoa opaca;
- íris fechando na troca de cena.

As três conferem com o pedido: o minimapa fica no canto de cima à direita, longe do placar e do personagem.

## Item 6: contagem

| | Arquivos | Pastas | Bytes |
|---|---|---|---|
| Antes, em `Plataforma Terra\Jogo Kids\` | 235 | 12 | 335.253.747 |
| Depois, em `Jogo Kids pacote\arte-17-12\` | 235 | 12 | 335.253.747 |

A origem não existe mais. A pasta já estava fora do git (`.gitignore`), então o repositório não muda.

## Achados pendentes (não corrigidos), com custo

| Achado | Custo |
|---|---|
| O cabeçalho de `supabase/migrations/005_kids.sql` ainda diz "AINDA NÃO FOI APLICADO". Só comentário, mas ficou fora da lista. | 1 min |
| A escolha "música desligada" não é lembrada ao recarregar: o primeiro clique liga de novo. | 15 min (mais uma chave técnica no catálogo do backup) |
| Na área de zoom, a íris abre e fecha no centro da tela. Ali o personagem não anda, então não há outro ponto para centrar. | 0 (só se quiser outro centro) |
| `test:rapido` depende de qual build rodou por último (2 testes de título). É antigo, não é do Kids. | 10 min |
| A linha `Jogo Kids/` do `.gitignore` ficou sem uso (inofensiva). | 1 min |
| "A anda para a direita" não se reproduziu. Se voltar a acontecer, anote o navegador e se havia alguma caixa aberta. | 0 agora |

## Como o Vinicius testa (passo a passo)

1. No PowerShell, na pasta do projeto: `node scripts/local.mjs dev`. Abra **http://localhost:5173/#kids**.
2. **Teclado:** no mapa, clique em "Registrar erro" e digite "wasd". As letras aparecem na caixa e o personagem fica
   parado. Feche com Esc. Agora A anda para a esquerda e D para a direita.
3. **Névoa:** ande um pouco. O que você não viu fica coberto de nuvem (sem enxergar o cenário por baixo). O
   caminho por onde passou fica aberto.
4. **Abre de vez:**
   - ande até a borda e troque de cena, depois volte;
   - troque de aba de criança e volte;
   - aperte F5.

   Nos três casos, o caminho continua aberto.
5. **Minimapa:** fica no canto de cima à direita, bem maior, sem cobrir o placar.
6. **Câmera:** ao passar pela borda, a tela fecha num círculo preto em volta do personagem e abre na cena nova. O
   mesmo acontece ao entrar e sair de um baú ou monstro.
7. **Duas abas:**
   - copie o endereço e abra numa segunda aba do navegador; ela mostra "O jogo já está aberto em outra aba";
   - na primeira, clique em "← Menu"; a segunda abre o jogo sozinha.
8. **Música:**
   - aperte F5 no meio do jogo e clique em qualquer lugar; a música volta;
   - o botão no canto de baixo à direita mostra "🔊 Música ligada" ou "🔇 Música desligada".

## Calibração

- Código: **M-20261221-01** · classe **edicao-codigo-testes** · projeto **Academia Terra**.
- Motor pedido: **Sonnet 5.5 · Médio**.
- Motor que rodou: **Opus 5.5** (`claude-opus-5-5`, lido do meu próprio contexto). Potência: **[NÃO VERIFICADO]**.
- Pedido x rodou: **diferente** (modelo maior que o pedido; potência não visível).
- Tempo: ~75 min no total (08:46 às ~10:00), ~35 min de código e ~40 min de verificação (a maior parte esperando os testes de navegador).
- Voltas de retrabalho: **3**, todas no item 2/3 (névoa):
  1. a amostra do teste em 800x600 não achou pixels;
  2. o desfoque deixava a névoa translúcida;
  3. sem desfoque, a borda ficou em degraus.
- Testes que falharam por erro meu: **5**, todos pegos por mim:
  - o teste do Kids em `navegador-area-logada` rodado sozinho, sem o login do teste anterior;
  - teste 8, `window.open` sem `void`;
  - teste 8, janela bloqueada sem gesto do usuário;
  - teste 6, tela pequena demais;
  - lint, `set-state-in-effect`.
- Erros de julgamento: **2**, os dois pegos por mim:
  - o desfoque da máscara deixava a névoa translúcida (pego pelo teste 6);
  - tirar o desfoque deixou a borda em degraus (pego na captura).
- Erros de ferramenta: **2**, os dois pegos por mim:
  - os testes de navegador não sobem o Vite na cópia de trabalho enquanto o `dev` do Vinicius roda; passaram a rodar em outra cópia;
  - `du` no Drive travou e foi parado.
- Decisões tomadas sozinho:
  - a pasta foi movida COMO `arte-17-12` (o conteúdo fica direto nela), não como `arte-17-12\Jogo Kids`;
  - a entrada na área de zoom espera a íris fechar (0,35 s) antes de abrir a parada;
  - o cabeçalho do SQL 005 não foi mexido (fora da lista);
  - as mudanças de dependências fora do Drive (do pedido anterior, que estavam sem commit) foram num commit separado nesta branch, porque o pedido manda usar o `local.mjs`.

Motor que rodou: Opus 5.5 · [NÃO VERIFICADO] (pedido: Sonnet 5.5 · Médio; diferente) — sobrou (bastaria Sonnet 5.5 · Alto)
