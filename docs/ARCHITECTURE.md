# Arquitetura do RPG TERRA

## Visão atual

> **Estrutura de pastas (Etapa 5 da renomeação, 14/12/2026):** o código mora em `src/`. `src/app/` é a casca (página, layout, rotas, controle de acesso, controlador e telas de entrada); `src/funcionalidades/{alunos,treinadores,treinos,exercicios,acompanhamento,gamificacao,backup,nuvem}/` guarda as regras de negócio (`*.mjs`) e, em `componentes/`, as telas e janelas de cada área; `src/compartilhado/{armazenamento,utilitarios,tipos,ui}/` o que é usado por todas; `src/tema/grimorio/` o estilo do Grimório. Os arquivos foram movidos com `git mv` (o histórico segue com `git log --follow`), sem mudar lógica. O legado da Cloudflare (`db/`, `drizzle/`, `worker/`, `build/`, `.openai/`) ficou onde estava.

> **Atualização da Fase 2 (refatoração sem mudança de comportamento):** o antigo `app/page.tsx` (3.476 linhas) foi dividido. Hoje `src/app/page.tsx` tem ~150 linhas e só monta a tela; a lógica está em `src/app/hooks/use-app-controller.tsx`; cada tela e janela é um componente (desde a Etapa 5 da renomeação, em `src/app/telas/` e em `src/funcionalidades/<área>/componentes/`); tipos, dados iniciais, utilitários, armazenamento e normalizadores estão em `src/compartilhado/`. O mapa tela por tela está em [`docs/TELAS.md`](TELAS.md). O texto abaixo descreve o estado **anterior** à divisão e foi mantido como histórico do planejamento.

O RPG TERRA é uma aplicação React 19/Next.js 16 compilada por Vinext/Vite e preparada para execução em Cloudflare Workers. `src/app/page.tsx` é um componente cliente que contém quase toda a experiência: seleção e autenticação por PIN do praticante, perfil, treino, conclusão, ranking, conquistas e painel do treinador.

O estado nasce de dados de demonstração e é reidratado do `localStorage`. O histórico de treino tem persistência híbrida: usa o cache local para resposta imediata e sincroniza por `/api/workout-history` quando o binding D1 está disponível. O Worker encaminha essa API para `db/workout-history.ts`; Drizzle acessa a tabela definida em `db/schema.ts`. Em falha de rede ou D1, a interface continua em modo local.

## Inventário

### Telas e componentes visuais

- Fluxo principal: seleção, PIN, treino e conclusão (`Screen`).
- Área do praticante: cabeçalho, avatar, conquistas, calendário, histórico e feed de kudos.
- Área de treino: blocos, edição de carga, substituição de exercício e conclusão.
- Área do treinador: exercícios, treinos, prescrições, praticantes, quarentena, conquistas e galeria de avatares.
- Criador de treinos: rota independente `?area=criador-treino`, em tela inteira, com proteção de alterações não salvas.
- Modais: novo praticante, edição/remoção de exercício, substituição de exercício e remoção de praticante.
- Componentes independentes já identificados: `GameAvatar`, `TrainingCalendar` e `ExerciseAutocomplete`.

### Tipos e dados

Os tipos cobrem treinos e blocos, histórico, ciclos de treino, cargas, substituições, conquistas e estados de remoção. Os dados de demonstração incluem praticantes, catálogo de exercícios, padrões de movimento, biblioteca de treinos, sequências, cargas, atividades e conquistas. As chaves de migração `v44` evitam repetir a semeadura no navegador.

### Regras de negócio e utilitários

- Sequência A–D, prescrição e contagem de ciclos.
- Normalização de níveis de treino e biblioteca legada.
- Snapshot imutável do treino concluído, incluindo somente a carga realmente executada naquela sessão.
- Deduplicação/ordenação do histórico e merge entre cache e D1.
- Memória de carga executada por ID estável de praticante e exercício, atualizada somente no commit coordenado da conclusão; o Treino de Hoje deriva a carga inicial da conclusão mais recente do mesmo praticante e exercício, usando nome normalizado exato apenas para snapshots legados sem ID canônico. Modelos e prescrições não possuem carga de origem.
- Substituição de exercício por praticante sem alterar o modelo original.
- Biblioteca universal e quarentena persistente de treinos, com snapshots para prescrições antigas.
- Edição de modelos por rota e ID estáveis; cada nova prescrição guarda seu próprio snapshot, e a Biblioteca é ordenada apenas na apresentação com locale `pt-BR`.
- Evolução do avatar a cada seis níveis.
- Ranking mensal (dias com treino concluído no histórico de treinos, mesma fonte do Perfil), XP, conquistas, kudos e quarentena.

### Estado e efeitos React

