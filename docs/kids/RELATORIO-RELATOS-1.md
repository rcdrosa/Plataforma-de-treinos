# Relatos 1: erros registrados pelo «Registrar erro» e pendências pequenas do Planeta Terrinha

Ramo `correcoes-relatos`, a partir da `main` em `00ac2f5`. Um commit por item. Saídas completas em
`docs/kids/verificacao-relatos-1/` (o nome do usuário do Windows trocado por `<usuario>`).
**Tudo com dado de demonstração, arquivos falsos do jogo e nuvem falsa** (`tests/helpers/fake-cloud.mjs`,
PGlite). Nada foi rodado contra o Supabase real; a tabela `terra_relatos_erro` não foi lida nem alterada. As
capturas com arte de verdade ficaram fora do git (`docs/kids/capturas-relatos/com-arte/`, no `.gitignore`).

## Item 1. Erro de gradiente e névoa do canto inferior esquerdo da Vila (R1 e R2) — commit `feb28cd`

**A chamada que recebia NaN** (achada pela pilha no Chrome, não por palpite): `drawFumaca`, em
`src/funcionalidades/kids/motor/efeitos-vila.mjs` (a fumaça das chaminés, `createRadialGradient(X(q.x), Y(q.y), 0, …, r)`),
chamada por `quadro` em `motor-mapa.mjs`:

```
TypeError: The provided double value is non-finite.
    at drawFumaca (…/src/funcionalidades/kids/motor/efeitos-vila.mjs:912:18)
    at Object.desenhar (…/efeitos-vila.mjs:933:4)
    at quadro (…/src/funcionalidades/kids/motor/motor-mapa.mjs:563:34)
```

**De onde vinha o valor:** o raio é `(3.2 + 15 * Math.pow(k, 0.8)) * …`, com `k` = idade da partícula / vida.
O motor calculava o intervalo do quadro como `Math.min(0.05, (agora - ultimo) / 1000)`, sem piso. O horário que o
navegador passa ao `requestAnimationFrame` é o do COMEÇO do quadro, e pode ser anterior ao `performance.now()` lido em
`continuar()` (começo do jogo, volta de uma parada, troca de aba) quando a página está ocupada. Esse primeiro quadro
tinha intervalo negativo; a partícula recém-nascida ficava com idade negativa, e `Math.pow(negativo, 0.8)` = NaN.
(Os pássaros já se protegiam disso; a fumaça não.)

**A hipótese do pedido** («o erro derruba o laço de desenho e por isso a névoa não abre») **não se confirmou como
dita**: o laço não morre (o próximo quadro já estava agendado e o passo que anda e abre a névoa roda antes dos
efeitos). Mas, enquanto a idade fica negativa (até ~1 s), cada quadro para no meio: névoa, paradas, personagem e
minimapa não são desenhados. E **no servidor de desenvolvimento** (localhost) o erro abre a janela
«Unhandled Script Error» por cima do jogo; ela é `aria-modal`, e com ela aberta o jogo não aceita W A S D: o
personagem não anda, logo a névoa não abre. Na reprodução: 56 erros e o personagem parado (`1-antes-navegador-teste2.txt`;
captura `docs/kids/capturas-relatos/vila-canto-antes.png`). Se o Vinicius jogava em localhost, foi isso que travou.

**Canto inferior esquerdo (1.3):** sem defeito de alcance. Teste puro (`tests/kids-nevoa-caminhos.test.mjs`): andando por
todo o caminho alcançável de cada uma das 5 cenas, como o jogo anda (limites do `passoMovimento`) e revela
(`revelarEmVolta` com o raio MÍNIMO, 6, mais a névoa gentil), 100% das células de caminho alcançáveis abrem nas 5. O
que fica fechado no canto inferior esquerdo da Vila, depois de passar pelos caminhos de lá, é cenário (o rio e a mata:
uma «estrutura» de 3.165 células), que só abre pela névoa gentil quando 80% do caminho em volta dela (199 células, que
vão até a saída do Pântano) foi visto. Andando por tudo, abre (simulação). Mudar isso é mudar a névoa gentil: fora deste
bloco (ver pendentes).

Falhas antes (código antigo):
- `1-antes-unidade.txt`: `intervaloDoQuadro` não existia.
- `1-antes-navegador.txt`: (1) efeitos no canvas de verdade, primeiro quadro com intervalo negativo: lança
  `non-finite` em `drawFumaca`; (2) no jogo, com o primeiro quadro «começado antes»: `posicao.x>846` nunca chegou
  (estado: 56 erros, janela «Unhandled Script Error» aberta); (3) com um efeito que falha: névoa não desenhada
  (pixel 96,160,90 = cenário falso, onde devia haver nuvem).

