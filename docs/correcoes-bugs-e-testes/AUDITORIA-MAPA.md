# Auditoria de `mapa[valor]` (Bug 1)

O defeito: ler uma tabela (objeto) com uma chave que vem de fora devolve também o que todo objeto herda (`constructor`, `toString`, `__proto__`…). Nova regra: `propriaDe(mapa, chave)` / `temPropria` (`src/compartilhado/utilitarios/propriedade-propria.mjs`), que só aceita chave de texto que seja propriedade do próprio objeto.

| Local | Chave vem de | Situação |
|---|---|---|
| `controle-acesso.mjs` `can()` e `allowedAbaTreinador` | endereço, sessão (papel e aba) | **corrigido** (`propriaDe`) |
| `rotas.mjs` abas do aluno e do treinador, nível | endereço | **corrigido** |
| `use-app-controller.tsx` leituras por nome de aluno (planos, frequência, histórico) | nome do aluno | **corrigido** |
| `mapa-legado.mjs`, `restauracao-backup.mjs` (`replaceIncluded`) | arquivo de backup | já seguro (`Object.hasOwn`) |
| `session[key]`, `current[type]`, filtros `type`, `exercicioFilterOptions[type]` | constantes internas | seguro (chave nunca vem de fora) |
| `BACKUP_STORAGE_CATALOGO[key]` (`exportacao-backup.mjs`) | chaves do próprio `localStorage`, já filtradas pelo prefixo `terra-` | seguro (prefixo impede `constructor`) |
| `base.docs[key]` (sincronização) | banco, com regex `terra-*` | seguro |
| `base.history[id]` (sincronização) | id de registro de histórico | **risco baixo, registrado**: id vem do banco/nuvem; não corrigido (fora da lista) |
| Escritas por nome de aluno (`next[name] = …`, `delete next[name]`) | nome digitado ao cadastrar | **achado aberto**: um aluno chamado `__proto__` não grava como esperado. Recomendação: recusar nomes reservados em `validateCadastroAluno` (decisão de produto: mexe em validação visível). Custo: pequeno. |
| Papel desconhecido em `/treinador` (ex.: `?papel=hasOwnProperty&area=treinador`) | endereço | **comportamento antigo registrado**: mostra tela mínima só com "Fechar aba". Não é falha de segurança; o teste de navegador confere que é idêntico a um papel inventado. |