`Home` mantém dezenas de estados para navegação, sessão, painel administrativo, catálogos, prescrições, histórico, cargas, substituições e conquistas. Os efeitos:

- leem, normalizam, migram e salvam dados no `localStorage`;
- interpretam parâmetros da URL para abrir treinador ou praticante;
- sincronizam abas por `storage`, evento customizado e `BroadcastChannel`;
- buscam e conciliam o histórico remoto;
- reinicializam estados transitórios ao trocar praticante/treino.

As telas dependem do mesmo grafo de estado: alterações do treinador alimentam a biblioteca e prescrições; estas definem o próximo treino; a conclusão atualiza ciclos, cargas, histórico, ranking e perfil. Essa interdependência torna arriscado extrair telas inteiras antes das regras e adaptadores.

## Concentração excessiva

`src/app/page.tsx` mistura modelo de domínio, seeds, migrações, adaptadores de armazenamento, regras, handlers e JSX. Isso cria dependências implícitas por fechamento, dificulta testes unitários e faz uma alteração pequena recompilar e potencialmente afetar todas as telas. Persistência e apresentação também compartilham tratamento de erro, o que dificulta substituir D1 ou o cache sem regressões.

## Estrutura modular recomendada

```text
app/                         rotas e composição
components/shared/           componentes visuais genéricos
components/layout/           estrutura global e navegação
components/practitioner/     perfil, ranking e conquistas
components/workout/          execução e histórico de treino
components/trainer/          painel administrativo
features/practitioners/      regras e casos de uso de praticantes
features/workouts/           prescrição, ciclos e conclusão
features/exercises/          catálogo, cargas e substituições
features/achievements/       insígnias e kudos
lib/utils/                   funções puras e normalização
lib/storage/                 portas e adaptadores local/D1/Supabase
types/                       contratos compartilhados
data/                        seeds e constantes imutáveis
docs/                        decisões e documentação
```

Não devem existir pastas sem implementação real. `src/app/page.tsx` permanece como coordenador até que cada fronteira tenha testes e uma interface explícita.

## Como ficou depois da Fase 2

```text
src/app/page.tsx                  monta a tela (~150 linhas) e a porta de entrada Home
app/hooks/use-app-controller  toda a lógica de RPGTerraApplication (estados, efeitos, ações)
app/hooks/use-teacher-management  estados e ações dos Professores (extraído em 13/12/2026; chamado na mesma posição dos estados)
components/screens/           Hall, PIN, Praticante (e abas), conclusão, criador de treino, barra superior
components/trainer/           painel do treinador e uma aba por arquivo
components/modals/            15 janelas de confirmação e formulários
lib/                          types, seed-data, utils, storage, normalizers (extraídos do topo da página)
```

Decisão de projeto: os estados **ficam no controlador** e as telas recebem o conjunto inteiro (`ctx`, do tipo `AppController`), pegando só o que usam. Mover um `useState` para dentro de uma tela faria o estado zerar toda vez que a tela fechasse, o que mudaria o comportamento. Dividir o controlador por assunto (praticantes, treinos, exercícios, conquistas…) ficou para uma etapa futura, porque os estados são muito entrelaçados (ver "Concentração excessiva"). Primeiro grupo extraído (13/12/2026): Professores, em `src/funcionalidades/treinadores/use-gestao-treinadores.tsx`, chamado no lugar exato onde os estados ficavam (a ordem dos hooks do React não muda).

Os testes executam o comportamento (módulos chamados com entradas reais e fluxos no navegador); ler o código só é aceito para contratos. Ver `docs/TESTES-QUE-LEEM-O-CODIGO.md`.

## Ordem segura de modularização

1. Congelar comportamento com testes de regras e HTML renderizado.
2. Extrair tipos, constantes/seeds e utilitários puros.
3. Extrair componentes sem acesso à persistência.
4. Criar serviços por domínio, mantendo os mesmos dados e chaves locais.
5. Encapsular `localStorage`, BroadcastChannel e `/api/workout-history` atrás de interfaces.
6. Extrair hooks de hidratação/sincronização.
7. Separar as telas e reduzir `Home` à coordenação.
8. Somente depois substituir adaptadores de persistência.

## Nuvem (Fase 3): Supabase + GitHub Pages

O app continua lendo e gravando o `localStorage` na hora; ele agora é um **cache síncrono** dos dados que vivem no Supabase.

