# Provas: o teste falha antes e passa depois

Tudo abaixo foi rodado no Linux (Chrome em `/usr/bin/google-chrome`), com dado de demonstração. Nenhum dado real, nenhum Supabase real.

## 1. Bugs: vermelho antes da correção, verde depois

| Bug | Teste | Antes (sem a correção em `src/`) | Depois |
|---|---|---|---|
| 1. `?papel=constructor`, `__proto__`, `toString`… derrubava a tela com `TypeError` | `tests/matriz-permissoes.test.mjs` (3 testes novos + o `todo` ativado), `tests/rotas.test.mjs` (3 novos), `tests/navegador-enderecos-forjados.test.mjs`, `tests/propriedade-propria.test.mjs` | 6 falhas: matriz #7 `TypeError`, matriz #9, rotas #34 a #36, navegador "RUNTIME ERROR" | matriz + rotas: 35 passam, 0 falham; navegador ok |
| 2. Perfis de teste semeados sem `role` não recebiam XP (`profile-missing`) | `tests/perfis-teste.test.mjs`: o `todo` virou teste ativo, mais 2 novos | 3 falhas (o teste de XP, "nascem como praticantes", "já salvo sem role ganha role") | 20 passam, 0 falham, 0 todo |
| 3. Duplo clique em excluir mandava 2 `DELETE` | `tests/navegador-treinos.test.mjs` F6 (remover aluno) e `tests/navegador-acesso-alunos.test.mjs` F2 (excluir registro), agora com dois cliques no mesmo instante | `expected: 1, actual: 2` nos dois | 1 `DELETE` nos dois |
| 4. Com o histórico remoto lento, a conclusão do treino contava conquistas antigas como novas | `tests/navegador-celebracao-treino.test.mjs`, cenário novo "três conquistas com histórico remoto lento" (leitura do histórico atrasada 6 s) | `+6.900 XP` (esperado `+5.400`) | 6 de 6 cenários passam; `+5.400` |

Bug 4: o app deixava concluir o treino enquanto o histórico ainda carregava, e a absorção silenciosa das conquistas antigas só roda depois que ele carrega. Agora `completeTreino` espera essa absorção (no máximo 15 s, depois segue como antes) e chama a versão mais recente de si mesmo. Não há mudança de tela nem de texto.

## 2. PIN: o teste enxerga quebras de verdade (`tests/navegador-pin-teclado.test.mjs`)

Cada linha: um defeito colocado de propósito, o teste rodado, o arquivo restaurado depois.

| Defeito colocado | Resultado |
|---|---|
| Seta para a esquerda andando para a direita | FALHOU ("seta para a esquerda") nos dois testes |
| Colar aceita qualquer texto de 4 caracteres | FALHOU ("colar "12" é ignorado") |
| Sem foco no primeiro campo depois do erro | FALHOU no PIN do Mestre ("depois do erro o foco volta…") |
| Sem foco inicial | FALHOU ("abre com o foco") |
| Backspace não move o foco | FALHOU ("e o foco vai para ele") |
| Digitar não avança o foco | FALHOU nos dois testes |
| PIN do Mestre sem a trava de envio duplo (`administradorPinSubmittingRef`) | FALHOU ("colar duas vezes no mesmo instante conta uma tentativa só") |
| Enter envia mesmo com PIN incompleto (`PinFields`) | **NÃO falhou** (mutante equivalente, abaixo) |

O último não é furo do teste: `submitPerfilPin` e `enterAssistidoMode` já recusam PIN com menos de 4 dígitos, então a guarda de `PinFields` é redundante e o comportamento visível é o mesmo. O teste confere o que o usuário vê (Enter com PIN incompleto não envia, nem erro aparece, nem tentativa é contada).

## 3. DELETE do histórico contra SQLite de verdade (`tests/api-historico-treinos.test.mjs`)

| Defeito colocado | Resultado |
|---|---|
| `DELETE` sem `WHERE` (apaga tudo) | 5 testes FALHARAM |
| Sem a recusa de id vazio (400) | FALHOU ("sem id, vazio ou só espaços") |
| Sem o 405 para método inesperado (rodado de novo, isolado, depois do commit) | FALHOU só o teste do 405 |
| `WHERE` pelo nome do aluno em vez do id | 7 testes FALHARAM |
