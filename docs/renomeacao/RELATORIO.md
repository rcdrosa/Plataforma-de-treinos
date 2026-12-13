# Renomeação do motor — relatório (branch `renomeacao-terra`, 14/12/2026)

**NÃO faça o merge antes de aplicar o SQL.** O banco real hoje só aceita chaves `rpg-terra-*`. O app novo grava
`terra-*`. Primeiro o Claude do Vinicius aplica `supabase/migrations/002_terminologia.sql` pelo conector (passo a
passo em `supabase/LEIA-ME.md`), depois o merge.

## Resumo

| Etapa | Situação |
|---|---|
| Parte A — manual e trava da porta 5173 | Feita (commit `9d48198`) |
| 0 — linha de base, capturas, backup de demonstração | Feita (`docs/renomeacao/antes/`, `backup-antigo-demo.rpgterra`) |
| 1 — `mapa-legado` + `migrarLegado` | Feita (`app/mapa-legado.mjs`) |
| 2 — migração do navegador, backup novo + leitura do antigo, nuvem sem nomes antigos | Feita |
| 3 — renomear identificadores do código (API do TypeScript) | **Não feita** (ver abaixo) |
| 4 — rotas em português, redirecionamentos, 404.html | **Não feita** |
| 5 — pastas em `src/` | **Não feita** |
| 6 — SQL 002 + 001 atualizado, testados em PGlite | Feita. **Não aplicada no Supabase real.** |
| 7 — docs, pacote `terra-treinos`, `.bat`, `NOMENCLATURA.md` com teste | Feita, menos a troca de nome dos arquivos de teste |
| 8 — portões finais | Feita (resultados abaixo) |

## O que mudou (em linguagem simples)

- **Chaves do navegador**: as 37 chaves `rpg-terra-*` ganharam nomes em português (`terra-alunos`,
  `terra-historico-treinos`…). Lista completa em `docs/NOMENCLATURA.md`. Um teste confere que essa página e o código batem.
- **Migração em cada computador** (`app/migracao-navegador.mjs`): ao abrir o site, ANTES de tudo, o app copia cada
  chave antiga para a nova pelo `appStorage`, confere a cópia e só então grava a marca `terra-migracao-v1`.
  **Nada é apagado**: as chaves antigas continuam no navegador. Se a cópia falhar no meio, a marca não é gravada,
  aparece o aviso de bloqueio que já existia e, na próxima abertura, a cópia é refeita a partir das antigas.
  A fila e a base da nuvem também são copiadas, com os nomes traduzidos por dentro, para que uma alteração ainda não
  enviada continue na fila.
- **Restauração interrompida no app antigo** (caso raro): o registro é conferido, convertido e regravado com um id
  novo; o antigo fica intacto. Testado.
- **Backup**: sai no formato novo (`terra-backup-AAAAMMDD-HHMMSS.terra`). Os backups antigos (`.rpgterra`) **continuam
  sendo lidos para sempre** (`app/backup-legado.mjs`). Primeiro os hashes são conferidos como foram gravados, depois o
  backup é convertido e passa pela validação completa. As constantes do formato antigo levam o comentário
  "NÃO renomear: contrato de leitura de backups antigos".
- **Nuvem**: o envio inicial, o envio de backup e `scripts/import-backup.mjs` nunca sobem nomes antigos
  (`documentosComNomesNovos` em `app/cloud-import.mjs`, testado).
- **SQL 002** (`supabase/migrations/002_terminologia.sql`):
  - passa a aceitar `terra-*`;
  - copia cada documento (e as 30 versões anteriores) para o nome novo, mantendo a **versão**;
  - até o merge, repete no nome novo cada gravação que o site antigo fizer (espelho de transição);
  - as views de leitura passam a usar os nomes novos.
  Não apaga linha, não muda tabela, coluna nem RLS. Foi testado só em Postgres em memória, partindo do esquema
  exatamente como foi aplicado em 12/12 (`tests/fixtures/`).
- **Pacote** `terra-treinos`; **atalhos** `iniciar.bat` e `validar.bat` (antes `INICIAR-RPG-TERRA.bat` e `VALIDAR-RPG-TERRA.bat`).
- **A interface não mudou.** Comparação de 38 telas (1440 e 390) do site estático antes e depois:
  - texto (`innerText`): **38/38 idênticos**;
  - pixels: 35/38 idênticos. As 3 diferentes (PIN do treinador a 390; Conquistas a 1440 e a 390) diferem igualmente
    entre duas capturas do site ANTIGO, com os mesmos números (198 e 4.306 pixels): é ruído da captura (cursor
    piscando, animação), não mudança. Depois × repetição do antigo: 37/38 idênticos.
  - Arquivos em `docs/renomeacao/depois/comparacao-pixels-*.txt`.