- **Porta única de gravação:** `src/compartilhado/armazenamento/app-storage.ts` (`appStorage`). Grava igual ao `localStorage` e, com a nuvem ligada, avisa o motor (`markDirty`). Nenhum código do app grava em `window.localStorage` direto.
- **Portão:** `src/funcionalidades/nuvem/componentes/CloudGate.tsx`, depois do portão de restauração. Sem configuração do Supabase → modo local, igual a antes. Com configuração → login da equipe (`team_members`) → `startCloudSync` carrega a nuvem para o cache ANTES de o app abrir → app.
- **Motor:** `src/funcionalidades/nuvem/sincronizacao-nuvem.mjs`.
  - Documentos: as chaves `include` do backup (menos o histórico) viram linhas de `app_documents` (jsonb). Texto que não é JSON vai como `{"__raw": texto}` e volta idêntico.
  - Histórico: `terra-historico-treinos` vira uma linha por treino em `workout_history_entries`. Remover vira `deleted_at`, nunca é apagado de verdade.
  - Conquistas especiais (IndexedDB): documentos `special-achievements/definitions` e `special-achievements/grants`, com as imagens no bucket `special-achievements`. Usa o mesmo formato do envio de backup.
  - Base por documento `{version, hash}` em `terra-nuvem-base-v1`. Com ela o motor distingue "mudou aqui" (envia com `UPDATE ... WHERE version = base`), "mudou lá" (aplica) e "mudou nos dois" (conflito: a nuvem não é sobrescrita e o valor local vai para `rpg-terra-sync-queue-v1`).
  - Primeiro contato: o local é guardado em `terra-local-antes-da-nuvem-v1`, uma cópia que nunca é sobrescrita.
  - Nuvem vazia: nada sobe sozinho até o envio confirmado (Segurança dos Dados > Nuvem, `src/funcionalidades/nuvem/envio-nuvem.mjs`).
- **Atualização:** a cada 30 s, ao focar a janela e ao voltar a internet. O que chega da nuvem é gravado direto (sem eco) e avisado ao app como evento `storage`, o mesmo de outra aba.
- **Garantias da fila (revisão de 13/12/2026, `tests/revisao-sincronizacao-nuvem.test.mjs`):**
  - nada é enviado antes de uma hidratação completa; se a primeira carga falhou (sem internet, erro, navegador sem espaço), a próxima atualização refaz a carga completa (com a cópia do primeiro contato e a regra da nuvem vazia) antes de enviar;
  - uma gravação feita durante o envio da mesma chave continua na fila e sobe na rodada seguinte;
  - uma chave recusada pela nuvem fica na fila sem impedir as outras; sem rede ou sem sessão, a rodada para e tudo fica guardado;
  - sessão expirada ou login sem acesso (401/403/42501) mostra o aviso `SYNC_MESSAGES.auth` ("Recarregue a página e entre de novo"); conflito de versão (40001) continua indo para a fila de conflitos.
- **Carga com limite de tempo (14/12/2026, `src/funcionalidades/nuvem/limite-carga-nuvem.mjs`, `tests/limite-carga-nuvem.test.mjs`):** conferência da sessão, conquistas especiais (IndexedDB) e hidratação têm limite de 15 s; estourado, o app abre com o cache local e a fila liga do mesmo jeito (a próxima atualização refaz a carga). Toda conexão IndexedDB fecha ao receber `onversionchange` e trata `onblocked`. Falhas vão para `console.error` em vez de serem engolidas.
- **Histórico (D1):** com a nuvem ligada, `workoutHistoryApi`/`persistWorkoutHistory` (`src/compartilhado/armazenamento/armazenamento.ts`) não chamam mais a API do Worker (`tests/nuvem-sem-api-d1.test.mjs`). Exceção: em "Abrir com os dados deste computador", antes de a sincronização ligar, a leitura pode ir ao endereço uma vez; no Pages ela responde 404 e o app fica no cache local, sem gravar nada. O Worker e o D1 continuam no projeto e no build do Cloudflare.
- **Publicação:** `npm run build:pages` gera o site estático (output `export`, basePath `/Plataforma-de-treinos`). Imagens exibidas passam por `assetUrl()`. O workflow `.github/workflows/pages.yml` publica a cada push na `main`. Passo a passo em `docs/PUBLICACAO.md`.
- **Segurança:** só a chave publicável no navegador e no build. O acesso é decidido pelo banco (RLS + `team_members`).

- **Restauração com a nuvem ligada (lote regras-ricardo-lgpd, `tests/restauracao-com-nuvem.test.mjs`):** antes de gravar a cópia, `pausarParaRestauracao()` para o envio e o recebimento e marca `nuvemVence` em `terra-nuvem-base-v1`. "Sim" (`enviarDadosRestaurados`) envia tudo o que foi restaurado; "Não" (`manterNuvemAposRestauracao`) ou fechar sem responder: nada sobe e a próxima carga traz a nuvem de volta (o restaurado fica na fila de conflitos deste navegador).

### Dados por aluno guardados pelo id (lote regras-ricardo-lgpd, 17/12/2026)

