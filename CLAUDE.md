# RPG TERRA — guia para o Claude

Plataforma de treinos do Ricardo. Dono do pedido: Vinicius (não programa): explique decisões em português, de forma curta, e entregue arquivos completos.

## Comandos (Windows/PowerShell: use `npm.cmd`)

**No Windows, com o projeto no Google Drive (G:), rode tudo por `node scripts/local.mjs <script> [argumentos]`** (ex.: `node scripts/local.mjs dev`, `node scripts/local.mjs test:rapido`, `node scripts/local.mjs kids:enviar "<pasta>"`). O `node_modules` não pode ficar no Drive: o `npm ci` ali quebra (TAR_ENTRY_ERROR) e o G: não aceita atalho de pasta (junção). O `local.mjs` copia o projeto (git ls-files + `.env*`) para `%LOCALAPPDATA%\PlataformaTerra\trabalho`, instala ali as dependências quando o `package-lock.json` muda, roda o script e, no `dev`, copia cada arquivo salvo no Drive. O Drive continua sendo a fonte (código e git); a cópia nunca é editada. `npm.cmd run install:ci` e `npm.cmd run dev` no Drive já desviam para a cópia sozinhos. Fora do Windows (GitHub Actions) nada muda. Código em `scripts/dependencias-locais.mjs`; teste em `tests/dependencias-fora-do-drive.test.mjs`.

- `npm.cmd run install:ci` — instala dependências (`npm ci`).
- `npm.cmd run dev` — servidor local em http://localhost:5173/ (modo local: dados só no navegador). A porta é fixa: se a 5173 estiver ocupada, para com erro.
- `npm.cmd run dev:nuvem` — o mesmo, ligado ao Supabase (lê `.env.cloud.local`, que não vai para o git).
- `npm.cmd run typecheck` — TypeScript.
- `npm.cmd run lint` — ESLint (hoje: 0 erros, 0 avisos).
- `npm.cmd run build` — build do Cloudflare (Worker + D1) e validação do artefato.
- `npm.cmd run build:pages` — build do site estático do GitHub Pages em `dist/client/` (subcaminho `/Plataforma-de-treinos`).
- `npm.cmd run test:all` — todos os testes de `tests/`, um por vez (é o que o checkpoint usa; ~10 min, precisa do `build` antes e do Chrome instalado). `npm.cmd run test:discover` roda em paralelo. Um arquivo só: `node --test tests/<assunto>.test.mjs`. Grupos: `test:seguranca` (backup), `test:versoes-backup`, `test:acompanhamento-alunos`, `test:frequencia-e-consulta`, `test:acesso-assistido`.
- `npm.cmd run test:rapido` — só os testes que NÃO abrem navegador (~1 min, não precisa de Chrome nem de `build`). `npm.cmd run test:navegador` — só os que abrem o Chrome (minutos). A divisão é automática (quem importa `tests/helpers/browser.mjs` é de navegador; `node scripts/rodar-testes.mjs listar` mostra). `test:all` e o CI continuam rodando tudo.
- `npm.cmd run smoke:nuvem` — teste contra o Supabase REAL; quem roda é o Ricardo ou o Vinicius (pede o login no terminal, sem eco).
- `npm.cmd run validate` — avatares, instalação, tipos, lint e build.

## Regras que não se quebram

