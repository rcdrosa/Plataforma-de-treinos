# Relatório — validação do Yarn PnP no laptop

- **Data e hora:** 2026-12-15, 09:52 a 09:57 (laptop do Vinicius, Windows 11).
- **Branch:** `pnp-drive`, topo `78202b68c8692dcf0285180d8826cbab85ab5c76` (3 commits sobre `e83bb83`; o hash conferiu com o esperado).
- **Node:** v26.14.0.
- **Resultado em uma frase:** a instalação e o `typecheck` funcionam; **o `build` quebra no Windows** (pânico do Rolldown ao resolver um caminho do PnP). Por isso parei, como a regra de "mesmo erro duas vezes" manda, e **não rodei** `test:rapido`, `test:all` nem o servidor de desenvolvimento.

## Passo 1–3: preparação

| Item | Resultado |
|---|---|
| `git status --short` antes de começar | vazio |
| `git cat-file -t e83bb83` | `commit` |
| `git bundle verify` | `okay` |
| `git rev-parse pnp-drive` | `78202b68…5ab5c76` (igual ao esperado) |
| `preparar-pc.bat` | passou. Yarn 4.19.0 instalado; "528 packages were added to the project (+ 979 MiB)"; Fetch 26 s; Link 11 s; "Done with warnings in 37s 359ms". Avisos: peer `webpack` não fornecido por `react-server-dom-webpack` (YN0002/YN0086) e "ESM support for PnP uses the experimental loader API" (YN0092). |

Obs.: na primeira tentativa de rodar o `preparar-pc.bat` em segundo plano, o `cmd` acusou "'preparar-pc.bat' is not recognized". Foi erro meu na montagem do comando (nada a ver com o projeto); repeti com a pasta de trabalho definida e funcionou.

## Passo 4: comandos

| Comando | Resultado | Duração |
|---|---|---|
| `terra.bat run typecheck` | **passou** (saída 0, sem mensagens) | 11,6 s |
| `terra.bat run build` (1ª vez) | **FALHOU** (saída 1) | 25,2 s |
| `terra.bat run build` (2ª vez, repetição única) | **FALHOU** com o mesmo erro | cerca de 25 s (iniciou 09:54:42; a etapa do cliente fechou em 5,65 s e o pânico veio logo depois) |
| `terra.bat run test:rapido` | [NÃO VERIFICADO] (não rodei: regra de parada) | — |
| `terra.bat run test:all` | [NÃO VERIFICADO] (não rodei: regra de parada; também precisa do build) | — |

### Saída do erro do `build` (igual nas duas tentativas)

```
[2/5] analyze server references...
transforming...
Rolldown panicked. This is a bug in Rolldown, not your code.

thread 'rolldown-worker' (9232) panicked at C:\Users\runneradmin\.cargo\registry\src\index.crates.io-1949cf8c6b5b557f\pnp-0.12.12\src\lib.rs:204:9:
Assertion failed: Provided path should be absolute but received C:Users/vinir/AppData/Local/terra/yarn/cache/vinext-npm-0.0.50-0acb161190-10c0.zip/node_modules/vinext/dist/shims\
...
✗ Build failed in 1.14s
Build failed with 1 error:
[UNHANDLEABLE_ERROR] Something went wrong inside rolldown, please report this problem at https://github.com/rolldown/rolldown/issues.
the task that loads `C:Users/vinir/AppData/Local/terra/yarn/cache/vinext-npm-0.0.50-0acb161190-10c0.zip/node_modules/vinext/dist/shims/image-config.js` panicked before it sent its result
  plugin: 'rsc', hook: 'buildApp'
```

Leitura (hipótese, não testada): o resolvedor PnP embutido no Rolldown 1.4.0 (`pnp-0.12.12`) recebe um caminho de Windows em que falta a barra depois de `C:` (`C:Users/...` em vez de `C:/Users/...`) e recusa por não ser absoluto. A versão de nuvem foi testada em Linux, onde esse formato de caminho não existe; por isso o problema só aparece aqui. O arquivo citado fica dentro de um `.zip` do cache em `%LOCALAPPDATA%\terra`, ou seja, não depende do Drive.

Custo: este é o bloqueio principal. Sem o `build` não dá para concluir `test:all` (o próprio `CLAUDE.md` diz que ele precisa do build antes) nem publicar a partir deste modo. Corrigir exige mudar de Rolldown/Vite/vinext ou contornar o resolvedor; eu não mexi em nada.

## Passo 5: servidor de desenvolvimento

[NÃO VERIFICADO]. Não iniciei `terra.bat run dev` por causa da regra de parada.

## Passo 6: conferência do essencial