- `terra-planos-ciclo`, `terra-registro-frequencia`, `terra-historico-treinos`, `terra-exercicios-substituicoes` e `terra-exercicios-cargas` passaram de `{ [nome do aluno]: dados }` para `{ [id do aluno]: dados }`. **As chaves do `localStorage` não mudaram**; muda só o formato do conteúdo.
- A migração mora em `src/funcionalidades/alunos/chave-aluno.mjs` (`lerDocumentoPorAluno`, `gravarDocumentoPorAluno`, `lerHistoricoGuardado`) e roda em toda leitura e gravação; é idempotente. Nome de um só aluno vai para o id dele; nome repetido ou desconhecido vai inteiro para o campo `pendentesPorNome` do próprio documento (nada é apagado; não há tela para isso ainda). Plano que já existe pelo id vence o que chegar pelo nome (proteção contra abas com a versão antiga).
- Backup antigo (por nome) restaura como está e a leitura seguinte migra.
- No servidor, o mesmo ajuste está em `supabase/migrations/003_aluno_por_id.sql` (idempotente, **ainda não aplicado**; quem aplica é o Vinicius). `supabase/migrations/004_relatos_erro.sql` descreve a tabela `terra_relatos_erro` que já existe no banco (também não aplicado).
- Campos novos dentro de documentos que já sincronizam (sem chave nova no backup, que continua com 28 chaves `include`): `createdById` nos treinos, `deferredAt` nos avisos de conquista, `practitionerIdsArquivados` nos professores, `pin` do professor administrador, `nickname`/`avatarVariant`/`removedNumber` nos alunos. Chaves novas só deste navegador (`exclude`): `terra-tentativas-pin-v1`, `terra-ultima-copia-v1` e `terra-blocos-marcados-v1` (blocos já marcados do treino em andamento).
- **Convivência com a versão antiga:** uma aba aberta com a versão anterior do site, depois da publicação, ainda grava pelo nome e não conhece `pendentesPorNome`. Antes de publicar, feche todas as abas do site em todos os computadores (ver o relatório do lote).

Limites conhecidos:
- Uma tela que guarda dados só em memória (estado React) e regrava o documento inteiro pode desfazer uma mudança que outra máquina acabou de fazer. É o mesmo comportamento que já existia entre duas abas. O banco guarda as 30 versões anteriores de cada documento (`app_document_versions`).
- Conquistas especiais diferentes nos dois lados não são mescladas: ficam como estão aqui, com aviso.

## Migração futura para Supabase (plano original, antes da Fase 3)

Supabase deve entrar como novo adaptador, não como chamadas espalhadas nos componentes. O banco deverá modelar usuários/perfis, praticantes, exercícios, modelos e blocos de treino, prescrições/ciclos de treino, conclusões, cargas, substituições, conquistas e kudos. IDs estáveis e `created_at`/`updated_at` permitirão migração idempotente do conteúdo local e do histórico D1.

O cliente deve usar apenas chave publicável; `service_role`, senhas e chaves secretas nunca podem chegar ao navegador ou ao repositório. Todas as tabelas expostas precisam de RLS e políticas por academia/organização e papel do usuário, com `USING` e `WITH CHECK` nas atualizações. Autorização deve se apoiar em identidade e metadados controlados pelo servidor, não em `user_metadata`.

A transição recomendada é: definir contratos de repositório; exportar/validar dados locais e D1; implantar schema/RLS; importar com reconciliação de IDs; fazer leitura comparativa; habilitar escrita dupla por período controlado; tornar Supabase a fonte; manter rollback; e só então remover o caminho anterior. A estratégia deve ser revista contra a documentação e o changelog atuais no momento da implementação.

## Testes necessários antes da migração

- Normalização de bibliotecas, planos e histórico legado.
- Merge/deduplicação local–remoto e modo offline.
- Snapshot de treino sem carga de origem e preservação das cargas executadas no histórico individual.
- Sequência A–D, ciclos, próximo treino e conclusão.
- Substituição de exercícios e histórico de cargas com acentos.
- XP, níveis, ranking mensal, conquistas e kudos.
- Criação, desativação, quarentena, restauração e exclusão definitiva.
- Migrações/seeds idempotentes e preservação dos dados de demonstração.
- Isolamento entre usuários/organizações e políticas RLS.
- Contratos da API, falhas de rede, conflitos concorrentes e rollback.

## Principais riscos de regressão

Os maiores riscos são mudar chaves do `localStorage`, ordem de efeitos, IDs ou datas; perder dados ao normalizar; alterar a precedência local/D1; quebrar sincronização entre abas; recalcular snapshots antigos com regras novas; e separar componentes que dependem de muitos fechamentos de `Home`. Comparações de HTML não cobrem interações, persistência nem regras temporais, portanto a modularização deve avançar em grupos pequenos com TypeScript, lint, testes e build após cada grupo.
