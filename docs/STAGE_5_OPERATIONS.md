# Etapa 5 — Forja, prescrição e execução

## Contratos de segurança

O Grimório, modelos, blocos, rotinas, atribuições e execuções são tabelas RLS-protegidas. Escritas passam pela Edge Function `stage5-operations` e por RPCs que revalidam identidade, papel, academia, carteira e status ativo.

Uma atribuição guarda `prescription_snapshot` server-side. Para rotinas, o snapshot contém todos os itens e o snapshot de cada modelo na ordem configurada. Alterações posteriores no modelo não modificam a atribuição.

Ao iniciar, a execução copia somente o snapshot da atribuição. O praticante conclui blocos e pode informar uma observação geral; não há registro individual de carga, repetições ou resultados nesta etapa. O encerramento aceita treino parcial, grava somente blocos concluídos e avança a posição da rotina em loop.

O encerramento bloqueia a execução, cria ou vincula a presença do dia e grava auditoria na mesma transação. Presença manual existente é reutilizada, nunca duplicada. Uma execução aberta não pode ser retomada automaticamente; depois do encerramento o próximo item da rotina pode ser iniciado.

Forja e atribuição são autorizadas para o Mestre em toda a academia e para o Conselheiro somente na carteira atual. Praticantes inativos ou em quarentena não podem receber nem executar treinos.

## Escopo preservado

Gerador automático, IA, ranking, XP completo, tonelagem e execução individual por exercício permanecem fora desta etapa.
