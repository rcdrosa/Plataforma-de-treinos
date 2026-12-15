# Relatório — vocabulário de tela (ramo `vocabulario-terra`)

Data: 2026-12-15. Base: `main` em `74b51fd`. Tabela de decisões do Vinicius aplicada só em **texto visível**; nenhum dado gravado, id, chave, papel ou rota mudou. De/para completo em `docs/VOCABULARIO.md`.

## TESTES NÃO RODADOS (parcial, com o motivo)
Este computador roda o projeto pelo Yarn PnP (sem `node_modules`; ver `docs/rodar-do-drive/RELATORIO-LAPTOP.md` no ramo `pnp-drive`). Nesse ambiente o **`build` quebra** (pânico do Rolldown com caminho `C:Users/...`) e o ESLint não carrega. Usei o `.pnp.cjs` que sobrou da tarefa anterior para rodar o que foi possível. Resultado:

| Verificação | Resultado |
|---|---|
| `node --check` nos `.mjs` alterados | passou |
| `typecheck` (`tsc --noEmit` pelo PnP) | **passou** (saída 0, 13 s) |
| Testes sem navegador (82 arquivos, limite 120 s por teste) | **1112 testes: 1109 passam, 1 pulado, 2 falham** (84 s) |
| `lint` | [NÃO VERIFICADO] (ESLint não roda sob PnP) |
| `build` | [NÃO VERIFICADO] (quebra no Windows por causa do PnP, não por causa desta mudança; falhou antes de qualquer edição, na tarefa anterior) |
| Testes de navegador (11 arquivos `navegador-*`) e `test:all` | [NÃO VERIFICADO] (precisam do build) |

Os 2 testes que falham são `tests/html-renderizado.test.mjs` e `tests/titulo-pagina.test.mjs`: ambos abrem `dist/server/index.js`, que só existe com o `build` funcionando ("Qualified path resolution failed… dist\server\index.js"). Não são falha de texto. A suíte inteira, o build e o lint precisam rodar num computador com `node_modules` (ou na nuvem) antes do merge. **Em especial, os testes de navegador que editei não foram executados**: `navegador-acesso-alunos` (aba "Treinadores", botões novos e a prova de que o ranking não aparece), `navegador-conquistas-mestre`, `navegador-conquistas-reais`, `navegador-conquistas-telas`, `navegador-zoom-avatar`.

Obs.: no início o `yarn.lock` estava modificado (reescrito pela instalação do PnP na tarefa anterior, só hashes dos patches do `workerd`). Era artefato gerado, não trabalho de ninguém; descartei com `git checkout -- yarn.lock` para ter a árvore limpa antes de criar o ramo.

## O que foi trocado
Tudo está na tabela de `docs/VOCABULARIO.md`. Resumo por commit:
1. **Cargos, entrada, ranking:** "Mestre da Guilda" → "Mestre" (cartão: "Mestre da Terra"); Conselheiro/a e Mentor/a da Guilda → Treinador/a; aba "Professores" → "Treinadores"; "Calendário do Mestre" → "Calendário de treinos concluídos"; título "Quem vai treinar hoje?"; **ranking do mês removido da tela** de escolher perfil.
2. **Pontos e fim do treino:** XP → pontos; "Temporada 1" sem "Era dos Reinos" e sem o tema na tela; avatar muda no nível N / estágio final; "Treino concluído!", "Bom trabalho."; aviso "Nova conquista!".
3. **Conquistas:** marcos → metas; famílias → grupos (de exercício); conquistas especiais → reconhecimentos (concedidos pela academia).
4. **Níveis, demonstração, ocultos:** Iniciante/Intermediário/Avançado; "Fundamentos de Força", "Base de Corrida"; quarentena → ocultos; snapshot → registro; "Registro congelado" → "Registro".
5. **Arquivos compartilhados:** `use-app-controller.tsx` (mensagens de várias áreas), `AcompanhamentoAluno.tsx`, `AbaAlunosTreinador.tsx` (não deu para dividir por área sem editar por trechos).
6. **Testes e docs.**

## Mapas de exibição criados (`src/compartilhado/utilitarios/rotulos-exibicao.mjs`)
- `rotuloCargoExibicao`: Conselheiro/a, Mentor/a da Guilda, Mestre da Guilda, Comandante da Forja → texto novo. Aplicado na aba Treinadores (lista ativa e ocultos), na janela de ação do treinador e no cartão da escolha de perfil.
- `descricaoConquistaExibicao`: "da família X" → "do grupo X". Aplicado na galeria, na biblioteca do Mestre e no aviso de conquista. **Não cobre** a caixa de edição da descrição na biblioteca do Mestre (mostra o texto gravado).
- Nenhum mapa foi preciso para: nível do treino (só o valor `escudeiro`… é gravado, o rótulo vem sempre de `niveis-treino.mjs`), nome da temporada (não é gravado em snapshot/backup/histórico), cartão do Mestre (`guildMasterProfile` é só constante de código, nunca gravada).
- Decisão técnica registrada: perfis de treinador novos derivam `roleLabel` "Treinador/Treinadora" na leitura; `presentation` gravado ("Conselheiro/Conselheira") e `className` já gravado não são migrados (a tela passa pelo mapa).

