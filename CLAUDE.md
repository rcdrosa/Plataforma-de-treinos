# RPG TERRA — guia para o Claude

Plataforma de treinos do Ricardo. Dono do pedido: Vinicius (não programa): explique decisões em português, de forma curta, e entregue arquivos completos.

## Comandos (Windows/PowerShell: use `npm.cmd`)

- `npm.cmd run install:ci` — instala dependências (`npm ci`).
- `npm.cmd run dev` — servidor local em http://localhost:5173/.
- `npm.cmd run typecheck` — TypeScript.
- `npm.cmd run lint` — ESLint (hoje: 0 erros, 7 avisos de `<img>`).
- `npm.cmd run build` — build e validação do artefato.
- `npm.cmd run test:discover` — todos os testes de `tests/` (`node --test`). Para limitar o tempo: `node --test --test-timeout=120000 tests/*.test.mjs`.
- `npm.cmd run validate` — avatares, instalação, tipos, lint e build.

## Regras que não se quebram

1. **Nunca mude chaves do `localStorage` (prefixo `rpg-terra-`) nem IDs** (de exercícios, treinos, conquistas, avatares, praticantes) **sem escrever uma migração** que leia o formato antigo. Os dados dos praticantes vivem no navegador deles; renomear uma chave apaga o histórico na prática.
2. Mudança de aparência: proponha opções ao Vinicius antes de fazer.
3. Não apague funcionalidades (conquistas, XP, avatares) sem decisão explícita.
4. Trabalhe em branch; não faça push direto na `main`.
5. Mudou código: rode typecheck, lint, build e testes, e mostre a saída real.

## Mapa de pastas

- `app/page.tsx` — a tela inteira do app (arquivo muito grande, ~3.500 linhas).
- `app/*.mjs` (+ `.d.mts`) — regras de negócio: conquistas, XP/nível, avatares, backup, treinos, acesso por perfil. É onde ficam os testes.
- `app/globals.css`, `app/layout.tsx` — estilo e layout raiz.
- `components/` — componentes React por área (`achievements`, `avatars`, `auth`, `practitioners`, `security`, `shared`, `workout`).
- `db/` — schema Drizzle e acesso ao histórico de treinos (Cloudflare D1). `drizzle/` guarda as migrações SQL.
- `worker/` — entrada do Cloudflare Worker. `build/` — plugin do Vite. `types/` — tipos compartilhados.
- `scripts/` — instalação, build verificado, validação e checagem de avatares.
- `tests/` — testes `*.test.mjs` (`node:test`).
- `public/` — imagens (conquistas em `achievements/`, avatares em `avatars/`, logo).
- `docs/` — arquitetura, backup e fechamentos de etapas.
- `.openai/hosting.json` — configuração do D1; **não apagar** (o Vite, o build e a validação dependem dele).
- `dist/` — saída do build (ignorada pelo git).
