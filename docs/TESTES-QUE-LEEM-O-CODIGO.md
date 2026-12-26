# Testes que leem arquivos do repositório

Até 14/12/2026 cerca de 70 testes liam o código do app por expressão regular, ordem (`indexOf`/`split`) e contagem,
por meio de `readAppSource()` (`tests/helpers/app-source.mjs`, que concatenava ~56 arquivos). Eles quebravam em
refatorações que não mudavam nada para o usuário. Na limpeza (`docs/limpeza-testes/`):

- cada um foi classificado (`INVENTARIO.md`);
- o que protegia comportamento virou teste que EXECUTA: módulo chamado com entradas reais, ou fluxo no navegador
  (`tests/navegador-*.test.mjs`);
- a troca foi provada quebrando o código de propósito (`PROVAS.md`);
- `readAppSource()` e o helper foram removidos.

## Regra para teste novo

**Teste novo executa comportamento; não lê o código.** Ler um arquivo do repositório só é aceitável quando o próprio
arquivo é o contrato (categoria C do inventário):

- segredos e chaves proibidas (a chave secreta do Supabase, `service_role`, campos proibidos);
- o esquema SQL e as migrações;
- o mapa de nomes legado e o formato de backup, incluindo a leitura do backup antigo;
- `package.json`, scripts e CI;
- o build do Pages e o `404.html`;
- a porta única do `localStorage`;
- os arquivos de `public/`.

Para provar que uma regra de negócio "não toca o navegador" (não usa `localStorage`, `window`, rede), não leia o
texto: rode a função dentro de `armarNavegador()` (`tests/helpers/armadilha-navegador.mjs`) e confira
`acessos` vazio.

## O que ainda lê arquivos, e por quê (25 arquivos, todos C)

| Teste | Lê | Por quê |
|---|---|---|
| `sincronizacao-nuvem` | todo `src/` | só `app-storage.ts` e o cliente da nuvem gravam no `localStorage`; nenhuma chave secreta no código |
| `nuvem-sem-api-d1` | `src/` | com a nuvem ligada, nada chama a API do D1 fora da porta única |
| `login-nuvem`, `envio-inicial-nuvem` | `CloudGate.tsx`, `CloudPainel.tsx` | o portão e o painel da nuvem não citam a chave secreta |
| `revisao-sincronizacao-nuvem` | `cliente-sincronizacao.ts` | **ordem mantida de propósito**: a fila de envio liga mesmo se a primeira hidratação falhar. O módulo não carrega no Node e testar pela tela exigiria mexer em `src/` |
| `rotas` | `DataSecurityBackup.tsx` | o retorno depois de restaurar usa o endereço do site (desde o C17 pela função `home()`, também depois da pergunta da nuvem); o fluxo completo está em `navegador-dados-locais` (F4) |
| `esquema-supabase`, `terminologia-supabase`, `aluno-por-id-supabase` | `supabase/migrations/*.sql`, `tests/fixtures/` | esquema, RLS e as migrações 002 e 003 (rodados num Postgres em memória) |
| `relatos-erro-supabase` | `supabase/migrations/001..004`, `tests/fixtures/` | a migração 004 (tabela dos relatos de erro, D5) é o contrato: roda duas vezes num Postgres em memória e confere colunas, padrões e RLS com o relato montado pelo app |
| `kids-supabase` | `supabase/migrations/001..005`, `tests/fixtures/` | a migração 005 (Jogo Kids: depósito privado `kids` e as 3 tabelas) é o contrato: roda duas vezes num Postgres em memória, sem DROP, e confere o RLS com as linhas montadas pelo app |
| `kids-supabase-008` | `supabase/migrations/001..008`, `tests/fixtures/` | a migração 008 (treino em blocos: `kids_excluir_exercicio` olha dentro dos blocos) é o contrato: roda duas vezes num Postgres em memória, o único delete fica dentro da função e nada de drop |
| `kids-supabase-009` | `supabase/migrations/001..009`, `tests/fixtures/` | a migração 009 (mapas por treino e lugares dos baús: `kids_treinos.biomas`, tabela `kids_lugares_reais` e `kids_praticantes.bau_pos`) é o contrato: roda duas vezes num Postgres em memória, só comandos que não apagam, só a equipe lê e grava a lista, anon e quem não é da equipe recusados |
| `kids-arquivos-fora-do-site` | as pastas do repositório e `dist/` | o repositório e o site são públicos: nenhum arquivo do jogo (arte, música) fora do depósito privado e nenhuma chave secreta no build (exige `npm run build:pages` ou `build` antes) |
| `mapa-legado`, `migracao-navegador` | `docs/renomeacao/backup-antigo-demo.rpgterra` | leitura do backup do formato antigo |
| `nomenclatura` | `docs/NOMENCLATURA.md` e as pastas | a página de nomes bate com o mapa legado |
| `build-pages`, `titulo-pagina` | `scripts/build-pages.mjs`, `dist/` | build do Pages, `404.html`, título (exigem `npm run build` antes) |
| `porta-local` | `vite.config.ts`, o manual de operação local | porta fixa 5173 |
| `teste-real-nuvem` | `scripts/smoke-cloud.mjs` | o teste real da nuvem não grava senha nem usa chave secreta |
| `alertas-acompanhamento` | `package.json`, `scripts/validate.mjs` | o checkpoint roda todos os testes |
| `emblemas-conquistas`, `conquistas-cafe-cha`, `conquistas-especiais`, `avatares-equipe` | `public/` | as imagens oficiais existem e têm os hashes registrados |

## Testes de navegador

- **Antigos:** `navegador-celebracao-treino`, `navegador-zoom-avatar` e `navegador-rotas`.
- **Novos, da limpeza (um Vite por arquivo):** `navegador-dados-locais`, `navegador-conquistas-mestre`,
  `navegador-conquistas-reais`, `navegador-conquistas-telas`, `navegador-acesso-alunos` e `navegador-treinos`.
- **Como funcionam:** abrem o app no servidor de desenvolvimento e no Chrome sem janela (`tests/helpers/browser.mjs`).
  O caminho do Chrome vem de `TERRA_CHROME_PATH`.
- **Carga da máquina:** com a máquina sobrecarregada (vários Chrome e Vite ao mesmo tempo), o servidor local pode
  devolver "Network connection lost" ou não subir. Os arquivos novos repetem a abertura da página nesse caso.
- **Se um deles falhar:** rode-o sozinho antes de concluir que quebrou. O histórico da instabilidade está em
  `docs/limpeza-testes/INSTABILIDADE.md`.

## Teste que passa sem provar nada (bloco 5, 14/12/2026)

A mesma regra vale para o contrário: teste que não consegue falhar. Cinco testes antigos (4 em
`biblioteca-exercicios.test.mjs`, 1 em `notas-exercicio.test.mjs`) conferiam um objeto que o próprio teste criou e que a
função testada nunca recebia (por exemplo, `refs` que nunca ia para a função). Passaram a exercitar a função: a lista de
entrada não muda, o item aparece na quarentena com o mesmo ID, a nota fica só sob a própria chave. Ao escrever um teste novo,
quebre o código de propósito uma vez e confirme que o teste falha (mostre isso no relatório, como em `docs/correcoes-bugs-e-testes/PROVAS.md`).

