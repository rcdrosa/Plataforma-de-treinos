# Rodar o projeto direto do Google Drive (sem `node_modules` no Drive)

O Drive não aceita junção, link simbólico nem a escrita de milhares de arquivos do `node_modules` (`npm ci` falha com `TAR_ENTRY_ERROR`). Solução: **Yarn Plug'n'Play**. As dependências não viram pasta; ficam em arquivos `.zip` num cache FORA do Drive, e o `.pnp.cjs` (gerado, ignorado pelo git) diz ao Node onde achar cada uma.

## Uso

1. Uma vez por computador, na pasta do projeto: `preparar-pc.bat` (instala o Yarn 4.19 e as dependências em `%LOCALAPPDATA%\terra`, que é recriável; pode apagar a pasta e rodar de novo).
2. Depois, no lugar de `npm run X`, use `terra run X`: `terra run dev`, `terra run typecheck`, `terra run build`, `terra run test:all`, `terra run test:rapido`, `terra run test:navegador`.
3. Nunca use o projeto em dois computadores ao mesmo tempo; espere o Drive sincronizar antes de trocar. O `.pnp.cjs` é de cada computador: rode `preparar-pc.bat` ao chegar num computador novo.

## O que fica onde

| Onde | O quê |
|---|---|
| Drive (pasta do projeto) | código, `yarn.lock`, `.yarn/patches/` (2 patches do `workerd`), `.pnp.cjs` e `.pnp.loader.mjs` (gerados, ignorados pelo git) |
| `%LOCALAPPDATA%\terra` | cache de pacotes (`yarn`), binários nativos (`unplugged`, ~550 MB), cópia do `workerd` (`workerd`), estado da instalação, Yarn |

## Limites conhecidos

- `npm run lint` (ESLint) não carrega a configuração sob PnP; o lint continua rodando no GitHub e com `npm` onde houver `node_modules`.
- O CI do GitHub continua com `npm ci` e o `package-lock.json`. Ao mudar dependência: atualize os dois (`npm install` e `terra install`).
- O Yarn está com `npmMinimalAgeGate: 0` (aceita versão recém-publicada); o `package.json` já fixa as versões exatas.
- Os dois patches do `workerd` só trocam onde ele grava a cópia do binário (variável `TERRA_WORKERD_CACHE`, definida em `terra.bat`); sem eles o `workerd` criaria `node_modules\.cache` (300 MB) dentro do Drive.