1. **Nunca mude chaves do `localStorage` (prefixo `terra-`; antes `rpg-terra-`, ver `docs/NOMENCLATURA.md` e `src/compartilhado/armazenamento/mapa-legado.mjs`) nem IDs** (de exercícios, treinos, conquistas, avatares, praticantes) **sem escrever uma migração** que leia o formato antigo. Os dados dos praticantes vivem no navegador deles; renomear uma chave apaga o histórico na prática.
2. **Nunca grave no `localStorage` fora do `appStorage`** (`src/compartilhado/armazenamento/app-storage.ts`). É ele que avisa a sincronização com a nuvem; uma gravação direta em `window.localStorage` não chega aos outros computadores. Um teste (`tests/sincronizacao-nuvem.test.mjs`) recusa `window.localStorage` fora de `src/compartilhado/armazenamento/app-storage.ts` e `src/funcionalidades/nuvem/cliente-sincronizacao.ts`.
3. **Chave nova do `localStorage` precisa ser classificada** em `BACKUP_STORAGE_CATALOG` (`src/funcionalidades/backup/contrato-backup.mjs`): `include` (dado do usuário: entra no backup E sincroniza com a nuvem), `exclude` (técnica, só deste navegador) ou `transient-blocking`. Sem isso o backup recusa com "unknown-storage-key".
4. **Nuvem:** o site usa só a chave PUBLICÁVEL do Supabase. Nunca `service_role`/`sb_secret_` no código, no repositório, no build ou nas Variables do GitHub. Senha da equipe: nunca peça, nunca grave. Não rode SQL contra o Supabase real.
5. Mudança de aparência: proponha opções ao Vinicius antes de fazer.
6. Não apague funcionalidades (conquistas, XP, avatares) sem decisão explícita.
7. Trabalhe em branch; não faça push direto na `main` (a `main` publica o site no GitHub Pages).
8. Mudou código: rode typecheck, lint, build e testes, e mostre a saída real.
9. **Correção de bug começa pelo teste que falha.** Escreva o teste de comportamento, rode, veja a falha real (mostre a saída), só então corrija e rode de novo. Teste que nunca falhou não prova nada. Teste de navegador espera CONDIÇÕES (`waitFor`), nunca pausa fixa. Chave que vem de fora (endereço, localStorage, nuvem) lida num objeto usa `propriaDe`/`temPropria` (`src/compartilhado/utilitarios/propriedade-propria.mjs`), não `obj[chave]`.
10. Clique que dispara escrita ou DELETE precisa de trava SÍNCRONA (`useRef`), não só estado: um duplo clique chega antes de a tela redesenhar.

## Mapa de pastas

Desde a Etapa 5 da renomeação o código mora em `src/`, por funcionalidade, com nomes em português (de/para em `docs/renomeacao/RELATORIO.md` > Etapa 5). **Mapa de telas em `docs/TELAS.md`: comece por ele para achar onde mexer.**

- `src/app/` — a casca: `page.tsx` só monta a tela (~150 linhas); `layout.tsx`; `globals.css` (estilo antigo); `rotas.mjs` (endereços em português e links antigos); `controle-acesso.mjs` (o que cada perfil pode ver); `hooks/use-app-controller.tsx` (arquivo grande, ~2.480 linhas; estados e ações de tudo); `telas/` (seleção de perfil, PIN, barra superior, acesso).
- `src/funcionalidades/<área>/` — regras de negócio (`*.mjs` + `.d.mts`, é onde ficam os testes) e, em `componentes/`, as telas, abas e janelas daquela área (uma por arquivo, com o nome do componente):
  - `alunos/` (cadastro, PIN, painel, tela do aluno e conclusão do treino), `treinadores/` (perfis, `use-gestao-treinadores.tsx`, painel do treinador e as 8 abas), `treinos/` (prescrição, operações, níveis, criador de treino, histórico), `exercicios/` (biblioteca, cargas, notas), `acompanhamento/` (frequência, calendário, alertas, consulta do Mestre), `gamificacao/` (conquistas, XP, nível, avatares, temporada, emblemas);
  - `backup/` (contrato `contrato-backup.mjs` com o `BACKUP_STORAGE_CATALOG`, exportação, verificação, restauração e `backup-legado.mjs`, que lê os backups `.rpgterra`);
  - `kids/` (Jogo Kids, Temporada 1: regras puras `*.mjs`, motor do mapa em `motor/`, telas em `componentes/`, tudo o que se troca em `config/temporada-1.mjs`; arte e músicas SÓ no depósito privado `kids` do Supabase, nunca no repositório; ver `docs/kids/`);
  - `nuvem/` (`sincronizacao-nuvem.mjs`: motor com cache local, fila e conflitos; `remoto-nuvem.mjs`: supabase-js; `importacao-nuvem.mjs`/`envio-nuvem.mjs`: envio inicial; `autenticacao-nuvem.mjs`: login da equipe; `limite-carga-nuvem.mjs`: limites de tempo da carga; `cliente-sincronizacao.ts` e `cliente-supabase.ts`: só a chave publicável; `componentes/`: portão da nuvem, "Está demorando…" e cartão "Nuvem").
