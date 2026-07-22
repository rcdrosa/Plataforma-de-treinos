# Arquitetura do RPG TERRA

## Visão atual

O RPG TERRA é uma aplicação React 19/Next.js 16 compilada por Vinext/Vite e preparada para execução em Cloudflare Workers. `app/page.tsx` é um componente cliente que contém quase toda a experiência: seleção e autenticação por PIN do praticante, perfil, treino, conclusão, ranking, conquistas e painel do treinador.

O estado nasce de dados de demonstração e é reidratado do `localStorage`. O ambiente legado é explicitamente demonstrativo e abre sem credencial embutida; autenticação real pertence aos portais Supabase. O histórico de treino tem persistência híbrida: usa o cache local para resposta imediata e sincroniza por `/api/workout-history` quando o binding D1 está disponível. O Worker encaminha essa API para `db/workout-history.ts`; Drizzle acessa a tabela definida em `db/schema.ts`. Em falha de rede ou D1, a interface continua em modo local.

Após a Etapa 2, `app/page.tsx` continua sendo o coordenador de alto nível, mas regras críticas e o autocomplete deixaram de depender de seus fechamentos. A página passou de 2.050 para 1.862 linhas. Navegação, composição, efeitos de hidratação/sincronização e handlers que coordenam vários domínios permanecem nela para preservar a ordem atual dos efeitos.

## Módulos implementados na Etapa 2

- `features/workouts/rules.ts`: sequência A–D, normalização de planos, próximo treino/ciclo e XP.
- `features/exercises/rules.ts`: normalização de busca, histórico consolidado de carga, redução numérica, substituições imutáveis e snapshot de conclusão.
- `features/menstrual-cycle/rules.ts`: módulo legado dormente, mantido apenas para compatibilidade histórica e sem consumidor ativo.
- `lib/utils/date.ts`: data ISO local sem dependência de React.
- `lib/storage/local-storage.ts`: porta mínima com guarda SSR para leitura, escrita e remoção de strings. As chaves, o JSON, as migrações e os eventos continuam sob coordenação da página.
- `components/workout/ExerciseAutocomplete.tsx`: componente controlado por props, sem persistência nem estado global.
- `tests/domain-rules.test.mjs`: testes unitários das regras extraídas e do contrato do adaptador local.

O adaptador local é uma primeira fronteira para uma futura implementação alternativa. Ele não muda a persistência D1, não inclui Supabase e não interpreta JSON: cada consumidor mantém exatamente seu fallback e sua política atual para dados inválidos.

## Inventário

### Telas e componentes visuais

- Fluxo principal: seleção, PIN, treino e conclusão (`Screen`).
- Área do praticante: cabeçalho, avatar, conquistas, calendário, histórico e feed de kudos.
- Área de treino: blocos, edição de carga, substituição de exercício e conclusão.
- Área do treinador: exercícios, treinos, prescrições, praticantes, quarentena, conquistas e galeria de avatares.
- Modais: novo praticante, edição/remoção de exercício, substituição de exercício e remoção de praticante.
- Componentes independentes já identificados: `GameAvatar`, `TrainingCalendar` e `ExerciseAutocomplete`.

### Tipos e dados

Os tipos cobrem treinos e blocos, histórico, ciclos, cargas, substituições, conquistas e estados de remoção. Contratos menstruais legados permanecem dormentes para compatibilidade técnica. Os dados de demonstração incluem praticantes, catálogo de exercícios, padrões de movimento, biblioteca de treinos, sequências, cargas, atividades e conquistas. As chaves de migração `v44` evitam repetir a semeadura no navegador.

### Regras de negócio e utilitários

- Sequência A–D, prescrição e contagem de ciclos.
- Normalização de níveis de treino e biblioteca legada.
- Snapshot imutável do treino concluído, incluindo carga base e ajustada.
- Deduplicação/ordenação do histórico e merge entre cache e D1.
- Histórico de carga por nome normalizado de exercício.
- Substituição de exercício por praticante sem alterar o modelo original.
- Evolução do avatar a cada seis níveis.
- Ranking mensal, XP, conquistas, kudos e quarentena.

As regras de XP, ciclos, cargas, substituições e snapshot listadas acima agora têm implementações puras nos módulos de domínio. Normalização/merge de histórico legado, ranking, conquistas, kudos e quarentena ainda permanecem no coordenador.

### Estado e efeitos React

`Home` mantém dezenas de estados para navegação, sessão, painel administrativo, catálogos, prescrições, histórico, cargas, substituições e conquistas. Os efeitos:

- leem, normalizam, migram e salvam dados no `localStorage`;
- interpretam parâmetros da URL para abrir treinador ou praticante;
- sincronizam abas por `storage`, evento customizado e `BroadcastChannel`;
- buscam e conciliam o histórico remoto;
- reinicializam estados transitórios ao trocar praticante/treino.

As telas dependem do mesmo grafo de estado: alterações do treinador alimentam a biblioteca e prescrições; estas definem o próximo treino; a conclusão atualiza ciclos, cargas, histórico, ranking e perfil. Essa interdependência torna arriscado extrair telas inteiras antes das regras e adaptadores.

