# Como rodar o ensaio geral (Firefox de verdade e Chrome)

O ensaio anda pelas telas do site com o mouse, nos dois navegadores, contra uma nuvem falsa local e dados de demonstração. Ele fica em `tests/ensaio/` e **não faz parte da suíte** (os nomes terminam em `.ensaio.mjs`), porque precisa de um programa que não é dependência do projeto.

## Preparar (uma vez por computador)

1. `node scripts/local.mjs typecheck` (cria a cópia de trabalho com as dependências).
2. Na cópia, `%LOCALAPPDATA%\PlataformaTerra\trabalho`: `npm install --no-save playwright-core@1.66.1`. O `--no-save` não mexe no `package.json`.
3. `npx playwright-core install firefox`. O Firefox vai para `%LOCALAPPDATA%\ms-playwright`. O Chrome usado é o que já está instalado.

Quando o `package-lock.json` muda, a cópia reinstala tudo e o passo 2 precisa ser repetido.

## Rodar

Um de cada vez, com `TERRA_SEM_WORKERD=1`:

| Arquivo | O que anda | Tempo |
|---|---|---|
| `plataforma.ensaio.mjs` | cadastrar, listas, prescrever, concluir, conquistas, trocar de navegador, excluir registro, sair da conta, treino pela metade, alterações guardadas | ~3 min |
| `abas.ensaio.mjs` | 3 abas por 10 minutos em cada navegador e 3 minutos parado (`ENSAIO_MINUTOS` muda os 10) | ~15 min |
| `troca.ensaio.mjs` | os dois navegadores concluindo treinos da mesma aluna, sem recarregar (`ENSAIO_VOLTAS`) | ~3 min |
| `papeis.ensaio.mjs` | administrador, treinador e aluno; fim da prescrição; botões de sair; fechar a aba | ~3 min |
| `planeta.ensaio.mjs` | uma partida inteira do Planeta Terrinha | ~4 min |
| `escolhas.ensaio.mjs` e `escolhas-bau.ensaio.mjs` | as escolhas de tela de 01/01/2027: duas confirmações, faixa, blocos marcados, prescrição concluída, frase dos baús | ~1 min |
| `copia-com-senha.ensaio.mjs` | baixar, verificar e restaurar a cópia com senha, com a nuvem falsa | ~20 s |
| `listas-firefox.ensaio.mjs` | as listas no Firefox com cliques do Windows (abre a janela na tela; não mexa no mouse) | ~3 min |

```
node scripts/local.mjs test:arquivo tests/ensaio/plataforma.ensaio.mjs
```

`ENSAIO_SAIDA` e `ENSAIO_CAPTURAS` dizem onde gravar os resultados e as capturas. `ENSAIO_NAVEGADORES=chrome` ou `firefox` roda só um.

## O que saber antes de ler o resultado

- **O clique do Playwright não abre nenhuma lista no Firefox**, nem numa página vazia. É limite da ferramenta, não do site. Por isso a prova das listas é o `listas-firefox.ensaio.mjs`.
- **O Controle Inteligente de Aplicativos do Windows bloqueia um arquivo do Firefox do Playwright** (`softokn3.dll`, sem assinatura). Com isso `crypto.getRandomValues` falha em qualquer página, inclusive vazia. O Firefox oficial é assinado e não tem esse problema. No ensaio do Planeta o sorteio foi trocado por outro só no teste; a cópia de segurança com senha não foi provada no Firefox naquele dia. Em 02/01/2027 o Windows não bloqueou o arquivo, com a proteção ligada, e `copia-com-senha.ensaio.mjs` passou nos dois. Se voltar a bloquear, esse ensaio diz. Não desligue a proteção do Windows por causa do ensaio.
