# Correções pós-design (lote de 13–14/12/2026)

Branch `correcoes-pos-design`, criada da `main` (7ab3458, merge do Grimório). Nada foi feito na `main`, no Supabase real nem em dado de ninguém.

## Bloco 0 — site parado em "carregando"

- **Reprodução** (build do Pages servido localmente, Supabase interceptado no navegador, JWT falso, sem rede real):
  - (a) nuvem vazia: abre o PIN. Depois da carga não há mais pedidos, como nos registros reais, e isso é esperado: com a nuvem vazia a atualização não faz nada até o envio inicial.
  - (b) nuvem que nunca responde: ficava parado para sempre em "Conectando à nuvem…" e depois em "Carregando os dados da equipe…".
  - (c) erro 500: tela de login.
  - (d) sem internet: recuperava em 15 s.
  - (e) outra aba segurando o banco do navegador, (f) banco antigo e (g) login pelo formulário: abrem normalmente.
- **Causa (uma frase):** o travamento do site publicado não se repetiu aqui. A causa provável é uma etapa da abertura que esperava para sempre: conferência da sessão, banco das conquistas especiais (IndexedDB) ou carga da nuvem, sem limite de tempo nem saída na tela.
- **Correção (ce0f247):**
  - Cada etapa tem limite de 15 s (`app/cloud-load-guard.mjs`).
  - Aos 12 s aparecem "Está demorando mais que o normal.", "Tentar de novo" e "Abrir com os dados deste computador". Isso vale nas duas telas de carga da nuvem e na porta de entrada. Na porta de entrada, se houver restauração pela metade, aparece o aviso em vez de abrir.
  - Toda conexão IndexedDB fecha com `onversionchange` e trata `onblocked`.
  - O console mostra `[nuvem] etapa X concluída em N ms`, e as falhas vão para `console.error`.
  - Os testes ficam em `tests/cloud-load-guard.test.mjs`, com os cenários b, c, d, e.
- **Depois da correção:**
  - (b) mostra as ações aos 12–15 s e chega ao PIN em cerca de 32 s.
  - (a), (d), (e), (f) e (g) chegam ao PIN.
  - **(c) continua no login, de propósito:** um erro pode ser sessão inválida, e abrir o cache esconderia o login.
- O travamento achado no próprio teste do navegador ("Illegal invocation" no temporizador) foi corrigido e ganhou um teste.

## Bloco A — dependências e publicação

- **A1 (8f903b2):** `next` 16.2.6 → 16.4.5 (mesma versão maior) e `npm audit fix` sem `--force`.
  - `npm audit --omit=dev`: antes 6 avisos (1 crítico em next; altos em postcss, sharp, nanoid e source-map-js; 1 moderado em baseline-browser-mapping), depois **0**.
  - Com as dependências de desenvolvimento ficam 16 (vinext, wrangler, miniflare e similares). Não entram no site e só saem com troca de versão maior, por isso ficaram fora do lote.
  - `npm ls`: next@16.4.5 (postcss 8.5.23, sharp 0.35.6), vinext@0.0.50.
- **A2 (dffd511):**
  - Permissões mínimas por job: `contents: read`; o build tem também `pages: read`; o deploy tem `pages: write` e `id-token: write`.
  - Actions: checkout@v7, setup-node@v7, configure-pages@v6, upload-pages-artifact@v5, deploy-pages@v5. As tags foram conferidas e o YAML validado.
- **A3 (3cd4ff9):** passo 4 em `docs/PUBLICACAO.md`: depois de cada merge, conferir Actions e o site.

## Bloco B — telas

- **B1 (ffb0d63):** o ranking do Hall conta dias com treino concluído no **histórico de treinos**, a mesma fonte do Perfil. Antes lia outro registro, e os números divergiam. O teste novo (`tests/hall-ranking-source.test.mjs`) falhou antes da correção e passa depois.
- **B2 (a2d4f9e):** "Editar exercício" sai do menu "⋯" do praticante e fica só no acesso assistido do Mestre. O modal e os handlers continuam. Há teste de que o praticante comum não tem o botão; ele falha sem a correção.
- **B3 (044967f):** "Estação disponível" e o CSS `.station-note` removidos. Era o único uso.
- **B4 (só leitura):** o Mestre no acesso assistido exclui registros e o praticante não:
  - `components/screens/PractitionerScreen.tsx:59` só entrega `onDelete` com `assistedAccessActive`.
  - `components/practitioners/PractitionerWorkoutHistory.tsx:17` só mostra "Excluir registro" com `onDelete`.
  - `app/hooks/use-app-controller.tsx:1527` exige a seleção por esse caminho e a confirmação em duas etapas.

## Bloco C — toque e título

**C1 (b1f7d88)** — alvos menores que 44 px em 390 px de largura, medidos por script fora do repositório.

