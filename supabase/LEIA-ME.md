# Supabase do RPG TERRA

Esta pasta guarda o **esquema do banco** que o app usa na nuvem (Supabase).

- `001_schema.sql` cria as tabelas, as regras de segurança (RLS), as views de leitura e o espaço privado das imagens das conquistas especiais.
- **Este esquema já foi aplicado** no projeto do Ricardo ("rcdrosa's Project", ref `wcglsitykeiuuzztokst`) em 12/12/2026, como a migration `terra_cloud_storage_v1`. Não é preciso rodar de novo.
- O arquivo serve como documentação e para reconstruir o banco um dia. Ele é **idempotente**: pode rodar mais de uma vez sem duplicar nada (usa `if not exists`, `create or replace` e `drop ... if exists`).

## O que tem no banco (resumo)

| Parte | Para que serve |
|---|---|
| `team_members` | Quem pode entrar. Só quem está aqui lê ou grava qualquer coisa. |
| `app_documents` | Uma linha por chave `terra-*` (antes `rpg-terra-*`) que o app guardava só no navegador. Tem número de versão: se duas pessoas salvarem ao mesmo tempo, a segunda recebe "conflito" em vez de apagar o trabalho da primeira. |
| `app_document_versions` | As 30 versões anteriores de cada documento (para desfazer). |
| `workout_history_entries` | Uma linha por treino concluído. Remover marca `deleted_at`, não apaga. |
| `v_practitioners`, `v_exercises`, `v_workouts`, `v_exercise_loads`, `v_attendance` | Leitura fácil em SQL (o PIN nunca aparece). |
| bucket `special-achievements` | Imagens das conquistas especiais (privado). |

## Dar acesso a mais uma pessoa

1. No painel do Supabase: **Authentication > Users > Add user**, crie o usuário (e-mail e senha).
2. Em **SQL Editor**, rode:

   ```sql
   select public.add_team_member('email@exemplo.com', 'rótulo');
   ```

   Deve responder `ok: email@exemplo.com agora pode entrar.`

Para tirar o acesso, apague a linha da pessoa em `team_members` (ou o usuário em Authentication > Users).

## Segurança

- O site usa só a **chave publicável** (pública por desenho). Ela não dá acesso a nada sozinha: o RLS só libera quem fez login **e** está em `team_members`.
- Nunca coloque a chave `service_role` no site, no repositório ou em variáveis do GitHub.

## Renomeação: aplicar o `migrations/002_terminologia.sql` (ANTES do merge da branch `renomeacao-terra`)

O app novo grava os documentos com nomes novos (`terra-*`, em português). Hoje o banco real só aceita `rpg-terra-*`.
Sem o 002, o app novo não consegue gravar na nuvem e não acha os dados já guardados lá. Por isso:
**primeiro o SQL, depois o merge.**

Quem aplica é o Claude do Vinicius, pelo conector do Supabase. Ninguém roda isto pelo Claude Code.

1. **Conferir o estado antes** (só leitura):
   ```sql
   select key, version from public.app_documents order by key;
   ```
   Guarde a lista. Ela deve ter só chaves `rpg-terra-*` e `special-achievements/*`.
2. **Aplicar** o arquivo `supabase/migrations/002_terminologia.sql` inteiro, como migration `terra_terminologia_v2`.
   Ele roda numa transação só (`begin` … `commit`) e pode ser aplicado de novo sem duplicar nada.
3. **Conferir depois** (só leitura): rode a consulta comentada no fim do arquivo. Para cada chave antiga que existia,
   a coluna `igual` deve dar `true` e `versao_nova` deve ser igual a `versao_antiga`. Nenhuma linha antiga some.
4. **Só então** fazer o merge do PR. O site no ar continua funcionando durante todo o processo: até o merge, cada
   gravação do site antigo é repetida no nome novo (espelho de transição).
5. **Depois do merge**, cada computador migra os próprios dados ao abrir o site (copia, não apaga).

O que o 002 NÃO faz: não apaga linha nenhuma, não muda tabelas, colunas, RLS nem permissões, não mexe no histórico
de treinos (`workout_history_entries`) nem nas imagens. As linhas antigas `rpg-terra-*` ficam guardadas.

Testado só em Postgres em memória (`tests/supabase-terminologia.test.mjs`), partindo do esquema exatamente como foi
aplicado em 12/12/2026 (`tests/fixtures/supabase-001-aplicado-2026-12-12.sql`).

O espelho de transição (gatilho `espelhar_chave_legado_trg`) pode ficar ligado: depois que nenhuma aba antiga estiver
aberta ele não tem o que fazer. Desligá-lo é uma decisão futura, com SQL próprio.
