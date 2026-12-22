# Relatório: o t.skip no meio dos testes do dado (ramo dado-skip)

Base: `origin/main` em 1227f2b (merge do PR 26). Só um arquivo de teste mudou (`tests/navegador-kids-dado.test.mjs`); nenhum código do jogo.
Dados de demonstração e arquivos do jogo falsos. Saídas completas em `docs/kids/verificacao-dado-skip/` (com `<usuario>` no lugar do nome da pasta do Windows).

## O defeito

Sem WebGL, `rolar(t, n)` chamava `t.skip()` no meio dos testes 1 e 2. No `node:test`, uma falha depois do `t.skip()` não derruba o teste:
ele continua contado como pulado e o comando sai com 0.

## Antes (1.1): a falha some

Falha forçada: no teste 1, a frase esperada passou de «Saiu 3!» para «Saiu 99!». Rodei com `TERRA_CHROME_SEM_WEBGL=1` (`1.1-antes-falha-forcada-sem-webgl.txt`):

```
﹣ 1. treino de 3: … # parte 3D pulada: este navegador não tem WebGL (o dado 2D foi conferido)
﹣ 2. treino de 7: … # parte 3D pulada: …
✔ 3. sem WebGL: o dado 2D mostra o mesmo N e o jogo segue
ℹ pass 1   ℹ fail 0   ℹ skipped 2
  AssertionError [ERR_ASSERTION]: The input did not match the regular expression /Saiu 99! …/ (impresso, mas não contado)
codigo de saida: 0
```

A falha forçada foi desfeita, e o `git diff` saiu vazio.

## O conserto (1.2)

`rolar()` não chama mais `t.skip()`. Sem WebGL, ela confere o dado 2D como antes, registra o motivo com `t.diagnostic(...)` e devolve `{ face, pulou3D: true }`.
A nova `pularSe3D(t, rolagem)` é a última linha dos testes 1 e 2: só ali, depois de todas as verificações, chama `t.skip(motivo)`.
Nenhuma verificação saiu. Com WebGL, o 3D continua exigido (`rolar3D()` não mudou).

## Depois (1.3)

| Rodada | Arquivo | Resultado | Código |
|---|---|---|---|
| (a) com WebGL (laptop) | `1.3a-depois-com-webgl.txt` | 1, 2 e 3 passam: pass 3, fail 0, skipped 0 | 0 |
| (b) sem WebGL | `1.3b-depois-sem-webgl.txt` | 1 e 2 pulados com o motivo e 3 passa: pass 1, fail 0, skipped 2 | 0 |
| (b) sem WebGL + «Saiu 99!» | `1.3b-depois-falha-forcada-sem-webgl.txt` | **✖ teste 1 falhou** (fail 1); 2 pulado e 3 passa | **1** |

A falha forçada foi desfeita de novo, e o `git diff` não tem mais «Saiu 99».

## Outros skips no repositório (1.4)

`grep skip tests/*.mjs`: só o dado chamava `t.skip()` no meio do teste. Os outros usam a opção `{ skip: … }` no `test()`/`t.test()`.
Essa opção é decidida antes de o corpo rodar: o corpo nem executa, então não há verificação que possa sumir. Nenhum foi mexido.

- `navegador-conquistas-reais.test.mjs:28`: `t.test(name, { skip: … })`, filtro por nome.
- `navegador-dados-locais.test.mjs:75, 94, 127, 145, 183`: `{ skip: SO && … }`, filtro `TERRA_E2E_FLUXO`.
- `navegador-treinos.test.mjs:425-430`: `{ skip: !quer("F…") }`.
- `titulo-pagina.test.mjs:31`: `{ skip: !existsSync(dist/client/index.html) }`.
- `navegador-kids-relatos.test.mjs:100`: `{ skip: !process.env.TERRA_CAPTURAS }`.

## Fechamento

- typecheck: código 0 (`F-typecheck.txt`).
- lint: código 0 (`F-lint.txt`).
- Processos: nenhum Chrome sem tela nem Vite ficou aberto (conferido pela linha de comando dos processos). Os chrome.exe que restam são o Chrome normal do laptop.

## Calibração (M-20261222-03, edicao-codigo-testes)

- Rodou: Opus 5.5 (do próprio contexto). Potência: [NÃO VERIFICADO]. O modelo não mudou na sessão.
- Tempo: ~3 min de código e ~9 min de verificação, das 04:58 às ~05:10. Uma volta.
- Testes que falharam por erro meu: 0. Erros de julgamento: 0.
- Erros de ferramenta: 1. Um `tail -4` com vários arquivos deu erro de sintaxe; não afetou nada, porque as saídas já estavam gravadas. Eu mesmo peguei.
- Pedido × rodou: a tarefa era fechada e a causa já estava provada. O Sonnet 5.5 · Médio faria igual. O Opus não trouxe ganho de qualidade aqui; só custou mais.
- Decidi sozinho: devolver `{ face, pulou3D }` em vez de uma variável solta, para o skip ficar explícito em cada teste. Acertou, porque a rodada (b) com falha forçada derrubou só o teste 1.

Motor que rodou: Opus 5.5 · potência: [NÃO VERIFICADO] (pedido: Sonnet 5.5 · Médio; diferente) — sobrou (bastaria Sonnet 5.5 · Médio)