Conserto:
- `intervaloDoQuadro(agora, ultimo)` em `movimento.mjs`: entre 0 e 0,05 s; NaN vira 0. O motor usa ele; os efeitos da
  Vila também limitam o intervalo que recebem.
- `motor/protecao.mjs`: cada efeito da Vila (fonte, flores, bandeiras, rio, fumaça, folhas, pássaros) e os bichos do Gelo
  rodam protegidos, entre `ctx.save()` e `ctx.restore()`: um que lança é pulado naquele quadro, o erro vai ao console
  UMA vez por efeito (com a pilha) e o resto do quadro segue.

Depois (`1-depois-unidade.txt`, `1-depois-navegador.txt`): unidade 7/7; navegador 3/3.
Provas de que os testes pegam o defeito:
- `1-mutacao-sem-piso.txt`: sem o piso do intervalo (proteção ligada), os testes 1 e 2 falham com o aviso «fumaça das
  chaminés … non-finite»: o conserto é a causa, não só a proteção. No teste 2 o personagem andou mesmo assim (a proteção
  segura o jogo).
- `1-mutacao-nevoa.txt`: com o raio aberto encolhido (`ABERTO_ATE` 0,05), os 5 testes de névoa falham (desfeito).

Capturas (1920 x 1080, depois de passar pelos caminhos do canto): `docs/kids/capturas-relatos/vila-canto-antes.png`
(janela de erro por cima do jogo) e `vila-canto-depois.png` (sem erro); as mesmas com a arte em `com-arte/` (fora do
git), conferidas olhando.

## Item 2. Teclado na tela do PIN do administrador (R3) — commit `deec034`

Reproduzido com teclado de verdade (DevTools `Input.dispatchKeyEvent`, o mesmo do `keyboard.press`/`type` do
puppeteer), 1920 x 1080, `/entrar/administrador` (`tests/navegador-pin-teclado.test.mjs`).

**Causa:** o foco andava para o campo seguinte só no quadro seguinte (`requestAnimationFrame`). Quem digita rápido manda
a tecla seguinte para o campo que já está cheio (`maxLength` 1), e o número se perde. Com o teclado: 4 teclas, 2 números
(«**__»). Depois de um PIN errado era pior: limpar o erro no primeiro número recria os campos (a sacudida do `PinTela`
usa `key`), e os novos só ganhavam foco no quadro seguinte, no campo 0. Não era o «Registrar erro» nem outro ouvinte
roubando o foco (o foco estava no campo certo, «terceiro número»).

Antes (`2-antes-navegador.txt`): 4 de 8 falharam: depois de um PIN errado (Numpad), voltar aos perfis e entrar de
novo, foco fora dos campos, e o PIN do Planeta Terrinha. Passaram já antes: abrir a tela e digitar (o primeiro carregamento
é lento o bastante), aba nova, caixa do Registrar erro, Ctrl+número.

Conserto (`src/compartilhado/ui/PinFields.tsx` e `teclado-pin.mjs`):
- cada número é tratado no `keydown` e o foco passa ao próximo campo na hora; o valor atual fica num ref (duas teclas
  antes de a tela redesenhar não partem do valor velho);
- ao montar (ou recriar), o foco vai na hora ao primeiro campo vazio, sem tirar o foco de quem está nos campos ou numa
  caixa de texto;
- rede de segurança: o PIN principal da tela (o que tem `autoFocus`) ouve 0 a 9 (linha de cima e numérico, também com
  NumLock desligado), Backspace e Enter com o foco fora dos campos; ignora com o foco numa caixa de texto, área de texto
  ou lista (ex.: Registrar erro), com janela por cima, ou com Ctrl/Alt/Meta. O PIN compacto «Acesso do administrador» não
  ouve fora dos próprios campos (para não haver dois donos das mesmas teclas).
- Sem mudança: conferência do PIN, bloqueio por tentativas, PIN de reserva, troca obrigatória e o teclado de botões.

Depois (`2-depois-navegador.txt`): 8/8, inclusive o PIN do Planeta Terrinha (`TelaPinKids`). Unidade
(`tests/teclado-pin.test.mjs`): 2/2 (escrita junto com o módulo novo, não vista falhar; a falha de comportamento é a do
navegador).

**«Ao clicar com o mouse não é seguro» (2.4):** os campos já são `type="password"` (aparecem pontos, nunca o número). O
que vi é que, sem o teclado funcionando, o único jeito era clicar nos botões grandes da tela, que quem está do lado vê.
Não mudei nada além do teclado.

## Item 3. Arquivo 006: passo 19 e cabeçalho — commit `ad5add2`

