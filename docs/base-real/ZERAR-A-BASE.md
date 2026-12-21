# Como zerar a base da nuvem (procedimento do administrador do sistema)

Quem executa: o Vinicius, depois do merge do lote `modo-base-real`, pelo conector do Supabase. **O app nunca faz isto**: ele só LÊ o marcador.

## O que existe

- Documento novo na tabela `public.app_documents`: chave **`terra-base-zerada-v1`**, valor:

  ```json
  {"epoca": "zerada-2026-12-22", "zeradoEm": "2026-12-22T15:00:00.000Z"}
  ```

  - `epoca`: texto curto, **diferente a cada zerada** (data serve bem). Só letras, números, ponto e hífen.
  - `zeradoEm`: data/hora ISO (UTC) do momento em que você zerou. A tela mostra só o dia (22/12/2026).
  - Sem este documento = nenhuma época (o app se comporta como antes: documento que sumiu da nuvem é reenviado pelo navegador que ainda tem cópia).
- Cada navegador guarda a última época que já tratou em `terra-base-epoca-vista-v1` (só dele).
- Versão mínima do site: este lote sobe a versão do formato de dados de **2 para 3** (`terra-versao-minima-v1`).

## Ordem recomendada (mais segura que "época primeiro" ou "dados primeiro")

Os dois modos simples têm falha:

- **Época antes dos dados**: um navegador que abrir no meio adota a época e baixa os dados ANTIGOS da nuvem como se fossem a verdade; quando você apagar depois, o motor dele ainda conhece esses documentos e, na abertura seguinte, os **reenvia** (ressuscitam).
- **Dados antes da época**: um navegador que abrir no meio vê a nuvem vazia e reenvia tudo o que tem (ressuscita antes de existir marcador).

Por isso a ordem é **congelar → apagar e marcar → descongelar**, usando a versão mínima como trava (ela já existe: F2). Enquanto a trava está ligada, TODO navegador aberto ou que abrir fica "desatualizado" e não envia nem recebe nada.

Pré-requisitos (uma vez, antes de começar):

1. O PR `modo-base-real` está mergeado e o site novo (versão de dados 3) já está publicado no GitHub Pages.
2. Peça a todos (Ricardo, treinadores) que **fechem o app** ou, melhor, avise que ele vai ficar parado por alguns minutos. Quem ficar com o site aberto só vai ver "Esta versão do site está desatualizada. Feche e abra de novo." — sem perder nada.
3. Faça um **backup** pelo próprio app (Segurança dos dados) se quiser guardar uma cópia do estado atual. Os dados de teste não precisam, mas o backup é grátis.

Passos (cada um é uma instrução SQL; execute **uma de cada vez** e confira o resultado antes de seguir):

```sql
-- 1. CONGELAR: versão mínima 99 (nenhum app consegue enviar nem receber)
update public.app_documents
   set value = '{"versao": 99}'::jsonb, version = version + 1
 where key = 'terra-versao-minima-v1';
-- (se o documento ainda não existir: insert into public.app_documents (key, value) values ('terra-versao-minima-v1', '{"versao": 99}'::jsonb);)

-- 2. APAGAR E MARCAR (tudo junto, na mesma transação)
begin;
  delete from public.app_documents
   where key not in ('terra-versao-minima-v1', 'terra-base-zerada-v1');
  delete from public.workout_history_entries;
  insert into public.app_documents (key, value)
  values ('terra-base-zerada-v1', '{"epoca": "zerada-2026-12-22", "zeradoEm": "2026-12-22T15:00:00.000Z"}'::jsonb)
  on conflict (key) do update
     set value = excluded.value, version = public.app_documents.version + 1;
commit;

-- 3. CONFERIR antes de descongelar (deve devolver só 2 linhas: versão mínima e marcador; e 0 no histórico)
select key, version from public.app_documents order by key;
select count(*) from public.workout_history_entries;

-- 4. DESCONGELAR: volta a versão mínima para 3
update public.app_documents
   set value = '{"versao": 3}'::jsonb, version = version + 1
 where key = 'terra-versao-minima-v1';
```

Observações:

- O passo 2 não mexe nas tabelas do Jogo Kids (`kids_*`), em `terra_relatos_erro` nem em `team_members` (login da equipe). Elas são decisão à parte.
- `public.app_document_versions` guarda **cópias das 30 versões anteriores de cada documento** (inclusive dados pessoais antigos). O passo 2 NÃO as apaga. Se a intenção é apagar tudo mesmo, acrescente, dentro da mesma transação: `delete from public.app_document_versions;`. (Decisão sua: depois de apagar, não há como desfazer pelo app.)
- Imagens de conquistas especiais ficam no depósito `special-achievements`; os documentos que as descrevem saem no passo 2. Apague os objetos pelo painel do Supabase se quiser (opcional).
- Se algo der errado no passo 2, a transação desfaz tudo (nada fica pela metade). Se der errado depois, **não descongele**: a trava continua protegendo.

## O que acontece em cada navegador depois do passo 4

| Situação do navegador | O que o app faz |
|---|---|
| Tem dados antigos (alunos, treinos…) e nunca viu esta época | Guarda uma cópia em `terra-descartado-<época>-v1` (só neste navegador, nunca sobe), apaga as chaves sincronizadas locais e as filas de envio, grava a época vista, lê a nuvem (vazia) como verdade e mostra **uma vez** (até o botão "Entendi"): «A base de dados foi zerada em 22/12/2026. Os dados antigos deste aparelho foram guardados à parte e não voltam para a nuvem.» Nada do que estava ali é enviado. |
| Navegador novo / sem nenhum dado | Só grava a época vista. Sem aviso. |
| Já tratou esta época | Não faz nada. Cadastrar um aluno sobe normalmente e outros navegadores baixam. |
| Estava aberto durante o procedimento | Fica "desatualizado" (trava) e, ao recarregar depois do passo 4, trata a época como acima. |
| Tem **treino concluído depois** do `zeradoEm` (só uma versão antiga editando) | **Não apaga nada e não envia nada.** Mostra o aviso «Este computador tem treinos concluídos depois de a base ser zerada…» e fica sem sincronizar até você resolver. |
| Não conseguiu guardar a cópia (sem espaço) | Não apaga nada e não envia nada; avisa. Libere espaço (ou use outro navegador) e recarregue. |
| Versão antiga do app (que não conhece o marcador) | Barrada pela versão mínima 3: "Esta versão do site está desatualizada. Feche e abra de novo." |

O que a versão mínima **cobre**: qualquer aba ou computador com o site da versão de dados 2 (a do lote regras-ricardo-lgpd, que já conhece a trava) para de enviar e receber assim que vê a versão 3 na nuvem (ao abrir, ao enviar ou na atualização de ~30 s). **Não cobre**: versões publicadas ANTES da trava (não sabem dela) — ninguém deveria ter uma; e nada impede um navegador de, sem internet, continuar editando localmente até voltar a conectar (ao voltar, é barrado).

## Se um navegador ficar com dado antigo

1. Primeiro, **não apague nada à mão**. Os dados antigos estão em `terra-descartado-<época>-v1` (se o tratamento rodou) ou ainda nas chaves normais (se o tratamento não rodou).
2. Abra o app nesse navegador com a nuvem ligada e internet. Se aparecer o aviso da base zerada, clique em "Entendi": acabou.
3. Se o aviso de "treinos concluídos depois de a base ser zerada" aparecer: esse navegador tem treino real feito depois do zerar. Exporte o backup dele (Segurança dos dados), depois decida se esses treinos devem existir (recadastre o aluno e os registros) ou não. Só depois de decidir, apague as chaves do navegador (limpar dados do site) e abra de novo.
4. Se o navegador mostrar o app antigo ("desatualizado"), force a atualização: Ctrl+F5 e abra de novo.
5. Para recuperar algo da cópia à parte: no console do navegador, `JSON.parse(localStorage.getItem("terra-descartado-<época>-v1"))`; as chaves e os valores estão em `.documents`.

## Como foi testado

Provas (testes com a nuvem falsa, mutações e revisão independente) em `docs/base-real/PROVAS.md`. **Nada foi testado contra o Supabase real.**