- `src/compartilhado/` — `armazenamento/` (`app-storage.ts`: porta única de gravação; `armazenamento.ts`; `dados-iniciais.ts`; `mapa-legado.mjs`: nome antigo -> novo, fonte de `docs/NOMENCLATURA.md`; `migracao-navegador.mjs`: cópia das chaves antigas na abertura, marca por último), `utilitarios/` (`asset-url.ts`: prefixo do Pages ao exibir imagens; normalizadores), `tipos/`, `ui/` (PIN, menu "⋯", interações de janela).
- `src/tema/grimorio/` — tokens e estilo das telas do Grimório (carregados depois do `globals.css`).
- `supabase/` — `migrations/001_esquema.sql` e `migrations/002_terminologia.sql`, **os dois já aplicados no Supabase real (não rodar de novo, não alterar)**, e LEIA-ME.
- `db/` — schema Drizzle e acesso ao histórico de treinos (Cloudflare D1). `drizzle/` guarda as migrações SQL. Com a nuvem ligada o app não usa mais o D1 (continua no projeto).
- `worker/` — entrada do Cloudflare Worker. `build/` — plugin do Vite. (`db/`, `drizzle/`, `worker/`, `build/` e `.openai/` são o legado da Cloudflare e ficaram fora de `src/`.)
- `scripts/` — instalação, builds (normal e Pages), validação, checagem de avatares, envio de backup por linha de comando e teste real da nuvem.
- `tests/` — testes `*.test.mjs` (`node:test`), com nome em português pelo assunto (de/para em `docs/limpeza-testes/MAPA-NOMES-TESTES.md`). A nuvem é testada com um Supabase falso (`tests/helpers/fake-cloud.mjs`), sem rede. **Teste novo deve executar o comportamento (chamar a função, ou abrir a tela no navegador), não ler o código.** Ler arquivo só é aceito para contrato (categoria C: segredo fora do código, esquema SQL, build, imagens oficiais, página de nomes), com a lista e o motivo de cada um em `docs/TESTES-QUE-LEEM-O-CODIGO.md`; se um desses reclamar depois de mover código, aponte para o arquivo novo (nunca afrouxe). Para provar que uma regra de negócio não toca no navegador, use `tests/helpers/armadilha-navegador.mjs` (o teste falha se ela acessar `localStorage`, `window`, `document`, `fetch`…). Os testes de navegador (`navegador-*.test.mjs`) usam `tests/helpers/browser.mjs`: sobem o Vite numa porta livre e abrem o Chrome sem janela; o Chrome vem de `TERRA_CHROME_PATH` (padrão `C:\Program Files\Google\Chrome\Application\chrome.exe`). Com a máquina sobrecarregada eles podem falhar por tempo (ver `docs/limpeza-testes/INSTABILIDADE.md`): rode o arquivo sozinho antes de concluir que quebrou.
- `public/` — imagens (conquistas em `achievements/`, avatares em `avatars/`, logo). Ao exibir, use `assetUrl(caminho)`; nos dados salvos o caminho continua sem prefixo.
- `docs/` — arquitetura, telas, backup, publicação (`PUBLICACAO.md`, com os endereços), nomenclatura e renomeação; fechamentos antigos em `docs/historico/`.
- `.github/workflows/pages.yml` — publica no GitHub Pages a cada push na `main`.
- `.openai/hosting.json` — configuração do D1; **não apagar** (o Vite, o build e a validação dependem dele).
- `dist/` e `.vinext/` — saídas do build (ignoradas pelo git).