- Passo 19 no fim do `006_kids_admin.sql`: `revoke all` das 3 tabelas novas de `public, anon`; `revoke delete,
  truncate, references, trigger` das mesmas de `authenticated`. Comentado: o banco real já está assim; o passo só
  registra e protege quem criar o banco do zero. Idempotente.
- Cabeçalho: «APLICADO NO SUPABASE REAL e conferido em 22/12/2026 (tabelas, RLS e permissões). Não rodar de novo e não
  alterar»; o aviso diz que o revoke só tira permissão e nada apaga dado. O mesmo no `supabase/LEIA-ME.md`.
- `tests/kids-supabase-006.test.mjs`: teste novo de permissões (arquivo rodado duas vezes): anon sem nenhum privilégio
  nas 6 tabelas `kids_*`, a equipe sem delete/truncate/references/trigger e ainda com select/insert/update. **Antes**
  (`3-antes-006.txt`): falhou em «anon sem SELECT em kids_exercicios». **Depois** (`3-depois-006.txt`): 9/9.
- O teste «só comandos não destrutivos» aceita `revoke` e só ele (no formato `revoke … on public.kids_… from …`).
  Mutação (`3-mutacao-drop.txt`, com o `git diff` da linha acrescentada): `drop table if exists public.kids_filas;` no fim
  do arquivo faz o teste falhar em `/\bdrop\b/i`; desfeita.
- 3.4: o cabeçalho do `005_kids.sql` já dizia «APLICADO NO SUPABASE REAL EM 20/12/2026 E CONFERIDO»: já feito, sem mudança.

## Item 4. Dois achados pequenos

- **4.1 — commit `47e82f5`.** A trava `salvas` de `repositorio-kids.mjs` passou de «id» para «id + resultado». Teste
  (`kids-repositorio-admin.test.mjs`): abandono gravado e depois a conclusão da mesma sessão. Antes (`4-1-antes.txt`):
  falhou («a conclusão depois do abandono grava (antes: jaSalva, e não gravava)»). Depois (`4-1-depois.txt`): os 5
  arquivos de unidade do Kids, 68/68; o mesmo abandono e a mesma conclusão repetidos continuam gravando uma vez só.
- **4.2 — commit `341b7b0`** («trocar nome de usuário do Windows por <usuario> em 3 documentos»), à parte. `git grep -i`
  não acha mais nenhuma ocorrência no repositório. Fora do git sobram só `.pnp.cjs` e `tsconfig.tsbuildinfo`, que o
  `.gitignore` ignora. O histórico do git não foi reescrito (o nome continua nos commits antigos).

## Relatos já resolvidos (só conferidos)

| Relato | Onde | Prova |
|---|---|---|
| (a) 16/12: abrir perfil em aba nova (E1) | `src/app/navegacao-perfis.mjs` | `tests/navegacao-perfis.test.mjs` (E1: endereço, sem link montado pelo nome, `noopener`), no `test:rapido` |
| (b) 15/12: ícone Terra e ← Menu voltam ao menu sem PIN | `src/funcionalidades/area-logada` | `tests/area-logada.test.mjs` (D1) e `tests/navegador-area-logada.test.mjs` («← Menu volta ao menu SEM PIN», «o ícone Terra também leva ao menu») |
| (c) 21/12 12:33: encerrar com dupla confirmação ou continuar mais tarde | `JanelaSair.tsx` (PR 24) | `tests/navegador-kids-fila.test.mjs` (Encerrar → «Tem certeza? O progresso desta partida será perdido» → confirmar; Continuar mais tarde → recarregar → Continuar partida) |

Nenhum dos três ficou sem teste.

## Verificação final

Um comando por vez, saída inteira em `docs/kids/verificacao-relatos-1/F-*.txt` (último commit de código: `341b7b0`).

| Comando | Resultado (da saída) |
|---|---|
| `typecheck` (`F-typecheck.txt`) | exit 0 |
| `lint` (`F-lint.txt`) | exit 0, sem erro nem aviso |
| `build` (`F-build.txt`) | exit 0 |
| `test:rapido` (`F-test-rapido.txt`) | 1.458 testes: 1.457 passaram, 0 falha, 1 pulado (index.html do Pages, que só existe depois do `build:pages`) |
| `test:navegador`, 17 arquivos um por vez: os 2 novos, os 6 do Kids, PIN/acesso, área logada e os demais de tela (`F-navegador-resumo.txt` e um arquivo por teste) | 81 testes: 80 passaram, 0 falha, 1 pulado (a captura, que só roda com `TERRA_CAPTURAS`) |
| `test:all`, uma vez, depois do `build` e sem `build:pages` (`F-test-all.txt`) | 1.551 testes: 1.549 passaram, 0 falha, 2 pulados (os mesmos dois acima); 18 min 23 s |

