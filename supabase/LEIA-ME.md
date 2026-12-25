# Supabase do RPG TERRA

Esta pasta guarda o **esquema do banco** que o app usa na nuvem (Supabase).

- `migrations/001_esquema.sql` (antes `001_schema.sql`, mesmo conteúdo) cria as tabelas, as regras de segurança (RLS), as views de leitura e o espaço privado das imagens das conquistas especiais.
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

## Renomeação: `migrations/002_terminologia.sql` — JÁ APLICADO (não aplicar de novo)

O 002 **já foi aplicado no Supabase real** em 13/12/2026, como migration `terra_terminologia_v2` (conferido pelo
Claude do Vinicius). **Não rode este SQL de novo** e não o altere: ele é o registro do que está no banco.

O que ele fez: o banco passou a aceitar os nomes novos (`terra-*`, em português), cada documento `rpg-terra-*` (e as
30 versões anteriores) foi copiado para o nome novo com a mesma versão, e um espelho de transição repete no nome novo
o que o site antigo ainda gravar. Depois do merge, cada computador migra os próprios dados ao abrir o site (copia, não
apaga).

Para conferir (só leitura, pelo conector): a consulta comentada no fim do arquivo. Para cada chave antiga, a coluna
`igual` deve dar `true` e `versao_nova` deve ser igual a `versao_antiga`.

O que o 002 NÃO faz: não apaga linha nenhuma, não muda tabelas, colunas, RLS nem permissões, não mexe no histórico
de treinos (`workout_history_entries`) nem nas imagens. As linhas antigas `rpg-terra-*` ficam guardadas.

Testado só em Postgres em memória (`tests/terminologia-supabase.test.mjs`), partindo do esquema exatamente como foi
aplicado em 12/12/2026 (`tests/fixtures/supabase-001-aplicado-2026-12-12.sql`).

O espelho de transição (gatilho `espelhar_chave_legado_trg`) pode ficar ligado: depois que nenhuma aba antiga estiver
aberta ele não tem o que fazer. Desligá-lo é uma decisão futura, com SQL próprio.

## Jogo Kids: `migrations/005_kids.sql` — aplicada no Supabase real em 20/12/2026 e conferida

Criado para o Jogo Kids (Temporada 1). **Aplicada no Supabase real em 20/12/2026 e conferida** (não rodar de novo:
é idempotente, mas não há motivo). Os arquivos do jogo **já foram enviados** ao depósito `kids` (pasta `v1/`) com
`kids:enviar`. Para trocar um arquivo depois: no Windows com o projeto no Drive,
`node scripts/local.mjs kids:enviar "<pasta arquivos-do-jogo>"` (fora do Drive: `npm.cmd run kids:enviar -- "<pasta>"`).

| Parte | Para que serve | Quem pode |
|---|---|---|
| bucket `kids` (privado, 20 MB por arquivo, png/webp/jpeg/mp3) | Arte e músicas do jogo, na pasta `v1/` | A equipe lê, envia e substitui. Ninguém apaga pelo app. Quem não fez login não vê nada. |
| `kids_praticantes` | As crianças: só nome ou apelido e o bichinho (LGPD) | A equipe lê e cadastra. Não edita nem apaga. |
| `kids_treinos` | Os treinos do Ricardo (itens, névoa) | A equipe lê, cria e edita. Não apaga. |
| `kids_sessoes` | Cada jogo terminado (missão, tempos, baús, monstros, figurinha, eventos) | A equipe lê e grava uma vez. Não edita nem apaga. O resumo da criança é somado daqui. |

Sem DROP e idempotente: pode rodar de novo sem mudar nada. Testado só em Postgres em memória
(`tests/kids-supabase.test.mjs`), partindo do 001 como foi aplicado + 002 + 003 + 004.
Para conferir depois de aplicar: as consultas comentadas no fim do arquivo.

## Planeta Terrinha: `migrations/006_kids_admin.sql` — APLICADO

Administração do Planeta Terrinha (o jogo Kids). **APLICADO NO SUPABASE REAL e conferido em 22/12/2026 (tabelas, RLS e
permissões). Não rodar de novo e não alterar:** o arquivo é o registro do que está no banco. O passo 19 (permissões, o
mesmo que o 005 tem) foi escrito depois, só para registrar o que o banco real já tem (anon sem nenhuma permissão nas
tabelas `kids_*`, a equipe sem delete) e proteger quem criar o banco do zero. Num banco sem o 006, o site mostra na
administração a faixa "Falta aplicar a atualização 006 do banco" e as partes novas ficam desligadas.

| Parte | Para que serve | Quem pode |
|---|---|---|
| `kids_exercicios` (nova) | A biblioteca de exercícios Kids: nome (1 a 40 letras, sem repetir) e medida (repetições ou segundos); "aposentar" tira da escolha sem apagar | A equipe lê, cria e edita. Ninguém apaga. |
| `kids_treinos.arquivado` (coluna nova) | "Excluir" um treino = arquivar | A equipe edita. |
| `kids_filas` (nova) | A fila de treinos de cada criança (`itens` = [{ id, treino_id }]) e a `versao` (gravação só se ninguém gravou antes) | A equipe lê, cria e edita. Ninguém apaga. |
| `kids_sessoes.resultado` e `.fila_item_id` (colunas novas) | Concluída ou abandonada, e o item da fila que a sessão jogou (a fila anda quando o item tem uma sessão concluída) | A equipe grava uma vez. |
| `kids_partidas_salvas` (nova) | A partida salva de cada criança ("Continuar mais tarde"); descartar = `estado` null | A equipe lê, cria e edita. Ninguém apaga. |
| semente | Os nomes de exercício dos treinos antigos viram exercícios Kids (em repetições), sem duplicar | — |

Só comandos que não destroem: o único `revoke` (passo 19) só tira permissão; nada apaga dado (nenhum drop, delete,
truncate nem rename). RLS ligada em todas as tabelas novas, políticas só para quem fez login e está em `team_members`;
nada para `anon`. Testado antes em Postgres em memória
(`tests/kids-supabase-006.test.mjs`), partindo do 001 como foi aplicado + 002 + 003 + 004 + 005, rodado duas vezes.


## Planeta Terrinha: `migrations/007_kids_arquivar_excluir.sql` — APLICADO

Arquivar criança e "Excluir de vez" (criança arquivada; exercício aposentado fora de treino ativo). **Aplicado no
Supabase real em 24/12/2026 (passos 1 a 7) e conferido. Não rodar de novo e não alterar.** Testado em
`tests/kids-supabase-007.test.mjs`.

## Planeta Terrinha: `migrations/008_kids_blocos.sql` — NÃO APLICADO

Treino em blocos de séries (relato de 23/12/2026 02:26): os exercícios passam a ficar DENTRO de cada bloco
(`kids_treinos.itens[].exercicios`). O 008 troca só o corpo da função `kids_excluir_exercicio` para recusar também o
exercício que está dentro de um bloco de treino não arquivado (pelo id ou pelo nome). **Não apaga nada ao aplicar**;
nenhuma tabela, coluna ou política muda. Sem o 008 no banco, o app continua recusando sozinho (ele confere os blocos
antes de chamar a função); o 008 põe a mesma regra no banco. Testado em `tests/kids-supabase-008.test.mjs` (001
aplicado + 002…007, rodado duas vezes). Quem aplica é o Claude do Vinicius, depois da revisão.
