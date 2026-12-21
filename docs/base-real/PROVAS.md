# Provas do item 3 (marcador «base zerada» na nuvem)

Tudo com a nuvem FALSA em memória (`tests/helpers/fake-cloud.mjs`) e dado de demonstração. **Nada contra o Supabase real.**
Arquivo de testes: `tests/epoca-base-nuvem.test.mjs` (22 testes, todos verdes na versão final). Comando: `node --test tests/epoca-base-nuvem.test.mjs`.

## Cenários pedidos (3.6)

| Cenário | Teste |
|---|---|
| (a) navegador com dados antigos + nuvem com época nova e sem documentos → navegador vazio, nuvem vazia, nada enviado, cópia à parte, aviso | «(a) dados antigos + época nova…» |
| (b) navegador novo → só grava a época vista, sem aviso e sem cópia | «(b) navegador novo…» |
| (c) mesma época aberta duas vezes → não faz nada | «(c) mesma época aberta duas vezes…» |
| (d) depois do zerar, cadastrar sobe e outro navegador baixa | «(d) depois do zerar, cadastrar um aluno sobe…» |
| (e) sem época, documento apagado da nuvem é reenviado como hoje | «(e) SEM época…» |
| (f) duas abas abrindo ao mesmo tempo com dados antigos | «(f) duas abas…» e «revisão 2.1» |
| (g) versão antiga (simulada) barrada pelo portão | «(g) versão antiga do app…» (versão do formato 2 → 3) |

Extras: aviso até o «Entendi» e não repete; o app nunca grava o marcador (3 travas); fila pendente esvaziada (offline antes do zerar); edição durante o tratamento entra na cópia; segunda tentativa não perde a cópia anterior; marcador ilegível bloqueia; treino concluído depois do zerar bloqueia sem apagar; sem espaço para a cópia bloqueia sem apagar; conquistas especiais (IndexedDB) com imagens vão para a cópia; chaves novas classificadas «exclude» e a cópia `terra-descartado-<época>-v1` não bloqueia o backup.

## Mutações manuais temporárias (cada regra de risco), desfeitas com `git checkout` (`git diff --stat` vazio depois)

Saída real da rodada feita antes das correções do revisor (22 testes hoje; então eram 16–18):

| Regra mutada | Resultado |
|---|---|
| 3.3b tirar a apagada das chaves locais | **4 falharam** ((a), (f), «sessão aberta», «conquistas especiais») |
| 3.3a tirar a cópia à parte | **5 falharam** ((a), (f), «sessão aberta», «sem espaço», «conquistas especiais») |
| 3.3 não tratar a época na carga | **10 falharam** |
| 3.3 não suspender o envio em sessão aberta (flushNow) | **1 falhou** («época diferente em sessão aberta») |
| 3.3 tratar de novo a mesma época | **1 falhou** («o aviso fica até o Entendi») |
| 3.5 voltar `VERSAO_DADOS_APP` para 2 | **1 falhou** ((g)) |
| 3.1 tirar as travas do marcador (fila, markDirty, pushDocument, restauração) | primeiro passou (16/16) → escrevi o teste «o app não consegue trocar o marcador…» → **1 falhou** com as travas removidas |

Mutantes que ficaram **equivalentes** (honesto): `pending.clear()` e `initialUploadDone: true` do tratamento. Sem eles o comportamento observável é o mesmo, porque (1) as chaves locais já foram apagadas (nada a enviar) e (2) a nuvem zerada sempre contém o marcador, então nunca está «vazia» e o `initialUploadDone` sobe pela regra antiga. Ficam como segunda camada.

## Revisor independente (subagente que não escreveu o código; leu só o diff do item 3)

Achou e **foi corrigido** (com teste novo cada um): perda por gravação durante a espera das conquistas especiais (1.1); cópia das conquistas especiais sobrescrita numa nova tentativa (1.2); nova tentativa não copiava o valor atual (1.3); imagens das conquistas especiais não iam para a cópia (1.4); duas abas no mesmo navegador (2.1: a época tratada agora é por motor, e a aba antiga recarrega base e fila); marcador ilegível caía no comportamento antigo (2.2). Lidos como **procedimento**, não código: zerar numa transação e manter `terra-versao-minima-v1 ≥ 3` (2.3, 2.4: ver `ZERAR-A-BASE.md`, que congela com a versão mínima 99 e termina em 3).
**Não corrigido (registrado):** o «Enviar os dados deste computador» (envio inicial, `envio-nuvem.mjs`) não confere a época; se o tratamento bloquear e alguém usar esse botão, o dado antigo sobe. Custo: baixo (uma checagem no envio inicial).

## Ensaio de ponta a ponta
Os cenários (a)–(h) acima são o ensaio com duas abas, dado antigo e época nova na nuvem falsa, em cópia de dado de demonstração.