Comparação com as falhas conhecidas: `html-renderizado`, `titulo-pagina` e `kids-arquivos-fora-do-site` só falham se o
`build:pages` rodar antes do `build`. Aqui não rodou, e nenhum deles falhou. Antes desta conferência fechei os
processos que abri e conferi que não sobrou nenhum Chrome sem janela, Vite ou executor de teste.

## Decisões que tomei sozinho

- Item 1: além da causa, limitei o intervalo também dentro dos efeitos da Vila (garantia dupla) e protegi os bichos do
  Gelo, não só a Vila. Cada efeito protegido roda entre `save()`/`restore()` do canvas, para um efeito que falha no meio
  de um recorte não deixar o recorte valendo para a névoa.
- Item 1: o teste de névoa exige 100% das células com algum ponto **alcançável** a partir da entrada da cena (é o que o
  jogo consegue abrir). Isso deixa de fora uma ilha do Pântano (ver pendentes).
- Item 1: o teste do jogo adianta o relógio da página em 1 s para que o primeiro quadro tenha sempre intervalo negativo;
  com 50 ms ele passou no código antigo (o primeiro quadro às vezes demora mais), então não provava nada.
- Item 2: a rede de segurança vale só para o PIN que tem `autoFocus` (o principal), e o número do teclado numérico vale
  pelo `code` (Numpad0-9), também com NumLock desligado.
- Item 2: o foco no primeiro campo vazio ao recriar os campos ficou no `PinFields` (sem mexer na sacudida do `PinTela`,
  que é aparência).

## Pendentes, com custo

| Achado | Risco | Custo |
|---|---|---|
| Canto inferior esquerdo da Vila: o cenário do rio só abre com 80% do caminho em volta visto, que vai até a saída do Pântano | baixo; é a regra da névoa gentil | decisão do Vinicius (ex.: limiar menor para estruturas grandes ou que encostam na borda): ~30 min + teste |
| Pântano: um trecho de caminho de 9.379 px (x 186–441, y 481–693) fica isolado do resto por ~4 px na máscara; o personagem não chega lá | baixo; nenhuma parada fica lá (o teste de paradas alcançáveis passa) | corrigir a máscara do Pântano (2 a 4 px): ~20 min, mas muda onde se anda; decisão do Vinicius |
| Ilhotas de 23 a 31 px fora do alcance na Vila, Floresta e Deserto | nenhum (a névoa em volta as abre) | — |
| Revisor 4, revisor 5, revisor 2 (resto) e PIN próprio do Kids | como no `RELATORIO-PLANETA-TERRINHA.md`, seção 8 | ~30 min, ~30 min, ~1 h e decisão |

## Calibração

- Código M-20261222-01, classe `nova:correcoes-bugs-relatados`, projeto Academia Terra.
- Pedido: Sonnet 5.5 · Alto. Rodou: Opus 5.5 (lido do meu contexto); a potência não aparece para mim:
  [NÃO VERIFICADO]. Motor **diferente** do pedido.
- Tempo: das 10:49 às 11:58. Código ~20 min; verificação ~50 min (testes vistos falhar, mutações, capturas, 17 arquivos
  de navegador e a suíte de 18 min). Voltas com o Vinicius: 1 (a pergunta «qual a porcentagem que falta?»).
- Sinais objetivos: 5 itens em 5 commits; todos os testes novos foram vistos falhar no código antigo, menos os puros do
  teclado e da névoa, que o navegador e uma mutação cobrem; 3 mutações (sem piso, névoa, `drop`); suíte 1.549/1.551,
  0 falha.
- Erros de julgamento (5), todos pegos por mim ou pelos testes antes do commit:
  - ponto do teste bloqueado (836,620);
  - o adiantamento de 50 ms, que não provava nada;
  - faltou limpar o `localStorage` entre testes;
  - o primeiro conserto do PIN não previu os campos recriados depois do erro;
  - o teste puro do teclado foi escrito depois do módulo.
- Erros de ferramenta (1): o filtro do `connectChildPage` recebe o endereço como texto, e eu tinha passado um objeto.
- Onde decidi sozinho: ver «Decisões que tomei sozinho».
- O motor deu conta. A maior parte do trabalho foi diagnóstico mecânico (pilha, horário do quadro, foco) e testes; um
  Sonnet 5.5 em Alto, como pedido, bastaria. O Opus pode ter ajudado em dois pontos: ver que a janela de erro do
  servidor de desenvolvimento travava o teclado, e ver que os campos eram recriados depois do PIN errado.

Motor que rodou: Opus 5.5 · [NÃO VERIFICADO] (pedido: Sonnet 5.5 · Alto; diferente) — sobrou (bastaria Sonnet 5.5 · Alto)
