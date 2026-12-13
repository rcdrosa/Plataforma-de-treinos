# RPG TERRA — guia para o Claude

Plataforma de treinos do Ricardo. Dono do pedido: Vinicius (não programa): explique decisões em português, de forma curta, e entregue arquivos completos.

## Comandos (Windows/PowerShell: use `npm.cmd`)

- `npm.cmd run install:ci` — instala dependências (`npm ci`).
- `npm.cmd run dev` — servidor local em http://localhost:5173/ (modo local: dados só no navegador). A porta é fixa: se a 5173 estiver ocupada, para com erro.
- `npm.cmd run dev:nuvem` — o mesmo, ligado ao Supabase (lê `.env.cloud.local`, que não vai para o git).
- `npm.cmd run typecheck` — TypeScript.
- `npm.cmd run lint` — ESLint (hoje: 0 erros, 0 avisos).
- `npm.cmd run build` — build do Cloudflare (Worker + D1) e validação do artefato.
- `npm.cmd run build:pages` — build do site estático do GitHub Pages em `dist/client/` (subcaminho `/Plataforma-de-treinos`).
- `npm.cmd run test:all` — todos os testes de `tests/`, um por vez (é o que o checkpoint usa). `npm.cmd run test:discover` roda em paralelo.
- `npm.cmd run smoke:nuvem` — teste contra o Supabase REAL; quem roda é o Ricardo ou o Vinicius (pede o login no terminal, sem eco).
- `npm.cmd run validate` — avatares, instalação, tipos, lint e build.

## Regras que não se quebram

1. **Nunca mude chaves do `localStorage` (prefixo `terra-`; antes `rpg-terra-`, ver `docs/NOMENCLATURA.md` e `app/mapa-legado.mjs`) nem IDs** (de exercícios, treinos, conquistas, avatares, praticantes) **sem escrever uma migração** que leia o formato antigo. Os dados dos praticantes vivem no navegador deles; renomear uma chave apaga o histórico na prática.
2. **Nunca grave no `localStorage` fora do `appStorage`** (`lib/app-storage.ts`). É ele que avisa a sincronização com a nuvem; uma gravação direta em `window.localStorage` não chega aos outros computadores. Um teste (`tests/cloud-sync.test.mjs`) recusa `window.localStorage` fora de `lib/app-storage.ts` e `lib/cloud-sync-client.ts`.
3. **Chave nova do `localStorage` precisa ser classificada** em `BACKUP_STORAGE_CATALOG` (`app/backup-contract.mjs`): `include` (dado do usuário: entra no backup E sincroniza com a nuvem), `exclude` (técnica, só deste navegador) ou `transient-blocking`. Sem isso o backup recusa com "unknown-storage-key".
4. **Nuvem:** o site usa só a chave PUBLICÁVEL do Supabase. Nunca `service_role`/`sb_secret_` no código, no repositório, no build ou nas Variables do GitHub. Senha da equipe: nunca peça, nunca grave. Não rode SQL contra o Supabase real.
5. Mudança de aparência: proponha opções ao Vinicius antes de fazer.
6. Não apague funcionalidades (conquistas, XP, avatares) sem decisão explícita.
7. Trabalhe em branch; não faça push direto na `main` (a `main` publica o site no GitHub Pages).
8. Mudou código: rode typecheck, lint, build e testes, e mostre a saída real.

## Mapa de pastas

- `app/page.tsx` — só monta a tela (~150 linhas). A lógica está em `app/hooks/use-app-controller.tsx` (arquivo grande, ~2.480 linhas; estados e ações de tudo); os Professores estão em `app/hooks/use-teacher-management.tsx`.
- `components/screens/` (Hall, PIN, Praticante, conclusão, criador de treino), `components/trainer/` (painel e abas do treinador) e `components/modals/` (janelas) — uma tela ou janela por arquivo. **Mapa completo em `docs/TELAS.md`: comece por ele para achar onde mexer.**
- `components/cloud/` — portão da nuvem (login da equipe, carga inicial, aviso no topo, "Está demorando…" com "Tentar de novo"/"Abrir com os dados deste computador" em `SlowLoadingActions.tsx`) e cartão "Nuvem" da aba Segurança dos Dados (envio inicial e sair). Limites de tempo da carga: `app/cloud-load-guard.mjs`.
- `lib/` — tipos, dados iniciais, utilitários, armazenamento e normalizadores. Nuvem: `app-storage.ts` (porta única de gravação), `cloud-sync-client.ts` (liga a sincronização no navegador), `supabase-client.ts` (cliente com a chave publicável), `asset-url.ts` (prefixo do Pages ao exibir imagens).
- `app/*.mjs` (+ `.d.mts`) — regras de negócio: conquistas, XP/nível, avatares, backup, treinos, acesso por perfil. Nuvem: `cloud-sync.mjs` (motor: cache local, fila, conflitos), `cloud-remote.mjs` (supabase-js), `cloud-import.mjs`/`cloud-upload.mjs` (envio inicial), `cloud-auth.mjs` (login da equipe). Renomeação: `mapa-legado.mjs` (nome antigo -> novo; fonte de `docs/NOMENCLATURA.md`), `migracao-navegador.mjs` (cópia das chaves antigas na abertura, marca por último) e `backup-legado.mjs` (leitura dos backups `.rpgterra`). É onde ficam os testes.
- `app/globals.css`, `app/layout.tsx` — estilo e layout raiz.
- `components/` — componentes React por área (`achievements`, `avatars`, `auth`, `cloud`, `modals`, `practitioners`, `screens`, `security`, `shared`, `trainer`, `workout`).
- `supabase/` — esquema SQL já aplicado no Supabase real (não rodar de novo), `migrations/002_terminologia.sql` (nomes novos; aplicado pelo conector ANTES do merge da renomeação) e LEIA-ME.
- `db/` — schema Drizzle e acesso ao histórico de treinos (Cloudflare D1). `drizzle/` guarda as migrações SQL. Com a nuvem ligada o app não usa mais o D1 (continua no projeto).
- `worker/` — entrada do Cloudflare Worker. `build/` — plugin do Vite. `types/` — tipos compartilhados.
- `scripts/` — instalação, builds (normal e Pages), validação, checagem de avatares, envio de backup por linha de comando e teste real da nuvem.
- `tests/` — testes `*.test.mjs` (`node:test`). A nuvem é testada com um Supabase falso (`tests/helpers/fake-cloud.mjs`), sem rede. Muitos testes leem o código-fonte por expressão regular via `tests/helpers/app-source.mjs`; se um deles reclamar de ordem/contagem depois de mover código, aponte a asserção para o arquivo novo (nunca afrouxe) — ver `docs/TESTES-QUE-LEEM-O-CODIGO.md`. Os testes de navegador (`workout-celebration-flow`, `avatar-floating-preview`) usam `tests/helpers/browser.mjs` (aquece o Vite, espera o Chrome fechar e repete a limpeza da pasta temporária); se um deles falhar, rode-o sozinho antes de concluir que quebrou.
- `public/` — imagens (conquistas em `achievements/`, avatares em `avatars/`, logo). Ao exibir, use `assetUrl(caminho)`; nos dados salvos o caminho continua sem prefixo.
- `docs/` — arquitetura, backup, publicação (`PUBLICACAO.md`) e fechamentos de etapas.
- `.github/workflows/pages.yml` — publica no GitHub Pages a cada push na `main`.
- `.openai/hosting.json` — configuração do D1; **não apagar** (o Vite, o build e a validação dependem dele).
- `dist/` — saída do build (ignorada pelo git).
