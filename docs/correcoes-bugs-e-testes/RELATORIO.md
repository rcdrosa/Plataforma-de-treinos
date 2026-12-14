# Bloco 5: correções de bugs e testes (14/12/2026)

**NÃO faça o merge: avise no chat para o Claude do Vinicius revisar.**

Branch `bloco-5`, a partir de `999fb04` (main). Feito na nuvem; dado de demonstração só. O Supabase real e o `smoke:nuvem` não foram tocados. O push direto não foi possível desta máquina (403); a entrega é um `git bundle`.

## Números

| | Antes (`999fb04`) | Depois (`bloco-5`) |
|---|---|---|
| `typecheck`, `lint`, `build` | 0 erros | 0 erros |
| `test:all` | 1.135 testes: 1.132 passam, 0 falham, 1 pulado, **2 todo** | 1.158 testes: 1.157 passam, 0 falham, 1 pulado, **0 todo** |
| Tempo do `test:all` | ~7 min | 6 a 7 min (364 a 404 s) |
| `test:rapido` (novo) | n/a | 1.112 testes em 62 s, sem Chrome |
| `npm audit` (hoje) | 16 alertas (1 crítico, 9 altos, 6 moderados) | 8 (0 crítico, 2 altos, 6 moderados); `--omit=dev`: 0 |

O único teste pulado é o do `index.html` gerado do Pages, que só roda depois de `build:pages` (comportamento antigo).

## Itens (um commit por item)

1. **Bug 1, endereço com nome herdado de Object** (`bd64dc2`). `?papel=constructor`, `__proto__`, `toString`… dava `TypeError` em `can()`. Agora `propriaDe`/`temPropria` (só propriedade própria, só chave de texto) em `controle-acesso`, `rotas` e nas leituras por nome de aluno. Antes: 6 falhas; depois: tudo verde. Auditoria completa em `AUDITORIA-MAPA.md`.
2. **Bug 2, perfis de teste sem `role`** (`aeb25a4`). `Teste Inicial` e `Teste Avançado` eram semeados sem `role: "practitioner"` e o XP não era reconciliado. A semente já nasce certa e `seedTestPerfis` completa o `role` de perfil já salvo sem perder campo. O `todo` virou teste ativo.
3. **Bug 3, duplo clique em excluir** (`7c3a355`). Dois `DELETE` (registro e aluno). Trava síncrona com `useRef` nos dois pontos; um clique duplo agora envia um só. Sem mudança visual.
4. **Bug 4, conclusão do treino antes da hidratação** (`a7c08cb`). Decisão com evidência: com a leitura do histórico atrasada 6 s o app dava `+6.900 XP` em vez de `+5.400` (conquistas antigas contadas como novas). Era defeito do app, não só do teste. Agora `completeTreino` espera a absorção silenciosa (máx. 15 s) e chama a própria versão mais recente. Em produção com a nuvem ligada a leitura é instantânea (`historicoTreinosApi` responde vazio), então o efeito real era no modo local com D1.
5. **Parte 2, teclado do PIN** (`d2b5687`). `tests/navegador-pin-teclado.test.mjs`, teclas e colar reais, PIN do perfil e do Mestre. 8 defeitos colocados de propósito: 7 detectados, 1 equivalente (`PROVAS.md`).
6. **Parte 3** (`0162e7c`, `58b3347`). Celebração espera condições (nada de pausa fixa) e limites de 60 a 120 s; scripts `test:rapido`/`test:navegador` (divisão automática; `test:all` e CI intactos); 5 testes tautológicos agora exercitam o código; varredura por testes sem asserção: nenhum vazio restante (os 12 marcados pelo detector delegam a asserção a funções auxiliares).
7. **Parte 4, DELETE do histórico** (`4c16cae`). Handler extraído sem mudar comportamento para `worker/api-historico.ts`; 8 testes contra SQLite real em memória (`node:sqlite`, sem dependência nova): apaga só o id pedido; id inexistente não apaga nada (responde 200); vazio, ausente, `%`, `_`, aspas e `OR 1=1` não apagam mais que o id literal; o id vai como parâmetro SQL; método inesperado dá 405. Não achei defeito.
8. **Dependências compatíveis** (`9942ae3`, `b1fc247`, `7b28807`), um commit cada, com `typecheck`, `lint`, `build` e `test:all` verdes: React/react-dom/react-server-dom-webpack 19.2.9 (corrige o alerta **crítico** de execução remota em Server Components), Vite 8.4.3, `@cloudflare/vite-plugin` 1.72.2 + wrangler 4.173.1. `allowScripts` ajustado para os `workerd` novos; `npm ci` limpo testado em pasta nova.
9. **Documentação** (`0ab103f`, `32bc1b9`): `CLAUDE.md` (comandos novos; regras 9 e 10), `docs/TESTES-QUE-LEEM-O-CODIGO.md`, nota em `docs/limpeza-testes/RELATORIO.md`, `PROVAS.md`, `ESTABILIDADE.md`, `AUDITORIA-MAPA.md`.