- **(a) `node_modules` no projeto:** não existe. `Get-ChildItem -Force -Directory -Recurse -Filter node_modules -Depth 2` não achou nenhuma pasta. **Isso é o objetivo da mudança e foi confirmado.**
- **(b) `git status --short`:** mostra ` M yarn.lock`. Não é só arquivo ignorado, então esta conferência **não passou**. Ver achado 1. Os ignorados que apareceram são esperados: `.pnp.cjs`, `.pnp.loader.mjs`, `.sites-runtime/`, `dist/`, `tsconfig.tsbuildinfo`. O `dist/` não existia antes; foi criado pelo `build` (que falhou no meio).
- **(c) Tamanho de `%LOCALAPPDATA%\terra`:** 1.670 MB em 959 arquivos (`yarn` 979 MB, `unplugged` 470 MB, `workerd` 217 MB, `yarn-cli` 4 MB). O disco C: tem 644,5 GB livres. Nada foi gravado em outro lugar do C: por mim além dos logs temporários em `%TEMP%`.
- **(d) Sincronização do Google Drive:** [NÃO VERIFICADO]. Não enxerguei a janela do Drive daqui. O `.pnp.cjs` tem 844.008 bytes (arquivo único), o que não deve pesar na sincronização.

## Achados (nenhum foi consertado; esta tarefa só mede)

1. **`yarn.lock` é reescrito pela instalação no Windows.** O `preparar-pc.bat` mudou 8 linhas: o hash `&hash=…` e o `checksum` dos dois patches do `workerd` (`1.20261201.1` e `1.20261208.1`). Os dois arquivos em `.yarn/patches/` têm 1.434 bytes e **30 caracteres CR** cada (fim de linha CRLF) e `core.autocrlf` está `true` neste computador. Hipótese forte: o Git converteu os patches para CRLF no checkout e isso muda o hash que o Yarn calcula. Não testei a hipótese. Consequência: quem usar o laptop terá o `yarn.lock` "sujo" depois de instalar; não commitei esse arquivo (só o relatório). Custo provável de correção: baixo (um `.gitattributes` com `eol=lf` para `.yarn/patches/*`, ou travar o lock), mas é decisão de código, fica para o revisor.
2. **`build` quebra no Windows** (acima). Custo: alto, é o bloqueio.
3. **Avisos de instalação** (peer `webpack`, loader ESM experimental): benignos pelo que vi, só registrados.
4. **Itens de `docs/RODAR-DO-DRIVE.md`** (lint fora do PnP, CI ainda com `npm ci`): não avaliei.

## Calibração do motor (M-20261214-04)

- **Código:** M-20261214-04. **Classe:** nova:validar-ambiente-no-laptop. **Projeto:** Plataforma de treinos.
- **Motor pedido:** Sonnet 5.5 · Médio.
- **Motor que rodou:** Sonnet 5.5 (lido do meu próprio contexto). Potência: [NÃO VERIFICADO]. O modelo não mudou durante a sessão.
- **Pedido × rodou:** o motor que rodou fez bem em seguir a lista na ordem, repetir só o que falhou, parar na regra de "mesmo erro duas vezes" e medir sem consertar. Fez mal ao montar o primeiro comando de segundo plano (erro de aspas no `cmd`), corrigido em seguida. O motor pedido provavelmente faria o mesmo, já que não há decisão de código; a diferença estaria só na análise da causa do pânico, que aqui ficou como hipótese.
- **Sinais objetivos:** cerca de 5 min no total (09:52 a 09:57). Passos: preparação ~1 min, `typecheck` 0,2 min, `build` 2 tentativas de ~0,4 min cada, levantamento do passo 6 e relatório ~2 min. Voltas: 2 (o `preparar-pc.bat` e o `build`). Erros de ferramenta: 2 (um `Start-Sleep` bloqueado pelo ambiente, que o próprio ambiente pegou; o erro de aspas do `cmd`, que eu mesmo notei ao ler o log).
- **Decisões fora do pedido:** (1) não commitei o `yarn.lock` modificado, só o relatório (acertei, pelo escopo); (2) fiz a leitura do passo 6 mesmo parando os testes, por ser somente leitura e útil ao relatório (julgamento meu, informado aqui); (3) pulei o passo 5, por ser "dev" e a regra mandar parar.
- **Registro:** uma linha acrescentada ao `Calibracao motores Claude.csv` na raiz do Drive (se falhar, ver o fim deste arquivo).

Motor que rodou: Sonnet 5.5 (potência: [NÃO VERIFICADO]) (pedido: Sonnet 5.5 · Médio; igual quanto ao modelo, potência não verificada) — a lista fixa foi cumprida até a regra de parada, com o `build` falhando de forma determinística no Windows.