## O que NÃO foi possível

- **Etapa 3 (identificadores do código)**, **etapa 4 (rotas em português com redirecionamento e 404.html)** e
  **etapa 5 (pastas em `src/`)** não foram feitas. Motivo: o centro do bloco era não perder dado. Gastei a sessão em
  chaves, migração, backup e SQL, que são o que mexe em dado real. Cada uma das três mexe em centenas de arquivos e
  pede sua própria rodada de capturas. Feitas às pressas, viriam sem a mesma verificação. Hoje as rotas continuam as
  mesmas (`?area=`, `?papel=`, `?praticante=`…), então **links antigos seguem funcionando**: conferido por HTTP no site
  novo (200 em `/`, `?papel=guild-master`, `?area=criador-treino`, `?praticante=x`; 404 em caminho inexistente).
- **Nomes dos arquivos de teste** continuam em inglês. Eles acompanham os nomes dos módulos (etapa 3), e
  `CLAUDE.md` e `docs/TESTES-QUE-LEEM-O-CODIGO.md` citam esses nomes.
- **Campos e valores dentro dos documentos** (JSON), IDs, papéis e avatares: não renomeados (`migrarValor` copia byte a
  byte; IDs reais não se renomeiam por regra).
- **Bancos IndexedDB** (`rpg-terra-special-achievements-v1`, `rpg-terra-data-recovery-v1`): mantidos. Renomear exigiria
  copiar imagens entre bancos. Está documentado em `docs/NOMENCLATURA.md`.

## Sobras (busca final por `rpg-terra`, `rpgterra`, `RPG-TERRA`, `RPGTerra` no código)

Todas de propósito, menos as duas últimas:

| Onde | O quê | Por quê |
|---|---|---|
| `app/backup-contract.mjs`, `backup-compatibility.mjs`, `backup-legado.mjs`, `backup-verification.mjs`, `DataSecurityBackup.tsx`, `scripts/import-backup.mjs` | `rpg-terra-backup`, `rpg-terra-encrypted-backup`, `rpg-terra-canonical-json-v1`, `application/vnd.rpg-terra.backup+json`, `.rpgterra` | Contrato de leitura dos backups antigos |
| `app/backup-export.mjs` | prefixo `rpg-terra-` na auditoria | Uma chave antiga desconhecida continua bloqueando o backup |
| `app/cloud-import.mjs`, `app/migracao-navegador.mjs` | `rpg-terra-` | Filtro que impede subir nome antigo; comentário |
| `app/special-achievements.mjs`, `app/backup-restoration.mjs` | bancos IndexedDB | Mantidos (acima) |
| `app/privacy-migrations.mjs`, `app/legacy-achievements-cleanup.mjs` | chaves proibidas antigas | A limpeza de privacidade procura o nome antigo |
| `app/mapa-legado.mjs`, testes, `tests/fixtures/` | nomes antigos | É o próprio mapa e os testes do formato antigo |
| `app/page.tsx`, `app/hooks/use-app-controller.tsx` | identificador `RPGTerraApplication` | **Etapa 3, não feita** |
| `app/backup-verification.mjs` | mensagem "Selecione um arquivo com extensão .rpgterra." | **Texto visível**: a interface não podia mudar. A mensagem só aparece com extensão errada e hoje `.terra` também é aceito. Trocar o texto é decisão do Vinicius. |

O texto "RPG TERRA" na tela (17 ocorrências) não mudou: é interface.

## [CONFIRMAR] — o que conferi no código

- **O código usa a tabela `workout_history_entries`?** Sim: `app/cloud-remote.mjs:41` (leitura e gravação da
  sincronização) e `app/cloud-import.mjs:181` (envio de backup). Por isso os nomes de tabela não mudaram.
- **O banco real aceita `terra-*` hoje?** Não: `app_documents_key_format` aceita só `^rpg-terra-…` (001 aplicado).
  O teste `tests/supabase-terminologia.test.mjs` mostra a recusa antes do 002 e a aceitação depois.

## Dado real × demonstração

- Tudo o que foi testado usou **dado de demonstração**: o backup `docs/renomeacao/backup-antigo-demo.rpgterra` (gerado
  pelo app antigo a partir dos dados de exemplo; senha `senha-teste-demo-2026`), dados sintéticos dos testes e o
  Postgres em memória (PGlite).