## Respostas sobre o ranking
- A lista de perfis por nível continua (`sortPerfisSelecao` intacto).
- O aluno ainda vê os próprios dias do mês no calendário de frequência da aba Perfil (conferido por leitura do código; **não abri a tela**).
- `frequencia-mensal.mjs` e o `ranking` no controlador continuam, sem uso na tela. Se o lint reclamar de algo, é desse valor no controlador.

## O que sobrou (varredura final, mesmo grep do passo 5)
Ocorrências visíveis restantes, todas fora da tabela (deixadas como estão):
- "Professor não registrado" (`CalendarioConclusaoAdministrador.tsx`), "Sem professor responsável" (`AcompanhamentoAluno.tsx`) e o nome padrão "Professor" em `perfis-treinador.mjs`. Custo de trocar: baixo, mas não estava na tabela.
- "arquivado/Restaurar treino", "cadastro(s) especial(is)", aba "Conquistadas", "o período fica congelado" (regra da temporada).
- Mensagens técnicas de backup e nuvem sobre "conquistas especiais" (opcional): `backup/exportacao-backup.mjs`, `nuvem/sincronizacao-nuvem.mjs`, `nuvem/remoto-nuvem.mjs`, `nuvem/importacao-nuvem.mjs`, `nuvem/cliente-sincronizacao.ts`, `nuvem/componentes/CloudPainel.tsx`.
- **"Prescrição/prescrever"** não foi tocado (centenas de ocorrências; a tabela mandou deixar).
- Dados já gravados mantêm o texto antigo: catálogo de conquistas ("da família", só exibição trocada), treinos de demonstração já criados, perfil de treinador já gravado com nome "Conselheira".
- `docs/TELAS.md` ainda cita alguns textos antigos (linhas 21, 61, 67, 72, 123). Custo: baixo.
- Comentários de código e títulos de testes ainda usam as palavras antigas (de propósito).
- Identificadores (`XP_RECOMPENSAS`, `quarentena*`, `marco`, `milestones`, `FAMILIA_*`) e o nome de aluno/plano de teste "Marcos" ficam.

## Calibração do motor (M-20261215-01)
- **Código:** M-20261215-01. **Classe:** edicao-codigo-testes. **Projeto:** Plataforma de treinos.
- **Motor pedido:** Sonnet 5.5 · Médio.
- **Motor que rodou:** Sonnet 5.5 (lido do meu contexto). Potência: [NÃO VERIFICADO]. O modelo não mudou. Os 4 agentes de apoio rodaram com o modelo padrão da sessão (presumivelmente o mesmo; [NÃO VERIFICADO]).
- **Pedido × rodou:** fiz bem a divisão em 4 áreas disjuntas com a tabela num arquivo, a integração por `git diff --stat` (57 arquivos, ~180 linhas, nenhuma reescrita inteira) e a varredura final, que pegou duas sobras que os agentes deixaram ("Sem família", "conquistas de família"). Fiz mal ao não prever que `use-app-controller.tsx` era compartilhado (ficou num commit à parte) e ao errar as aspas do `NODE_OPTIONS` na 1ª rodada da suíte. O motor pedido, no mesmo desenho, faria igual; a diferença estaria só no tempo de raciocínio por área.
- **Sinais objetivos:** cerca de 75 min no total, aprox. 35 min de código (agentes em paralelo) e 40 min de verificação, integração e relatório (estimativa; não cronometrei cada parte). Voltas: 2 (suíte, aspas; agente de pontos e conquistas deixaram um ponto para eu fechar). Testes que falharam por erro meu: 0 (os 2 falham por falta de build). Erros de ferramenta: 1 (aspas do `NODE_OPTIONS`, pego por mim ao ler o log). Erros de julgamento: 2 (as duas sobras; pego pelo grep final).
- **Decisões fora do pedido:** (1) descartei o `yarn.lock` sujo em vez de parar, por ser artefato gerado e recriável (acertei, e registrei); (2) usei o `.pnp.cjs` sobrado para rodar typecheck e a suíte sem navegador (acertei: deu cobertura real); (3) deixei "Professor não registrado" e "Sem professor responsável" fora, por não estarem na tabela (conservador).
- **Registro:** uma linha acrescentada ao `Calibracao motores Claude.csv` na raiz do Drive.

Motor que rodou: Sonnet 5.5 · potência [NÃO VERIFICADO] (pedido: Sonnet 5.5 · Médio; igual quanto ao modelo) — suficiente para o código, mas insuficiente em verificação: faltou um ambiente com `node_modules` para o build, o lint e os testes de navegador.