## Concentração excessiva

`app/page.tsx` ainda mistura seeds, migrações, parte do armazenamento, handlers e grandes blocos de JSX. A Etapa 2 removeu regras puras e o autocomplete desse conjunto, mas normalização do histórico legado, sincronização entre abas e telas altamente acopladas continuam criando dependências implícitas. Persistência e apresentação ainda compartilham parte do tratamento de erro, o que exige extrações futuras pequenas e testadas.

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
features/menstrual-cycle/    compatibilidade histórica dormente
lib/utils/                   funções puras e normalização
lib/storage/                 portas e adaptadores local/D1/Supabase
types/                       contratos compartilhados
data/                        seeds e constantes imutáveis
docs/                        decisões e documentação
```

Não devem existir pastas sem implementação real. `app/page.tsx` permanece como coordenador até que cada fronteira tenha testes e uma interface explícita.

## Ordem segura de modularização

1. Congelar comportamento com testes de regras e HTML renderizado.
2. Extrair tipos, constantes/seeds e utilitários puros.
3. Extrair componentes sem acesso à persistência.
4. Criar serviços por domínio, mantendo os mesmos dados e chaves locais.
5. Encapsular `localStorage`, BroadcastChannel e `/api/workout-history` atrás de interfaces.
6. Extrair hooks de hidratação/sincronização.
7. Separar as telas e reduzir `Home` à coordenação.
8. Somente depois substituir adaptadores de persistência.

## Migração futura para Supabase

Supabase deve entrar como novo adaptador, não como chamadas espalhadas nos componentes. O banco deverá modelar usuários/perfis, praticantes, exercícios, modelos e blocos de treino, prescrições/ciclos, conclusões, cargas, substituições, conquistas e kudos. IDs estáveis e `created_at`/`updated_at` permitirão migração idempotente do conteúdo local e do histórico D1. Dados de ciclo menstrual estão explicitamente fora desse modelo enquanto o recurso estiver suspenso.

O cliente deve usar apenas chave publicável; `service_role`, senhas e chaves secretas nunca podem chegar ao navegador ou ao repositório. Todas as tabelas expostas precisam de RLS e políticas por academia/organização e papel do usuário, com `USING` e `WITH CHECK` nas atualizações. Autorização deve se apoiar em identidade e metadados controlados pelo servidor, não em `user_metadata`.

A transição recomendada é: definir contratos de repositório; exportar/validar dados locais e D1; implantar schema/RLS; importar com reconciliação de IDs; fazer leitura comparativa; habilitar escrita dupla por período controlado; tornar Supabase a fonte; manter rollback; e só então remover o caminho anterior. A estratégia deve ser revista contra a documentação e o changelog atuais no momento da implementação.

## Testes necessários antes da migração

- Normalização de bibliotecas, planos e histórico legado.
- Merge/deduplicação local–remoto e modo offline.
- Snapshot de treino e preservação da carga base.
- Sequência A–D, ciclos, próximo treino e conclusão.
- Substituição de exercícios e histórico de cargas com acentos.
- XP, níveis, ranking mensal, conquistas e kudos.
- Criação, desativação, quarentena, restauração e exclusão definitiva.
- Migrações/seeds idempotentes e preservação dos dados de demonstração.
- Isolamento entre usuários/organizações e políticas RLS.
- Contratos da API, falhas de rede, conflitos concorrentes e rollback.

## Principais riscos de regressão

Os maiores riscos são mudar chaves do `localStorage`, ordem de efeitos, IDs ou datas; perder dados ao normalizar; alterar a precedência local/D1; quebrar sincronização entre abas; recalcular snapshots antigos com regras novas; e separar componentes que dependem de muitos fechamentos de `Home`. Comparações de HTML não cobrem interações, persistência nem regras temporais, portanto a modularização deve avançar em grupos pequenos com TypeScript, lint, testes e build após cada grupo.

## Dívidas e próximos candidatos

- Encapsular gradualmente os acessos restantes ao `localStorage`, preservando tratamento individual de JSON inválido e a ordem de hidratação.
- Extrair normalização, merge e acesso remoto do histórico sem alterar a precedência cache–D1.
- Mover seeds e catálogos estáticos para `data/` somente quando seus consumidores e tipos estiverem estabilizados.
- Extrair conquistas e ranking quando suas regras estiverem separadas dos handlers de interface.
- Separar painéis visuais menores que recebam somente dados e callbacks.

Os cinco diagnósticos `react-hooks/set-state-in-effect` foram mantidos nesta etapa. Eles inicializam perfis persistidos, limpam estado transitório ao mudar a prescrição, interpretam as duas modalidades de URL e hidratam conquistas. Alterá-los por inicializadores ou callbacks mudaria a ordem de hidratação e poderia produzir divergência SSR/cliente; a equivalência ainda não está protegida por testes de interação. Os dois avisos de `<img>` também foram mantidos porque os avatares e a marca usam fallback e URLs dinâmicas, e a troca por outro pipeline de imagem não foi necessária para esta refatoração.
