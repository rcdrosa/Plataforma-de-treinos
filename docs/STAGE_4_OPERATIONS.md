# Etapa 4 — praticantes, acessos e presença

## Fronteiras de segurança

- `stage4-bootstrap` só aceita uma sessão cujo `auth.user.id` coincide com `MASTER_AUTH_USER_ID`, lido exclusivamente no runtime server-side. O UID não é retornado, auditado ou versionado.
- A criação das identidades de demonstração mantém a mesma sequência fail-closed da Etapa 3: Auth banido e senha aleatória, transação SQL, senha derivada do PIN, ativação SQL e remoção do banimento por último.
- O PIN inicial existe apenas na memória da função para derivar a senha bcrypt do Auth. Não há PIN, hash derivado, e-mail interno ou segredo no navegador, auditoria ou resposta.
- `profile_access_state` é criado por trigger para todo novo Praticante ou Conselheiro e exige a troca da credencial inicial. A alteração passa pela Edge Function `stage4-operations`.
- Presença, correção e status são RPCs `SECURITY DEFINER`, com `search_path` fixo e execução somente por `service_role`. O navegador chama apenas a Edge Function autenticada; a função de conclusão de treino não é exposta ao cliente.

## Bootstrap da demonstração

Com o stack local iniciado e a sessão do Mestre configurado, invoque uma única vez a Edge Function `stage4-bootstrap` usando o token dessa sessão. A operação é idempotente: reutiliza a academia, o Mestre e os aliases já existentes; não retorna credenciais nem e-mails internos.

Ela cria Ricardo Rosa como Mestre, um Conselheiro fictício e dez Praticantes de demonstração. Estados inativo e quarentena preservam dados e revogam o acesso normal. A Forja e a conclusão visual de treino continuam deliberadamente para a Etapa 5; `record_training_completion` é o único ponto server-side preparado para essa integração.

## Operação de presença

O Mestre registra presença para qualquer Praticante da própria academia. O Conselheiro só registra/corrige a própria carteira atual. Um índice parcial bloqueia uma presença padrão repetida no mesmo dia; uma segunda presença exige confirmação explícita e justificativa. Toda mutação manual grava auditoria sem dados de credencial.