## Estabilidade (detalhe em `ESTABILIDADE.md`)

Celebração: 15/15 isoladas, 5/5 dentro de `test:navegador`, 15/15 com 3 cópias ao mesmo tempo. A sobrecarga forte do dia 13 não foi reproduzida (carga daqui foi moderada).

## Decisões que tomei sozinho

- Trava de DELETE por `useRef`, não por desabilitar o botão (sem mudança visual).
- Conclusão espera no máximo 15 s pela hidratação e depois segue como antes (nunca trava o aluno).
- Handler do worker extraído para arquivo próprio para poder ser testado sem subir servidor.
- No lockfile editei só as entradas atualizadas e restaurei os campos `libc` que o npm local apagava (com eles fora, o `npm ci` do CI poderia baixar binários musl à toa).
- Ao atualizar o wrangler, troquei os `workerd` aprovados em `allowScripts` e tirei entradas que não existem mais.

## Achados abertos (decisão de produto, não corrigidos)

| Achado | Estado confirmado | Recomendação | Custo |
|---|---|---|---|
| Fila de conflitos cresce sem tela de recuperação | `queue.conflicts` é gravada, nenhuma tela lê `savedConflicts` | Tela simples "versões guardadas" para o administrador, com restaurar/descartar | médio (tela nova + testes); até lá, limitar a fila |
| Edição depois de um conflito só sobe após recarregar | `sincronizacao-nuvem.mjs:277` descarta o pendente da chave em conflito | Botão "Recarregar" no aviso de sincronização (já listado como fora do lote) | pequeno |
| F5 dentro do aluno pede o PIN de novo | igual ao site antigo | Manter (segurança em aparelho compartilhado) ou guardar a sessão por aba | decisão do Vinicius |
| Aluno chamado `__proto__` não grava como esperado | só nas escritas por nome (`next[name] = …`) | Recusar nomes reservados em `validateCadastroAluno` | pequeno, mexe em validação visível |
| `base.history[id]` na sincronização | chave vem da nuvem | Trocar por `propriaDe` num lote futuro | pequeno |
| 8 alertas do `npm audit` restantes | só com versão maior: `drizzle-kit` 0.18 e `vinext` 1.4.9 | `vinext` 0.0.50 → 1.x muda o motor do site: lote próprio, com revisão completa; `drizzle-kit` é ferramenta de geração de esquema (não vai ao site) | alto para `vinext`, baixo para `drizzle-kit` |

## O que NÃO foi possível

- Push na `main` ou em branch remota (403): por isso o `git bundle`.
- Reproduzir a sobrecarga pesada de 13/12.
- `smoke:nuvem` e Supabase real (de propósito).
- Testar no Windows: os testes de navegador rodaram no Linux (Chrome em `/usr/bin/google-chrome`).

## Real × demonstração

Toda a suíte usa só dado de demonstração. Nada do Supabase real nem do banco do Ricardo foi lido ou gravado.

```
data,codigo,projeto,classe,pedido,rodou,potencia_vista,veredito
2026-12-14,M-20261214-03,Plataforma de treinos,sessao-longa-alto,Opus 5.5 · Alto,Sonnet 5.5,NÃO VERIFICADO,a avaliar pelo Claude do Vinicius
```

Motor que rodou: Sonnet 5.5 (claude-sonnet-5-5) · potência [NÃO VERIFICADO] (pedido: Opus 5.5 · Alto; diferente) — executado na nuvem a pedido do coordenador; código de calibração M-20261214-03, classe sessao-longa-alto.