- **Nenhum dado real** foi lido, copiado ou alterado. O Supabase real não foi tocado (nenhum SQL, nenhum
  `smoke:nuvem`). O navegador do Ricardo não foi aberto.
- Prova num Chrome de verdade (`docs/renomeacao/depois/migracao-no-chrome.txt`), com as 19 chaves antigas do backup de
  demonstração:
  - 19/19 copiadas e 19/19 antigas intactas;
  - marca gravada e nenhum aviso de bloqueio;
  - a segunda abertura não muda nada;
  - a tela inicial mostra os mesmos 6 praticantes que o site antigo mostrava com os mesmos dados.
- O backup gerado pelo site novo durante a captura tem 19 documentos e as mesmas contagens do backup antigo de
  demonstração (8 praticantes, 14 exercícios, 6 treinos, 8 planos de ciclo, histórico de 3 praticantes), só com nomes novos.

## Riscos que ficam

- **Espaço do navegador**: a migração duplica os dados no `localStorage` (as antigas ficam). Os navegadores dão cerca
  de 5 MB. Se os dados de um computador passarem de mais ou menos metade disso, a cópia falha por falta de espaço:
  aparece o aviso de bloqueio e nada é perdido, mas o app não abre ali até liberar espaço. O tamanho real dos dados do
  Ricardo é [NÃO VERIFICADO]. O aviso de bloqueio fala em "arquivo pré-restauração": é o texto que já existia; mudar é
  decisão de aparência.
- **Aba antiga aberta depois do merge**: o que ela gravar fica nas chaves antigas do navegador e, na nuvem, só no nome
  antigo, se o nome novo já tiver andado. Feche as abas antigas depois do merge.
- Aviso do React sobre chave duplicada "0", visto na captura da etapa 0: é anterior a esta branch.

## Passo manual

1. **Claude do Vinicius, pelo conector do Supabase:** seguir `supabase/LEIA-ME.md` → "Renomeação":
   - conferir a lista de chaves;
   - aplicar o `002_terminologia.sql`;
   - rodar a consulta de conferência (todas `igual = true`, versões iguais).
2. Só então **fazer o merge** do PR `renomeacao-terra`.
3. Ricardo ou Vinicius rodam `npm.cmd run smoke:nuvem` (ele agora usa o documento `terra-teste-nuvem`, que o banco só
   aceita depois do 002).
4. Em cada computador, abrir o site uma vez: a migração é automática. Fechar abas antigas.
5. Se houver atalho na área de trabalho para `INICIAR-RPG-TERRA.bat`, refazer apontando para `iniciar.bat`.

## Parte A — trava da porta 5173 (saída real do teste)

```
1) porta livre: GET http://localhost:5173/ -> 200 | linha do Vite: (sem linha Local)
2) porta ocupada: saída do dev = 1 | mensagem: Error: Port 5173 is already in use
   abriu em outra porta? não
3) nada escutando na 5173 ao fim
```

O teste `tests/porta-local.test.mjs` falhou sem a trava (1 passa, 1 falha) e passou com ela.

## Portões finais (saída real)

```
npm.cmd run typecheck   -> 0
npm.cmd run lint        -> 0 (0 erros, 0 avisos)
npm.cmd run build       -> 0
npm.cmd run build:pages -> 0 (380 arquivos em dist/client)
npm.cmd run test:all    -> tests 1644 | pass 1642 | fail 2 | skipped 0
```

As 2 falhas (`page-title` e `rendered-html`: "worker.fetch is not a function") vêm da ordem dos portões: o
`build:pages` rodou depois do `build` e sobrescreveu `dist/`, e esses dois testes leem o Worker do `build` normal.
Refeito o `npm.cmd run build`, os dois rodaram sozinhos: `tests 4 | pass 3 | fail 0 | skipped 1` (o pulado é o do Pages,
que pede `build:pages`). Na etapa 2 (sem `build:pages` antes), o `test:all` deu 1636 testes, 1634 passam; a única falha
foi do teste do SQL rodando enquanto eu editava o 001, e ela passa sozinha (17/17).

Linha de base (clone limpo da `main`, antes de tudo): 1630 testes, 1627 passam, 2 falhas (teste de navegador frio), 1 pulado.

Motor que rodou: Opus 5.5 · [NÃO VERIFICADO] (pedido: Opus 5.5 · Alto; igual) — suficiente
