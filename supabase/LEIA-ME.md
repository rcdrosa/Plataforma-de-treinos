# Supabase do RPG TERRA

Esta pasta guarda o **esquema do banco** que o app usa na nuvem (Supabase).

- `001_schema.sql` cria as tabelas, as regras de segurança (RLS), as views de leitura e o espaço privado das imagens das conquistas especiais.
- **Este esquema já foi aplicado** no projeto do Ricardo ("rcdrosa's Project", ref `wcglsitykeiuuzztokst`) em 12/12/2026, como a migration `terra_cloud_storage_v1`. Não é preciso rodar de novo.
- O arquivo serve como documentação e para reconstruir o banco um dia. Ele é **idempotente**: pode rodar mais de uma vez sem duplicar nada (usa `if not exists`, `create or replace` e `drop ... if exists`).

## O que tem no banco (resumo)

| Parte | Para que serve |
|---|---|
| `team_members` | Quem pode entrar. Só quem está aqui lê ou grava qualquer coisa. |
| `app_documents` | Uma linha por chave `rpg-terra-*` que o app guardava só no navegador. Tem número de versão: se duas pessoas salvarem ao mesmo tempo, a segunda recebe "conflito" em vez de apagar o trabalho da primeira. |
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