| Onde | Antes | Depois | Como |
|---|---|---|---|
| Perfil: "Mês anterior" / "Próximo mês" | 40×40 | 44×44 (toque conferido nas 4 bordas) | `::after` invisível |
| Perfil: menus de mês e ano | 40 de altura | 60 com o rótulo (já estava ok) | nenhuma mudança |
| Exercícios do treinador: 7 opções de "Família de conquista" | 38 de altura e 4 px sem toque entre elas | 42 (todo o espaço entre as opções) | `::after` invisível; 44 exigiria mudar o espaçamento |
| Exercícios do treinador: 35 filtros (caixas escondidas) | 1×1 | 51–176 × 44 pelo rótulo (já estava ok) | nenhuma mudança |
| Perfil: barras semanais (53) | 3 px de largura | **não corrigido** | 44 px por barra exige mudar o layout (ex.: agrupar por mês no celular): decisão de aparência |

As capturas antes e depois são iguais. Na tela do treinador só 62 pixels de borda variam por suavização entre sessões do navegador.

**C2 (8d84267):** o título já tinha sido corrigido na origem (`app/layout.tsx`, commit 8170406 do Grimório). Agora `tests/page-title.test.mjs` confere "RPG TERRA" e a descrição em português no HTML gerado pelo build e no `dist/client/index.html` do Pages. A busca por "Starter" em `dist` e `dist/client` voltou vazia.

## Bloco D — limpeza

- **D1 (registrado, não feito):** botão "Recarregar" no aviso do topo. O estilo de link existente tem altura mínima de 44 px e aumentaria o aviso, e o clique no aviso hoje o esconde. Fica como proposta de aparência.
- **D2 (c338b14):** removidos `ACHIEVEMENT_EVALUATOR_STATES`, `isControlledAchievementProfileId`, `EXERCISE_LATERALITIES`, `PRESCRIPTION_MODES`, `canNavigateToMonth` e `avatarClassSlug`. Mantidos `LEGACY_MASTER_AVATAR` (caminho de avatar em dados) e `AchievementEmblemCollection` (regra 6).
- **D3 (c9c7f4e):** com a nuvem ligada o app não chama `/api/workout-history` (`tests/cloud-no-d1-history-api.test.mjs`).
  - **Exceção documentada:** em "Abrir com os dados deste computador", antes de a sincronização ligar, a leitura pode ir ao endereço uma vez. No Pages a resposta é 404 e o app fica no cache local, sem gravar nada.
  - Mudar isso mexeria no caminho do histórico, por isso ficou documentado.
- **D4 (1bfd2ae):** `ARCHITECTURE.md`, `TELAS.md`, `PUBLICACAO.md` e `CLAUDE.md` atualizados.
- **D5:** não feito (opcional). O controlador é grande e os testes leem o código pela ordem; o risco não compensa num lote autônomo.

## Fechamento

- **F1 (clone limpo, `GITHUB_ACTIONS=true`, sem variáveis da nuvem):**
  - `npm ci` 0, typecheck 0, lint 0, build 0.
  - test:all: 1630 testes, 1627 passam, 1 pulado. As 2 falhas:
    - (1) o teste de navegador `workout-celebration-flow` estourou o tempo na 1ª subida do Vite; rodado sozinho no mesmo clone, 5/5 passam, e na pasta de trabalho a suíte completa passou duas vezes (1625/1625 e 1629/1629 + 1 pulado);
    - (2) é a mesma falha contada no teste-pai.
  - `build:pages` com variáveis de teste: 0.
- **F2 (segredos):**
  - `git grep "sb_secret_|service_role"` só acha avisos, testes e o código que recusa chave secreta.
  - Nenhum JWT no repositório, nem no histórico da branch.
  - Em `dist/client` só aparece o código do supabase-js e a nossa recusa; a única chave é a de teste.
- **F3 (capturas, 1440 e 390):**
  - Treino e Perfil: iguais (no Perfil 1440, só suavização de bordas).
  - Hall: muda o ranking, que agora vem do histórico, e a página fica 36–43 px mais curta, sem "Estação disponível".
  - As capturas "antes" foram tiradas depois do commit do bloco 0, que não mexe em Hall, Perfil nem Treino.
- **Base inicial:** a suíte inicial teve 1 falha (`rendered-html`) só porque `build:pages` rodou depois do `build`. Com o `build` normal antes dos testes, passa.

## Depois do merge

1. Abra **Actions > Publicar no GitHub Pages** e veja se ficou verde (se não rodou: **Run workflow**).
2. Se o passo `configure-pages` falhar com 403, troque `pages: read` por `pages: write` no job `build` do `.github/workflows/pages.yml`. Se outra coisa falhar, reverta dffd511.
3. Abra o site e confira que o Hall abre. Se a nuvem demorar, aos 12 s aparece a saída. Os tempos de cada etapa ficam no console (F12) como `[nuvem] etapa …`.

> **Nota (2026-12-14, lote limpeza-testes):** os arquivos de teste citados aqui foram renomeados para nomes em português. O texto acima ficou como estava na época; o de/para está em `docs/limpeza-testes/MAPA-NOMES-TESTES.md`.
