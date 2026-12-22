# Redesenho Grimório: relatório

Branch `design/grimorio`, criado a partir da `main` em dd0e2cc (merge do PR #8). Não houve push nem PR. Foram 8 commits temáticos (8170406 → cd3e58d).
Os dados vistos nas capturas são os de **demonstração** do modo local (PIN 0000). Os estados preenchidos foram criados só pela interface, num perfil temporário do Chrome. Nenhum dado real foi gravado ou apagado e a nuvem não foi tocada.

## 1. O que mudou, por tela

| Tela | Mudança principal |
| --- | --- |
| Sistema | Tokens em `app/styles/grimorio/tokens.css`: 7 tamanhos (13/15/17/20/26/34/44), cores com contraste conferido, raios e tempos de movimento. Fraunces e Figtree vêm do próprio site (`@fontsource-variable`). `telas.css` é aplicado por cima do `globals.css` antigo. |
| Hall | Título com "Escolha seu perfil para entrar.", busca, cartões, e ranking "Dias treinados em dezembro" com "zera todo dia 1". |
| PIN | "Digite seu PIN de 4 números", pontos com área de toque de 44 px, tremida no erro e "Voltar aos perfis". O Hall aparece desfocado e inerte atrás. |
| Praticante: ficha | Ficha fixa à esquerda (no celular vira cabeçalho de no máximo 72 px), barra de XP e 3 emblemas recentes com "Ver galeria". |
| Perfil | Próximo treino ("Treino C · Nome", "3º de 18 na sequência ABC", "2 blocos · 4 exercícios", "Iniciar treino C", "Escolher outro treino"), sequência em linha com a dica, Esta semana, Frequência ("N treinos em 2026"), Cargas ("última vs. anterior"), calendário "Dezembro de 2026" e Últimos treinos. |
| Treino de hoje | Barra "1 de 2 blocos concluídos", botão de topo D-08 ("Encerrar ou abandonar" / "Finalizar treino · +900 XP"), "Registrar carga" / "+ Carga" / "40 kg" + "Editar", Observação e Editar exercício no "⋯", "Limpar nesta execução". No celular, o botão de finalizar fica preso embaixo da tela. |
| Concluído | Medalhão, "Quest concluída", XP com contagem de 600 ms (sem animação quando o movimento está reduzido) e total acessível ao leitor de tela. |
| Registro | "Registro de treinos" + "Cada treino concluído fica salvo aqui e não pode ser alterado." **D-06:** o praticante não exclui registros. "XP não disponível" saiu. |
| Galeria | "Galeria de conquistas" + "Cada família avança com o que você treina.", filtros em chips e estado "Galeria ainda não ativada". |
| Treinador: casca | Menu lateral de 256 px em 3 grupos, medalhão que abre a escolha de avatar e aba inicial **Acompanhamento**. |
| Acompanhamento | 3 números no topo, e os "inconsistentes" com o motivo escrito por extenso. |
| Treinos | Subabas Prescrever/Biblioteca, "+ Novo treino", níveis escritos (Escudeiro bronze, Aventureiro brasa, Lendário #b99ac4), "3 voltas · 2 exercícios", Duplicar/Remover no "⋯". |
| Exercícios | Lista primeiro e cadastro no painel lateral, filtros em chips, filtro "Só dados de teste" e Duplicar/Remover no "⋯". |
| Conquistas | Subabas Automáticas/Especiais, resumo e tabela por família com colunas alinhadas. |
| Avatares | Avatares da equipe compactos, abas por classe (uma classe por vez), 5 estágios lado a lado e imagens com carregamento tardio. Altura: 10.571 → 1.585 px a 1440. |
| Praticantes | Lista densa, Editar visível e o resto no "⋯", PIN mascarado com "mostrar", Quarentena como filtro. |
| Professores | Lista primeiro, cadastro e vínculos no painel, e "+ Novo professor". |
| Segurança | Aviso no topo, 3 passos numerados e Restaurar em cor destrutiva. Nenhum texto abaixo de 13 px. |
| Janelas | Um só tratamento visual (fundo, borda, raio, entrada) para todas as `.modal-backdrop` e para a ajuda do backup. Os alertas destrutivos têm borda salmão. |
| Geral | Frase normal em todos os rótulos. Caixa alta só nas pílulas de estado. |

## 2. Verificações (saídas reais)

- `npm.cmd run typecheck`: código de saída 0.
- `npm.cmd run lint`: 0 erros e 0 avisos.
- `npm.cmd test`: 10/10 na validação e **1600/1600** nos testes, 0 falhas (02:25). Antes da mudança: 1597/1597. São 3 testes novos, todos do D-06.
- `npm.cmd run build:pages`: "Build do Pages pronto em dist\client/ (380 arquivos)". O build gerou 5 arquivos `.woff2` servidos em `/Plataforma-de-treinos/assets/…`. Nenhuma referência a googleapis, gstatic, jsdelivr ou unpkg em `dist/client`.
- Os testes de navegador (`workout-celebration-flow`, `avatar-floating-preview`) falharam uma vez na rodada paralela, por carga da máquina e por duas regras minhas que já foram corrigidas. Rodados sozinhos, passaram 5/5 e 1/1. A rodada final completa passou inteira.
- Arquivos que não podiam mudar continuam iguais à `main`: `app/*.mjs`, `db/`, `drizzle/`, `scripts/`, `.bat`, `public/avatars`, `lib/` e `supabase/`. O código novo não grava em armazenamento. Dependências novas: só as duas de fonte.

### Medições: antes → depois (capturas em `antes/` e `depois/`)

| Tela | Tamanhos de letra | Textos < 13 px | Alvos < 44 px (390) | Altura 1440 |
| --- | --- | --- | --- | --- |
| Hall | 14 → 5 | 58 → 0 | 0 → 0 | 2548 → 1196 |
| PIN | 5 → 4 | 0 → 0 | 6 → 0 | 978 → 961 |
| Perfil | 17 → 6 | 88 → 0 | 40 → 40* | 1973 → **1019** |
| Treino de hoje | 16 → 5 | 38 → 0 | 14 → 0 | 1467 → 900 |
| Registro | 16 → 5 | 45 → 0 | 2 → 0 | 1616 → 900 |
| Galeria | 12 → 6 | 12 → 0 | 2 → 0 | 921 → 900 |
| Exercícios | 14 → 4 | 82 → 0 | 40 → 40** | 2559 → 2054 |
| Treinos | 15 → 5 | 163 → 0 | 32 → 0 | 3604 → 1727 |
| Acompanhamento | 10 → 6 | 47 → 0 | 1 → 0 | 2138 → 1445 |
| Professores | 12 → 4 | 41 → 0 | 1 → 0 | 1875 → 1443 |
| Praticantes | 12 → 5 | 19 → 0 | 34 → 0 | 1998 → 1207 |
| Conquistas | 16 → 5 | 195 → 0 | 6 → 0 | 3456 → 3999 |
| Avatares | 13 → 4 | 485 → 0 | 5 → 0 | 10571 → 1585 |
| Segurança | 12 → 5 | 12 → 0 | 1 → 0 | 2330 → 1606 |

Nenhuma tela tem rolagem horizontal, nem em 1440 nem em 390. Nenhuma passa de 7 tamanhos de letra (o máximo é 6).
\* Perfil: as 40 são as barrinhas semanais do gráfico de Frequência (3×5 px), que são marcas de gráfico com rótulo e não botões.
\*\* Exercícios: os alvos pequenos são as caixas de seleção dentro dos chips (o alvo real é o chip, com 44 px) e a caixa "Dado de teste" do cadastro (o alvo é a linha do rótulo, com 44 px).
**Perfil ≤ 1000 px a 1440: não atingido.** Ficou em 1019 px, com calendário e Últimos treinos na segunda linha.

### Contraste

Todos os tokens de texto passam de 4,5:1 sobre `bg`, `panel`, `panel2`, `panel-hl` e `field`. O mais baixo é `tier-legend` sobre `panel2`, com 6,68:1. O texto sobre o botão laranja tem 5,00:1. As bordas de campo e botão usam `--line-control`, com 3,61 a 3,77:1. O script também acusa `--line2` com 2,7:1, mas ele só é usado em molduras decorativas de painéis e janelas, não em bordas de controle.

## 3. Testes alterados, e por quê

Todos mudaram só porque o texto, a classe, a ordem ou o arquivo de CSS mudaram nesta tarefa. A asserção foi apontada para o novo texto ou arquivo, sem afrouxar. Nenhum teste de regra de negócio foi alterado.

- `exercise-notes`: o marcador "TREINO DO DIA" virou `className="gr-training`.
- `practitioner-experience-clarity`: "Registrar carga", "Observação pessoal", os novos marcadores do Próximo treino, `slice(0,3)` + "Ver galeria" e a sequência `gr-seq`.
- `corrections-10-12`, `corrections-13-15`, `source-load-removal`: "CARGA EXECUTADA" virou a carga atual (`current-load`).
- `legacy-achievements-visual-removal`, `hall-stage-1-2`: "Dias treinados em {", "Próximo treino · " e "Tarefa concluída" (frase normal).
- `practitioner-stage-1-2`, `achievement-family-exercises`, `horizontal-load-history`: as cores agora vêm de tokens (`var(--panel)`, `var(--panel-hl)`, `var(--panel2)`, `color-mix` no foco). `achievement-family-exercises` também passou a cobrir `shownExercises` (filtro de teste) e exige que ele derive de `visibleAdminExercises`.
- `test-scenarios-stage-1-4-1`: "Perfil de teste".
- `workout-library-edit-preview`: a aba inicial agora é "tracking".
- `practitioner-earned-emblems`: o novo texto vazio e a ordem.
- `practitioner-achievement-gallery`, `test-achievement-persistence`: "Galeria de conquistas" e os tamanhos por token.
- `master-panel-visual`: o novo menu lateral (grupos e ordem) e o CSS em `telas.css`/`tokens.css`.
- `annual-frequency`: as classes novas do cartão de Frequência.
- `workout-history-clarity`: "Nenhum treino concluído ainda" e "Este registro é somente leitura".
- `workout-celebration-flow`: o clique na aba agora usa `data-tab` (o texto da aba mudou).
- `counselor-responsibility`: "+ Novo professor", "Praticantes vinculados" e "selecionados".
- `practitioner-registration`: o PIN agora é mascarado (a asserção exige a máscara e o "mostrar").
- `prescription-agility`: o alerta agora abre a subaba Prescrever antes de focar.
- `practitioner-management-clarity`: "Novo PIN", "Confirmar novo PIN", "Cancelar" e "Confirmar".
- **Novo:** `grimorio-d06-registro` (3 testes). Garante que o praticante não tem exclusão, que só o Mestre em acesso assistido mantém "Excluir registro" e que "XP não disponível" não aparece.

## 4. Elementos do protótipo omitidos (não existe dado ou caminho para eles)

- Meta de 5 treinos na semana: não existe meta semanal nos dados.
- "Rodada 1 de 6": o app não registra rodadas por bloco.
- "Ver registro" no Concluído: o app não tem caminho que leve dali ao registro (o botão de avançar sai da sessão).
- PIN com acerto em verde: o app entra direto, sem estado "acertou".
- Chip de sequência no cartão do Hall: o Hall não carrega a prescrição de cada praticante.
- A tela Concluído não tem captura antes/depois (o roteiro de captura não termina um treino). Ela é verificada pelo teste de navegador `workout-celebration-flow`.

## 5. Desvios e decisões fora do pedido

- Os protótipos estavam um nível abaixo do indicado: `C:\Users\<usuario>\estudo-design\estudo-design\redesenho\html\`.
- Criei o token `--line-control` (bronze a 55%) para as bordas de controle passarem de 3:1.
- Título e descrição de abas mudaram, por exemplo "Segurança dos dados" com o painel "Backup e restauração".
- A aba inicial do treinador mudou para Acompanhamento (`use-app-controller.tsx:120`). É só a aba de abertura; nenhuma permissão mudou.
- O D-06 mantém a exclusão **só para o Mestre em acesso assistido**, como já era antes; o praticante não exclui mais.
- O CSS antigo continua: `telas.css` o sobrepõe, com `!important` em alguns botões e na regra que anula caixa alta. Os hexadecimais antigos ficam dentro das variáveis de nível de treino.
- O gráfico de Frequência anual (canvas) ainda desenha com Georgia e tamanhos em px.
- A janela única foi feita como **um só tratamento visual** em CSS para todas as janelas. Não criei um componente novo para trocar os 13 modais (risco alto, ganho só visual). Cada modal continua com seu foco e Esc; `modal-interactions.mjs` segue em uso onde já estava.
- Ficaram em caixa alta, por estarem fixados em teste de regra ou por serem pílulas: "ALTERAÇÃO DE PRESCRIÇÃO", "SOMENTE DESENVOLVIMENTO LOCAL", "TESTE", as famílias e "UNILATERAL" (pílulas), e o rótulo superior da Consulta do Mestre (o teste do D-06 o fixa).
- O zoom de avatar continua sem fundo escuro e sem animação de entrada (o teste `avatar-floating-preview` exige isso).
- `telas.css` entrou junto com o commit do sistema visual e cresceu nos commits seguintes.

## 6. Pendências (a)–(j)

- **(a) Carga salva:** continua salva só ao confirmar o formulário (`app/hooks/use-app-controller.tsx:1569`, `saveExerciseLoad`; formulário em `components/screens/PractitionerTrainingTab.tsx:80`). Não mudei a regra.
- **(b) "XP não disponível":** removido da tela do praticante. Não há mais ocorrência no código; o teste `grimorio-d06-registro` cobre.
- **(c) Contadores contraditórios na demonstração:** no Hall, Ana aparece com "7 dias" treinados em dezembro. O Perfil dela mostra "2 treinos em 2026" (ambos em 26/07), 0 nesta semana e 0/2.000 XP, embora o registro mostre +900 XP duas vezes. O ranking vem de `trainingLog` (`use-app-controller.tsx:352`, `practitionerMonthlyRanking`) e o Perfil vem do histórico de treinos: são fontes diferentes nos dados de demonstração. É um problema dos dados de exemplo; não mexi.
- **(d) Editar exercício visível ao praticante:** continua disponível, agora dentro do "⋯" (`PractitionerTrainingTab.tsx:93`). Decidir se o praticante deve ter esse botão.
- **(e) Dados inconsistentes no Acompanhamento:** o motivo agora aparece escrito (`components/practitioners/PractitionerTracking.tsx:17`, `inconsistencyDetail`). Os dados em si não foram corrigidos.
- **(f) Bloco "Somente desenvolvimento local":** continua só no `npm run dev` (`components/trainer/TrainerSecurityTab.tsx:19`; `components/security/DemoPractitionerControl.tsx:7`), em 13 px. O texto em caixa alta é fixado por teste.
- **(g) Exercícios "Teste de…":** vêm de `app/exercise-library.mjs:20` e `app/test-scenarios.mjs:18`. Agora existe o filtro "Só dados de teste" para separá-los. Não apaguei nada.
- **(h) Acesso assistido do Mestre:** sem mudança de regra (`components/screens/PractitionerScreen.tsx:18` e `:59`).
- **(i) "Estação disponível":** continua no Hall (`components/screens/HallScreen.tsx:44`), sem dado por trás. Decidir se fica.
- **(j) O Mestre exclui registros?** Hoje sim, só em acesso assistido (`PractitionerScreen.tsx:59`, com `HistoryDeleteModal` montado em `app/page.tsx`). Decidir se continua.

## 7. Calibração

- Código M-20261213-07 · classe nova:redesenho-visual-completo · projeto Plataforma de treinos · pedido Opus 5.5 · Alto.
- Rodou: Opus 5.5 (claude-opus-5-5). Potência [NÃO VERIFICADO].
- Sinais por grupo:
  - Sistema e Hall/PIN: sem volta.
  - Praticante: 52 falhas na primeira rodada completa, todas de texto ou classe, e uma de foco por regex (`pin-dots`).
  - D-06: a leitura crítica pegou a perda da exclusão do Mestre assistido, que foi restaurada.
  - Treinador: 5 testes de texto, e 2 regras minhas pegas pelo teste do zoom.
  - Celular: o botão fixo estava preso por `backdrop-filter`; foi achado pela captura.
- Decisões fora do pedido: estão na seção 5.

Motor que rodou: Opus 5.5 · [NÃO VERIFICADO] (pedido: Opus 5.5 · Alto; igual) — suficiente
