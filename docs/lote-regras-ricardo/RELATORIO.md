# Lote regras-ricardo-lgpd — relatório

Ramo `regras-ricardo-lgpd`, criado da `main` 88a4383. Sem merge e sem PR. Nenhum SQL foi aplicado no Supabase e nenhum dado real foi tocado: tudo rodou em cópia local e em dado de demonstração.

Feito em 17/12/2026, das 00:45 às 03:48 (hora do `date`). A Parte B foi feita primeiro, depois a A, a C, a D e o E1. Cada parte foi feita por um agente, um de cada vez, porque quase todas mexem no mesmo arquivo (`src/app/hooks/use-app-controller.tsx`). O coordenador juntou tudo, chamou um revisor que não conhecia o código, corrigiu o que perdia dado, rodou o ensaio e escreveu este relatório.

## Resumo para o Vinicius

- **Todos os itens foram feitos, menos o C18 (pedido: não fazer nada) e o C10 (já estava pronto na `main`).**
- **Nenhuma tela foi aberta.** Neste laptop o servidor de desenvolvimento não sobe: o Yarn PnP quebra o plugin da Cloudflare com "socket hang up". Por isso C1, C3, C5, C17 e E1 estão "não verificados na tela"; o que existe é teste de comportamento das regras e checagem de tipos.
- **Também não rodaram aqui:** build e os testes de navegador. O lint rodou: 0 erros, depois de tirar 5 avisos que o lote tinha deixado. Os testes de navegador que precisaram de ajuste foram ajustados, mas não rodados.
- **Você precisa aplicar dois arquivos SQL** (lista abaixo). O app funciona sem eles; com eles a nuvem fica coerente.
- **Antes de publicar, feche todas as abas do site em todos os computadores**, inclusive no PC do Ricardo. Uma aba aberta com a versão antiga continua gravando pelo nome e pode atrapalhar a migração (achado 1 da revisão).
- **Mudanças de aparência feitas sem a sua aprovação prévia** (regra 5 do CLAUDE.md):
  - a seção "Avançado" e a janela da nuvem na Segurança dos dados;
  - o aviso "Sessão encerrada" e o aviso de pop-up, que têm 9 linhas novas em `src/tema/grimorio/telas.css`;
  - o botão "← Menu", agora fixo no canto de baixo à esquerda;
  - o professor novo começa com o Avatar 1, que é a imagem da Prô Dai (antes era a do Baxo).

  Se quiser outra forma, diga qual.

## Arquivos SQL para o Vinicius aplicar (nesta ordem; nenhum foi aplicado)

1. `supabase/migrations/003_aluno_por_id.sql`: garante a coluna `practitioner_id` em `workout_history_entries`, com índice, e a preenche só quando o nome do aluno é único em `terra-alunos`. É idempotente: rodar duas vezes não muda nada. Foi testado no PGlite (Postgres local) com 001 + 002 + 003.
2. `supabase/migrations/004_relatos_erro.sql`: a tabela `terra_relatos_erro` já existe no banco. Este arquivo só registra a definição dela; se faltar alguma coluna, ele acrescenta, sem apagar linhas. Também é idempotente e foi testado no PGlite com 001 a 004, rodado duas vezes.
   - Tem pontos marcados `[CONFIRMAR]`: o tipo do `id` (uuid); o padrão `auth.uid()` do `user_id`; se já existe outra regra para `status`; se a tabela real tem política de leitura (o 004 não cria nem apaga nenhuma).
   - O cabeçalho do arquivo traz as consultas para conferir isso no banco real antes de aplicar.

Não foi preciso SQL para o C12. O app já tem permissão de UPDATE em `workout_history_entries` (001), e a anonimização sobe pelo caminho normal de sincronização.

## Item por item

### Parte A — proteção de dados
- **A1 (feito, 3645f0b).** A data de nascimento e a idade saíram do cadastro, da validação, do tipo, da lista do professor, da janela de remoção, dos dados iniciais, dos cenários de teste e da demonstração.
- **A2 (feito, adf2add).**
  - O gênero virou `avatarVariant` "a"/"b", que aparece na tela como "Avatar 1 / Avatar 2". As imagens são as mesmas; a Cunhã existe só na variante "a".
  - Para o professor, a escolha "Forma de apresentação" saiu. O cargo aparece como "Professor" e ele escolhe Avatar 1 ou 2.
  - Mudança visível: um professor novo começa com a imagem da Prô Dai.
- **A3 (feito, 6e32b9e).**
  - Apelido opcional `nickname`, com o mesmo limite do nome (120).
  - O aluno e a escolha de perfil mostram o apelido quando existe. A lista do professor mostra os dois. A busca procura por nome ou apelido.
  - Não houve conflito com o design.
- **A4 (feito, 10bd484).** Ao abrir, o app limpa os dados de alunos e professores e regrava pelo `appStorage`, o que sobe para a nuvem.
  - Saem `birthDate` e `avatarGender` (female vira a, male vira b, Cunhã vira a, sem dado vira a).
  - No professor saem `presentation`, `avatarGender` e `birthDate`.
  - Um backup antigo restaura como está, e a próxima abertura faz a limpeza. Teste: `tests/dados-pessoais-migracao.test.mjs`.
- **A5 (feito, 4703b3d).** E-mail no console do relato vira "[e-mail removido]". A troca é feita antes de cortar o texto e de novo em `console_erros`.

### Parte B — aluno pelo id (risco alto)
- **B1 (feito, 12a0477).** O mapa dos pontos que usavam o nome como chave está em `docs/lote-regras-ricardo/B1-MAPA.md`. Foi feito antes de mexer no código.
- **B2–B5 (feito, 4834433; correção depois da revisão em 8b0246a).**
  - **Documentos migrados.** São cinco: `terra-planos-ciclo`, `terra-registro-frequencia`, `terra-historico-treinos`, `terra-exercicios-substituicoes` e `terra-exercicios-cargas`. Eles passaram a ser `{ [id do aluno]: dados }`. Nenhuma chave do `localStorage` mudou de nome.
  - **Como a migração funciona.** Fica em `src/funcionalidades/alunos/chave-aluno.mjs`, roda em toda leitura e gravação e é idempotente.
    - Nome de um só aluno: os dados vão para o id dele.
    - Nome repetido ou sem aluno: os dados vão inteiros para o campo `pendentesPorNome` do próprio documento. Nada é apagado e nada é adivinhado.
  - **Backup antigo** (pelo nome): restaura igual e passa pela mesma migração na leitura seguinte.
  - **Cadastro:** aceita nome repetido, com o aviso leve "Já existe um aluno com este nome.".
  - **Tabela `mapa_chaves_legado`:** não foi reaproveitada. Ela traduz nomes antigos de chave, não nome de aluno para id.
- **B6 (feito, 1a614bc).** `supabase/migrations/003_aluno_por_id.sql`, não aplicado.
- **Conflitos de nome que a migração NÃO resolve:**
  - **Dois ou mais alunos com o mesmo nome e dados antigos guardados pelo nome:** os dados ficam em `pendentesPorNome` e não aparecem na tela de nenhum deles. Hoje só aparecem no console do navegador e no backup.
  - **Dado guardado com o nome de um aluno que não existe mais na lista:** também fica em `pendentesPorNome`.
  - **Plano que chega pelo nome quando o aluno já tem plano pelo id** (uma aba com a versão antiga gravando o plano padrão): o plano pelo id vence, e o outro fica em `pendentesPorNome` com o motivo `id-ja-tem-plano`. Correção feita depois da revisão.
  - No ensaio com os dados de demonstração e duas "Luiza", a frequência da Luiza antiga ficou em `pendentesPorNome` como esperado. Ninguém perdeu dado.
  - Para resolver de verdade é preciso uma tela que mostre os pendentes e deixe o professor administrador escolher o aluno certo. Custo: cerca de 2 a 3 horas.

### Parte C — regras do Ricardo
- **C1 (alterado pelo E1, c79d01e).** A ordem E1, do Vinicius, é mais nova: o perfil aberto pelo portal vai para outra aba. O "Voltar ao Acompanhamento" do C1 ficou só para quando o perfil é aberto direto na mesma aba, com a sessão do professor administrador. O PIN do aluno continua sendo pedido.
- **C2 (feito, 11cb310).** Endereço de aluno inexistente, arquivado, removido ou sem PIN válido mostra "Aluno não encontrado", com botão para voltar à escolha de perfil. Acabaram o aluno fantasma com PIN 0000 e a queda no primeiro aluno da lista. Regra em `src/funcionalidades/alunos/rota-aluno.mjs`.
- **C3 (feito, fb71bd9).**
  - 5 erros seguidos de PIN bloqueiam por 1 minuto, com contagem regressiva, em todas as abas. Acertar zera a contagem.
  - A contagem fica em `terra-tentativas-pin-v1`, uma chave só deste navegador (`exclude`) que não guarda o PIN tentado.
  - A conferência do PIN ficou num lugar só: `src/funcionalidades/alunos/conferencia-pin.mjs`.
  - O PIN do professor administrador fica no campo `pin` de `terra-perfil-administrador-v1`, que sincroniza e entra no backup. Não foi preciso chave nova.
  - Troca obrigatória do 0000 na primeira entrada, com 4 números e confirmação, recusando 0000 (`src/app/telas/TrocaPinAdministrador.tsx`).
  - **Decisão tomada aqui:** a troca obrigatória só aparece na entrada `/entrar/administrador`. Até ela ser feita, o acesso assistido e o PIN de edição de exercício ainda aceitam 0000.
  - Não verificado na tela.
- **C4 (feito, 82de048, a4cc822).**
  - O professor ganhou a aba Acompanhamento, só com os alunos dele (`src/funcionalidades/acompanhamento/escopo-acompanhamento.mjs`, permissão `tracking:view` em `controle-acesso.mjs`).
  - O professor administrador prescreve para qualquer aluno ativo.
  - A consulta somente leitura de registros continua só do professor administrador.
  - Efeito colateral: o professor agora entra no painel pela aba Acompanhamento.
- **C5 (feito, d227368).**
  - Sem prescrição, não existe mais o plano padrão de 6 ciclos. O aluno vê "Aguardando a prescrição do seu professor" e o professor vê o alerta "Aguardando prescrição". Esse alerta trocou o texto antigo "Sem prescrição ativa", porque o pedido nomeia o aviso.
  - Planos já gravados não foram apagados. Plano antigo gravado sem a lista de treinos continua lendo a sequência padrão da época, porque esse era o plano dele.
  - A semeadura da demonstração não foi mexida: os alunos de demonstração e os perfis de teste continuam com plano.
  - O formulário de prescrição começa sem treinos.
  - Não verificado na tela.
- **C6 (feito, dbe6dea).** Fim da prescrição: o aluno vê "Fale com seu professor para uma nova prescrição". O professor já tinha o alerta "Prescrição encerrada" e agora o vê, por causa do C4.
- **C7 (feito, 210c8fc, dd5b872).**
  - "Você digitou cargas em blocos não concluídos. Salvar?" com Salvar e Descartar.
  - Salvar grava na memória de cargas do aluno, sem marcar o bloco como concluído.
  - A trava síncrona (`useRef`) já existia para concluir o treino.
- **C8 (feito, 29b6eb9).** Depois do treino a sessão encerra e a escolha de perfil mostra "Sessão encerrada".
- **C9 (feito, 6aa2de2).**
  - O × (e também Esc e o clique fora) adia o aviso de conquista até o aluno concluir o próximo treino.
  - O adiamento fica gravado no campo `deferredAt` do documento de notificações, que já sincroniza. Não houve chave nova.
- **C10 (já estava feito).** O cartão Kids mostra "Em breve" desde o commit d983da2, que já estava na `main`. Nada mudou.
- **C11 (feito, 809d5a1).**
  - Para alunos existe um só estado fora da lista: Arquivar. Restaurar devolve; "Excluir de vez" só aparece dentro dos arquivados.
  - Campos internos iguais: `active:false` e `quarantined:true`.
  - Migração: aluno desativado vira arquivado.
- **C12 (feito, 5d0d9aa; correção depois da revisão em 8b0246a).**
  - "Excluir de vez" troca o nome por "Aluno removido NNN" e tira apelido, PIN, vínculo com professor, plano e trocas de exercício. Ficam treinos, cargas e frequência pelo id.
  - A anonimização chega à nuvem pelo caminho normal: documentos e linhas de `workout_history_entries` com `practitioner_name` e `entry` anônimos.
  - A trava síncrona já existia.
  - Correção: a janela agora acha o aluno pelo id, não pela posição na lista. Antes, se a sincronização mudasse a ordem da lista, outro aluno arquivado podia ser apagado.
  - Veja em "Achados" o que ainda guarda o nome.
- **C13 (feito, 706ed73).**
  - O professor arquivado guarda a lista de alunos dele no campo `practitionerIdsArquivados`, dentro de `terra-treinadores-v1`.
  - Ao restaurar, voltam os alunos que ainda estão sem outro professor.
  - Trava `useRef` na confirmação.
- **C14 (feito, e245fc9).**
  - Cada treino guarda quem o criou (`createdById`); treino antigo, sem o campo, conta como do professor administrador.
  - O professor só edita os treinos dele: o "Editar" some e o cartão mostra "· criado por outro professor". Pelo endereço, aparece o aviso para usar Duplicar.
  - A cópia feita com Duplicar é de quem duplicou.
  - O campo sobrevive ao backup, com restauração testada.
- **C15 (feito, 09cc798).**
  - O mecanismo de "Ocultos" já existia e virou "Aposentar", com a aba "Aposentados (N)" e "Restaurar".
  - **Como era `permanentlyDeleteExercicio`:** recusava excluir quando recebia uma lista de referências preenchida. Mas, se ninguém passasse a lista, ela valia vazia, e o exercício era excluído sem conferir nada.
  - **Dois lugares que a lista do controlador não olhava:** `pendentesPorNome` e os treinos arquivados.
  - **Agora:** sem lista, a exclusão é recusada, e as referências também são lidas do que está gravado. "Excluir de vez" só aparece para exercício nunca usado.
  - **Correção de perda de dado feita junto:** as conquistas e a conclusão do treino liam só os exercícios ativos. Um treino antigo deixava de contar para a conquista quando o exercício era aposentado. Agora elas leem os ativos e os aposentados.
- **C16 (verificado, já era assim; d7681cf).** A troca de exercício é gravada por aluno, no mapa do id dele, e vale só para a prescrição dele. A biblioteca e o plano não mudam. Funções extraídas e teste com dois alunos de mesmo nome.
- **C17 (feito, 126d3a1).**
  - **Tela:**
    - "Baixar cópia de segurança".
    - "Última cópia: hoje / há N dias", com aviso depois de 30 dias.
    - Verificar e Restaurar na seção "Avançado". A aba inteira já era só do professor administrador.
  - **Onde fica a data:** na chave `terra-ultima-copia-v1`, só deste navegador (`exclude`), porque o backup está travado em 28 chaves `include`. Em outro computador aparece "Nenhuma cópia registrada neste computador.".
  - **Confirmação dupla:** digitar a frase **"restaurar dados"** e depois "Confirmar restauração".
  - **A pergunta da nuvem:** antes, a restauração com a nuvem ligada subia sozinha para a nuvem. Agora o envio para durante a restauração e aparece a pergunta "Substituir também os dados da nuvem?".
    - **Sim:** sobe tudo o que foi restaurado.
    - **Não:** nada sobe. Este computador volta a mostrar os dados da nuvem na próxima carga, e o que foi restaurado fica guardado na fila de conflitos deste navegador.
  - O formato do arquivo de backup não mudou.
  - Não verificado na tela.
- **C18 (nada, como pedido).** Os relatos de erro continuam sem tela de leitura.

### Parte D — menu e técnicos
- **D1 (feito, f67acc9).**
  - "← Menu" sem PIN, inclusive dentro de Treinos.
  - O ícone Terra, "Encerrar sessão" e o ícone do painel do personagem levam ao menu de 3 cartões. O PIN só é pedido na primeira entrada.
  - Dentro do criador de treino, o ícone continua fechando o criador.
- **D2 (feito, f517123).** As telas "RPG TERRA bloqueado" e "Manutenção local em andamento" ganharam "O que está acontecendo: …" e o botão "Tentar de novo", que recarrega a página. Os títulos antigos ficaram.
- **D3 (feito, 42d48f9).** Abandonar o treino limpa o endereço do treino.
- **D4 (feito, 5619f33).** Se o navegador bloquear a aba da consulta, aparece "Permita janelas pop-up para abrir a consulta". A aba só é aberta dentro do próprio clique.
- **D5 (feito, 0938a9d).** `supabase/migrations/004_relatos_erro.sql`, não aplicado. Os pontos `[CONFIRMAR]` estão listados acima.
- **D6 (feito, ba6903c).** `docs/TELAS.md` ganhou a seção 5, com o que mudou em cada tela. `docs/ARCHITECTURE.md` ganhou a parte de dados por aluno pelo id e a restauração com a nuvem.

### Parte E
- **E1 (feito, c79d01e).**
  - Os cartões da escolha de perfil e o "Abrir perfil" / "Ver perfil e Galeria" do Acompanhamento viraram link comum (`target="_blank" rel="noopener"`). O perfil abre em outra aba, e a aba do portal fica.
  - Novo treino, criador e o resto continuam na mesma aba, como você esclareceu.
  - **Sessões entre abas:** a sessão de acesso fica guardada por aba (`sessionStorage`). Sair do aluno na aba nova (Encerrar sessão ou fim do treino) não derruba o portal.
  - **Duas abas gravando o mesmo dado:** as telas agora releem tudo quando outra aba grava. Antes isso só acontecia com 2 chaves.
  - **Risco que ficou:** cada aba tem o próprio motor de nuvem, e isso pode gerar conflito falso no envio. A mudança vai para a fila de conflitos: não se perde, mas fica escondida, com aviso. Custo para resolver: cerca de meio dia.
  - **Relato 1c7bee1d:** tratado (registrado só aqui; a tabela do Supabase não foi alterada).
  - Não verificado na tela.

## O que foi visto abrindo as telas

Nada. O pedido mandava abrir a tela para C1, C3, C5, C17 e E1 (`npm run dev`). Neste laptop o servidor não sobe: o Yarn PnP derruba o `vite-plugin-cloudflare`/miniflare com "socket hang up". A regra do pedido proíbe trocar o jeito de instalar dependências, então ficou assim. **Nenhum desses itens foi declarado "funciona" na tela.** O que existe:

- testes de comportamento das regras (as funções `.mjs` que as telas usam);
- checagem de tipos das telas;
- testes de navegador ajustados, mas não rodados: `navegador-treinos`, `navegador-acesso-alunos`, `navegador-celebracao-treino`, `navegador-conquistas-mestre`, `navegador-conquistas-reais`, `navegador-dados-locais`, `navegador-rotas` e `navegador-area-logada`.

Sugestão: rodar `npm.cmd run test:navegador` e abrir as cinco telas num computador com `node_modules` normal (o do Ricardo, ou este depois de `npm ci` fora do Drive).

## Verificação

- **Antes do lote:**
  - Tipos: SAIDA=0.
  - Suíte sem navegador: 1119 testes, 1116 passam, 2 falham, 1 pulado.
  - As 2 falhas são sempre as mesmas, `html-renderizado` e `titulo-pagina`: precisam do build, que não roda neste laptop.
- **Depois do lote:**
  - Tipos: SAIDA=0 (tipos-034704).
  - Suíte sem navegador, uma vez inteira no fim: 1242 testes, 1239 passam, só as 2 falhas de sempre, 1 pulado (rapido-034232, 166 s).
  - Depois dela só mudaram 2 arquivos, para tirar avisos do lint. Os testes deles passaram: 28/28 (testes-034701).
- **Ensaio de ponta a ponta** (`tests/ensaio-regras-ricardo.test.mjs`): numa cópia em memória dos 6 alunos de demonstração mais uma segunda "Luiza", em sequência. Passou (log testes-034220). O ensaio não usa navegador nem nuvem: só as funções que o app usa.
  1. Backup antigo, guardado pelo nome, restaurado.
  2. Migração nome → id; as duas Luizas ficaram de lado, sem apagar nada.
  3. Aba antiga gravando o plano padrão pelo nome: a prescrição continuou.
  4. Exercício aposentado que foi usado num treino antigo: não pôde ser excluído de vez e continua com o nome. Um exercício nunca usado pôde ser excluído.
  5. Aluno arquivado excluído de vez: "Carlos" sumiu dos valores guardados, e os dados da Ana e os pendentes da Luiza não mudaram.
- **Revisor cego** (um agente que só leu o diff do B e do C12, sem as minhas conclusões). Corrigi agora os 3 achados que perdiam dado, com o teste visto falhando antes (testes-034008: 3 falhas reais) e passando depois (testes-034057: 32/32):
  1. um plano padrão de aba antiga trocava a prescrição;
  2. histórico guardado como lista virava a demonstração;
  3. a exclusão pegava o aluno pela posição na lista.

  O resto está em "Achados".
- **Testes novos** (todos de comportamento, vistos falhando antes de passar):

  | Parte | Testes |
  |---|---|
  | B | `aluno-por-id`, `aluno-por-id-supabase` |
  | A | `dados-pessoais-migracao` |
  | C11–C13 | `arquivar-aluno`, `excluir-aluno-de-vez`, `professor-arquivado-alunos` |
  | Acesso e E1 | `navegacao-perfis`, `rota-aluno`, `conferencia-pin`, `fim-sessao` |
  | C4–C16 | `acompanhamento-professor`, `aluno-sem-prescricao`, `fim-da-prescricao`, `cargas-blocos-nao-concluidos`, `adiamento-aviso-conquista`, `troca-exercicio-por-aluno` |
  | C14 e C15 | `autoria-treino`, `aposentar-exercicio` |
  | C17 e D5 | `restauracao-com-nuvem`, `ultima-copia-seguranca`, `relatos-erro-supabase` |
  | Revisão e ensaio | `aluno-por-id-convivencia`, `ensaio-regras-ricardo` |

  Ressalvas:
  - O `relatos-erro-supabase` foi escrito depois do SQL. Para provar que ele pega erro, o SQL foi quebrado de propósito: deu 2 falhas, e depois voltou a passar.
  - O ensaio passou de primeira. A etapa 3 dele é a mesma checagem que falhou antes da correção, no `aluno-por-id-convivencia`.
  - Dois testes leem arquivo SQL (`aluno-por-id-supabase` e `relatos-erro-supabase`). Isso é aceito para esquema SQL e está listado em `docs/TESTES-QUE-LEEM-O-CODIGO.md` (21 → 23).
- **Lint:** ESLint rodou pelo Yarn PnP (lint-034639): 0 erros.
  - Os 5 avisos de variável sem uso deixados pelo A1 e pelo C9 foram tirados (33796b7).
  - Sobram 2 avisos, os dois no `.pnp.cjs`, um arquivo do Yarn que só existe neste laptop e fica fora do git.
- **Não rodaram:** build (o Rolldown quebra com o Yarn PnP neste laptop) e testes de navegador.

## Achados (não corrigidos), com custo

Corrigi agora só o que perdia dado ou impedia o uso. O resto:

1. **Convivência com a versão antiga do site** (revisão, confirmado no código).
   - **O que acontece:** uma aba aberta com a versão anterior, depois da publicação, não conhece `pendentesPorNome`. Ela apaga esse campo ao regravar planos e cargas, e pode marcar como removidas na nuvem as linhas de histórico dos alunos de nome repetido. Também grava o histórico com o id no lugar do nome.
   - **O que fazer:** antes de publicar, fechar todas as abas do site em todos os computadores.
   - **Proteção de verdade:** gravar uma "versão mínima" num documento da nuvem e obrigar a aba velha a recarregar. Custo: cerca de 2 horas.
2. **O nome ainda fica guardado depois de "Excluir de vez" (LGPD).** Custo médio-alto: migrar os ids em 4 ou mais documentos, mais SQL para trocar a chave primária, mais o D1. Onde o nome continua:
   - ids que contêm o nome: `practitioner-carlos` nos alunos antigos e de demonstração; `completion-carlos-…` e `history-carlos-…` nos registros de treino, que são a chave primária na nuvem e no D1;
   - `pendentesPorNome` (o aluno que tinha alguém com o mesmo nome);
   - linhas antigas de histórico já marcadas `deleted_at`;
   - as 30 versões guardadas em `app_document_versions` (com nome, apelido e PIN);
   - `terra-local-antes-da-nuvem-v1`, a fila de conflitos de cada navegador e os backups já gerados;
   - a view `v_practitioners`, que ainda tem a coluna `birth_date` (agora nula).

   Limpar o histórico de versões e as linhas antigas exige SQL decidido por você (médio).
3. **Dados em `pendentesPorNome` não aparecem em nenhuma tela.** Tela para o professor administrador escolher o aluno certo: cerca de 2 a 3 horas.
4. **A fila de conflitos não tem tela.** Só aparece o número; o que fica guardado no "Não" da restauração só se recupera pelo console. Cerca de 2 a 3 horas.
5. **Cada aba tem o próprio motor de nuvem** (E1). Pode gerar conflito falso, e a mudança vai para a fila. Cerca de meio dia, com uma aba líder (Web Locks ou BroadcastChannel). Também: as abas se acumulam num aparelho compartilhado; fechar a aba no fim leva cerca de 1 hora.
6. **O backup está travado em 28 chaves `include` por um teste.** Por isso a data da última cópia e as tentativas de PIN ficaram só neste navegador. Revisar o limite e o teste: cerca de 1 hora. Mostrar a data da última cópia em todos os computadores: cerca de 1 hora.
7. **Pages sem nuvem:** o "Excluir de vez" falha porque `DELETE /api/workout-history` dá 404 (já era assim). Tratar o 404 como "sem D1": baixo, cerca de 30 minutos.
8. **Exclusão de vez interrompida no meio** (modo D1, ou dois computadores excluindo ao mesmo tempo). Pode deixar o estado parcial ou dois "Aluno removido 001". Recuperável: basta excluir de novo. Custo: cerca de 1 hora.
9. **Consulta somente leitura para o professor:** hoje é só do professor administrador. Cerca de 1 a 2 horas.
10. **"Remover treino" aparece para o professor, mas não faz nada:** o clique é ignorado em silêncio. Cerca de 15 minutos.
11. **Salvar treino não tem trava `useRef`.** Hoje não duplica, mas falta a trava. Cerca de 15 minutos.
12. **O PIN 0000 continua como reserva** (`guildMasterProfile.pin`) enquanto o professor administrador não troca. Cerca de 30 minutos.
13. **Textos antigos com vocabulário antigo que ficaram:** "Backup integral de praticantes…", "Gerar backup", "Sem prescrição" nos cartões, `className` "Treinadora" do professor inicial, `rotuloCargoExibicao` no texto alternativo da escolha de perfil, `docs/VOCABULARIO.md`. Fora do lote: moderar o vocabulário.
14. **Sobras sem uso, não apagadas:** CSS `.al-pin*` e `.birth-date-label`, funções antigas de tentativas em `acesso-assistido-perfil.mjs`, `temporadaAvatarIdentity` com `gender`. Baixo.
15. **Pequenos:**
    - o número 6 como valor inicial do campo de ciclos;
    - aluno com plano gravado de lista vazia aparece como "Dados inconsistentes";
    - "Iniciar restauração segura" baixa uma cópia, mas não atualiza "Última cópia" (cerca de 10 minutos);
    - notas de exercício não contam como referência;
    - a aba Aposentados relê 7 documentos a cada desenho;
    - o "← Menu" fixo pode cobrir algo no celular;
    - o `studentName` do histórico não acompanha a renomeação do aluno.

## Calibração

- Código: M-20261216-01 · classe: sessao-longa-alto · projeto: Plataforma Terra · pedido: Opus 5.5 · Alto.
- **Motor que rodou:** Opus 5.5, o mesmo do pedido; você o trocou com /model antes do lote começar. Os agentes herdaram o mesmo modelo. A potência não pôde ser lida daqui: [NÃO VERIFICADO].
- **Tempo:** cerca de 183 min de relógio, das 00:45 às 03:48.
  - Código: cerca de 125 min, somando os agentes e o coordenador.
  - Verificação: cerca de 85 min (testes, revisão cega e ensaio).
  - Partes do tempo correram em paralelo.
- **Voltas:** 1. Você mandou o E1 e o esclarecimento no meio do lote; não houve correção de rumo.
- **Erros de julgamento:** 10, todos pegos antes do commit, pelo typecheck, pelos testes, pelo próprio agente ou pelo revisor. Exemplos:
  - 3 de teste na Parte B;
  - tipo da união aluno/professor;
  - `voltarAoAcompanhamento` calculado antes da hora;
  - SQL do D5 escrito antes do teste;
  - interface errada da armadilha no rascunho do C15;
  - três casos de perda de dado do B e do C12, pegos pelo revisor cego.

  E um meu: escrevi três horários nas linhas de andamento sem rodar o `date` (03:31, 03:33 e 03:47), o que contraria a regra.
- **Erros de ferramenta:** 8.
  - Na primeira tentativa do lint, o caminho do `NODE_OPTIONS` foi passado com barras invertidas; refeito com barras normais.
  - Um script temporário gravado com `cat >` no %TEMP%, contra a regra de escrita.
  - O Bash comia as barras invertidas, e chamadas tiveram de passar pelo PowerShell.
  - O PowerShell 5.1 quebrou mensagens de commit com aspas.
  - O Edit gravou escapes num comentário.
  - Tipo JSDoc errado.
  - Política de execução do PowerShell.
  - O servidor de desenvolvimento não sobe com o Yarn PnP (limite do ambiente).

Motor que rodou: Opus 5.5 · [NÃO VERIFICADO] (pedido: Opus 5.5 · Alto; igual) — suficiente

---

# Segundo lote (F1 a F9)

**O PR antigo já estava mergeado.** `git branch -r --merged origin/main` mostrou `origin/regras-ricardo-lgpd` já dentro da `main` (PR #18, `main` a33b6d8). Por isso não trabalhei nele: criei o ramo `regras-ricardo-lgpd-2` a partir da `main` atual, trabalhei nele e dei push. Não fiz merge e não abri PR.

Feito em 17/12/2026, das 06:44 às 07:52 (hora do `date`), em `G:\My Drive\Claude Projects\Plataforma Terra`. Nada foi gravado no disco C:, fora as exceções do pedido: os registros dos testes ficaram em `%TEMP%\terra-lote\` (temporários do Windows). Não apliquei SQL, não usei o conector do Supabase e não toquei em dado real: tudo rodou em dado de demonstração, em memória.

## Resumo para o Vinicius

- **F1 a F9 feitos.** O F10 não foi feito, como o pedido mandava.
- **Nenhuma tela foi aberta.** O servidor de desenvolvimento não sobe neste laptop (erro abaixo). As duas telas novas (F1 e F2) estão **NÃO VERIFICADAS NA TELA**.
- **SQL novo: nenhum.** Nada deste lote precisa de banco.
- **Duas revisões cegas** acharam falhas no «Excluir de vez» com a nuvem ligada: a tela podia dizer «excluído» com o nome ainda na nuvem, ou dois alunos podiam acabar com o mesmo número. As duas revisões foram corrigidas agora, com teste.
- **Antes de publicar, continue fechando todas as abas do site em todos os computadores.** Uma aba aberta com o site de ANTES deste lote não conhece a versão mínima (F2) nem a reserva de número (F4).

## Item por item

- **F1 — tela dos «Dados guardados pelo nome»** (risco alto). Fica em Segurança dos dados e só aparece para o professor administrador. Os dados guardados pelo nome (`pendentesPorNome`) aparecem por documento e por nome. Para cada grupo há duas ações:
  - «Atribuir a este aluno». Se o aluno escolhido já tem plano, a tela pergunta «Manter o plano do aluno» ou «Trocar pelo plano guardado». Se o professor mantiver, o plano guardado continua na lista, com o motivo.
  - «Descartar», que pede a frase «descartar dados».

  A lista também mostra alunos arquivados. Os registros de histórico que já tinham outro dono conhecido vão para esse dono, tanto ao atribuir quanto ao descartar (achado da revisão 1). Arquivos: `src/funcionalidades/alunos/pendentes-por-nome.mjs` e `componentes/PendentesPorNomePainel.tsx`. Teste: `pendentes-por-nome` (27 testes).
- **F2 — versão mínima** (risco alto).
  - O site novo grava na nuvem a versão dele (`terra-versao-minima-v1`, chave `exclude`: fica fora do backup, mas sincroniza).
  - Uma aba com versão menor para de gravar e de enviar, e o portão mostra «Esta versão do site está desatualizada. Feche e abra de novo.» com «Tentar de novo».
  - Antes de enviar, a fila confere de novo a versão da nuvem.
  - Com a nuvem configurada, abrir o portão só LÊ a versão guardada. Antes, «Abrir com os dados deste computador» gravava a versão antes de conferir (revisão 1).
  - Testes: `versao-minima`, mais os da nuvem.
- **F3 — 404 do `DELETE /api/workout-history` conta como «sem servidor antigo»** (baixo). O GitHub Pages responde 404, e a exclusão segue; erro de verdade (500, sem internet) para. A suíte completa pegou um erro meu aqui: eu tinha escrito o endereço fora de `historicoTreinosApi`, e o contrato `nuvem-sem-api-d1` exige o endereço junto dela. Corrigido em 2abe1f4, sem afrouxar o contrato. Teste: `excluir-aluno-retomavel`.
- **F4 — «Excluir de vez» retomável** (risco alto).
  - O número de «Aluno removido NNN» é reservado primeiro, gravado na lista de alunos. Com a nuvem ligada, a exclusão só segue depois de a nuvem aceitar a reserva e de a reserva ainda estar na lista local.
  - Só então anonimiza: histórico, plano, trocas e professores primeiro, a lista por último. Repetir dá o mesmo número.
  - Com a nuvem ligada, sem resposta da nuvem nada é anonimizado. Isso inclui o intervalo antes de a carga da nuvem terminar.
  - No fim, confere que TUDO o que gravou chegou à nuvem (revisão 2). Se não chegou, a tela não fecha como sucesso e explica o motivo: outro computador alterou ao mesmo tempo, ou sem resposta.
  - Testes: `excluir-aluno-retomavel`, `excluir-aluno-corrida-nuvem` e `excluir-aluno-confirmacao-total`.
- **F5 — «Remover treino»** (baixo). O botão some para quem não pode remover. Se o clique chegar mesmo assim, aparece o motivo: «Só o professor administrador pode remover treinos.» Quem pode remover não mudou. Teste: `remover-treino-permissao`.
- **F6 — trava síncrona em Salvar treino** (baixo). É um `useRef` presa ao rascunho salvo: um duplo clique não grava duas vezes. Teste: `trava-salvar-treino`.
- **F7 — 0000 não abre nada depois da troca do PIN** (médio). Foram testadas as 3 entradas, antes e depois da troca. O teste passou de primeira, porque o código já estava certo. Para provar que ele pega o erro, aceitei o PIN antigo de propósito: 2 de 3 falharam. Depois voltei o código. Teste: `pin-administrador-depois-da-troca`.
- **F8 — sobras apagadas** (baixo). Fiz grep antes de apagar. Saíram:
  - o CSS `.al-pin*` (`telas.css`) e `.birth-date-label` (`globals.css`);
  - as funções antigas de tentativas em `acesso-assistido-perfil.mjs`, que só os testes usavam;
  - `gender` em `temporadaAvatarIdentity`.

  Ficou a entrada em `mapa-legado.mjs`, porque a migração ainda usa. O teste das funções apagadas foi reescrito. O `navegador-pin-teclado` foi ajustado à chave atual de tentativas (ele já estava quebrado desde o C3), mas não rodou neste laptop.
- **F9.**
  - (a) «Iniciar restauração segura» agora atualiza «Última cópia». Teste: `ultima-copia-restauracao`.
  - (b) As anotações de exercício dos alunos bloqueiam «Excluir de vez» do exercício, com o rótulo «Anotações de exercício dos alunos». Teste: `referencia-notas-exercicio`.
  - (c) O campo «Número de ciclos» começa vazio e é obrigatório. O resumo mostra «Informe o número de ciclos (de 1 a 20).». Teste: `ciclos-prescricao`.
  - (d) Renomear o aluno atualiza o `studentName` do histórico dele (pelo id) e manda para o servidor antigo. Teste: `historico-renomear-aluno`.
  - (e) Um plano guardado com lista vazia aparece como «Aguardando…», não como «Dados inconsistentes». Teste: `acompanhamento-alunos`.
- **Achado do ensaio, corrigido:** dois computadores que gravavam o MESMO conteúdo (por exemplo, os dois migrando ao abrir o site novo) davam conflito falso. Agora a cópia da nuvem é adotada. Conteúdo diferente continua sendo conflito. Teste: `conflito-conteudo-igual`.

## O que foi visto na tela

Nada. `npm run dev` não sobe neste laptop (Yarn PnP). O erro, do registro `dev-pnp-070422.log`:

> error when starting dev server: Plugin: vite-plugin-cloudflare:dev Error: Failed to load url /.yarn/\_\_virtual\_\_/vinext-virtual-…/vinext/dist/shims/navigation.react-server.js … in virtual:vinext-rsc-entry. Does the file exist?

F1 e F2: **NÃO VERIFICADA NA TELA**. Os outros itens também não foram vistos na tela. Também não rodaram: o build (Rolldown com Yarn PnP) e os testes de navegador.

## Mudanças de aparência para você aprovar (regra 5)

Nenhuma foi aprovada antes. Se quiser outra forma, diga qual.

1. A seção nova «Dados guardados pelo nome» em Segurança dos dados (F1).
2. A tela «Esta versão do site está desatualizada…» com «Tentar de novo» (F2), no mesmo estilo das telas de carga.
3. O botão «Remover treino» some para o professor que não é administrador (F5).
4. O campo de ciclos começa vazio e mostra a frase no resumo (F9c).
5. O rótulo «Anotações de exercício dos alunos» na lista do que impede excluir (F9b).
6. Mensagens novas do «Excluir de vez»: «A nuvem não respondeu. Nada foi excluído ainda…», «Outro computador alterou a lista de alunos ao mesmo tempo…», «A exclusão foi feita neste computador, mas a nuvem não aceitou…», «…mas ainda não chegou à nuvem (sem resposta)…» e «A exclusão parou no meio…».

## Verificação

Risco de cada item, como o pedido definiu: F1, F2 e F4 alto; F7 e F9(a)(b)(d) médio; o resto baixo.

- **Cada item:** o teste foi visto falhando antes da correção e passando depois. A exceção é o F7, explicado acima. Os registros ficam em `%TEMP%\terra-lote\`:

  | Item | Falhou | Passou |
  |---|---|---|
  | F5 e F6 | 070436, 070740 | 070809 |
  | F8 | 071217 | 071233 (87/87) |
  | F9a | 071353 | 071421 |
  | F9b | 072242 | 072303 |
  | F9c | 072413 | 072506 |
  | F9d | 072615 | 072626 |
  | F9e | 072824 | 072833 |
  | Conflito falso | 073113 | 073139 |

- **Ensaio de ponta a ponta** (`tests/ensaio-segundo-lote.test.mjs`), sobre uma CÓPIA em memória dos dados de demonstração, com a nuvem falsa. Cobre:
  - duas «Luiza» com dados antigos pelo nome, cada parte atribuída a uma Luiza diferente;
  - um plano que já existia no destino;
  - uma exclusão interrompida e repetida;
  - uma versão mínima maior que a do app.

  Passou (073124). Foi ele que achou o conflito falso com conteúdo igual.
- **Revisão cega 1** (F1, F2 e F4), por um agente que só recebeu o diff. Corrigi, com o teste visto falhando antes:
  - a corrida da reserva do F4;
  - a lista final não confirmada;
  - o F2 gravando antes de conferir;
  - os registros de outro dono no F1;
  - a mensagem do «Manter».

  Registros: 071625, 071834 e 072025 falharam; 071700 e 072103 passaram.
- **Revisão cega 2** (das correções da 1 e do ensaio). Ela achou que a tela podia dizer «excluído» com o nome ainda na nuvem:
  - o segundo clique sem recarregar era tratado como sucesso;
  - só a lista de alunos era conferida;
  - a confirmação não conferia o conteúdo;
  - o erro no meio deixava dados velhos na tela, que poderiam regravar o nome.

  Corrigido em 160e766. O teste novo `excluir-aluno-confirmacao-total` falhou em 3 de 5 (074102) e depois passou. O caso do segundo clique já passava na função: o erro estava no controlador, que foi corrigido mas não pode ser testado aqui sem navegador. Testes de tudo o que usa os módulos mexidos: 40/40 (074221) e 84/84 (074255).
- **Suíte sem navegador, inteira:**
  - 1ª vez, rapido-073250: 1285 testes, 1281 passam, 3 falham, 1 pulado. As 2 de sempre (`html-renderizado` e `titulo-pagina`, as mesmas do relatório anterior: precisam do build) e a `nuvem-sem-api-d1` (erro meu do F3, corrigido).
  - 2ª vez, depois das correções da revisão 2 (rapido-074509, 254 s): 1290 testes, 1287 passam, 1 pulado; só as 2 falhas de sempre (`html-renderizado.test.mjs:7` e `titulo-pagina.test.mjs:18`).
- **Tipos:** SAIDA=0 (tipos-074410). **Lint:** 0 erros. Os 2 avisos são do `.pnp.cjs`, que só existe neste laptop.

## O que não foi feito e por quê

- **F10:** o pedido mandava não fazer.
- **Fora deste lote, como pedido:**
  - limpar o nome depois do «Excluir de vez»;
  - dados e avatares de demonstração;
  - aba líder;
  - tela da fila de conflitos;
  - consulta somente leitura;
  - vocabulário de jogo;
  - hash do PIN;
  - o «← Menu» fixo;
  - aplicar o 004 ou qualquer SQL.
- **Telas não abertas, build e testes de navegador:** limite do ambiente, descrito acima.

## Achados não corrigidos, com custo

Corrigi agora só o que perdia ou corrompia dado. O resto:

1. **A trava da versão mínima tem frestas** (revisão 1). Custo: 2 a 3 horas.
   - A leitura periódica pula a chave da versão quando ela está na fila ou em conflito.
   - `migrarNavegador` e `recoverPendingRestoration` gravam antes do portão.
   - O IndexedDB (conquistas especiais) não é bloqueado.
   - Uma versão mínima errada só se desfaz com SQL ou com uma versão nova do site.
2. **O GitHub Pages pode responder 405, e não 404, ao `DELETE`** (revisão 1). Vale conferir uma vez no DevTools do site publicado. Tratar 405 como 404 leva cerca de 15 minutos. O DELETE de um registro só (excluir um treino do histórico) tem o mesmo problema: cerca de 20 minutos.
3. **A mensagem «sem resposta» cobre casos demais** (revisão 1). Ela também aparece no envio inicial, no login expirado e na restauração pausada. Separar os textos: cerca de 20 minutos.
4. **Restaurar um aluno arquivado mantém o número reservado.** Isso deixa um buraco na numeração (só aparência). Cerca de 10 minutos.
5. **Gravações antes de a carga da nuvem terminar não entram na fila** (já era assim). O «Excluir de vez» agora se protege disso. Para o resto, ligar o ouvinte assim que o motor é criado leva cerca de 1 hora.
6. **O GitHub Pages guarda o `index.html` por 600 s.** Logo depois de publicar, um computador pode ainda receber a página velha e ver «desatualizada». Esperar alguns minutos e clicar «Tentar de novo» resolve. Não há custo de código.
7. **O teste `navegador-pin-teclado` foi ajustado, mas não rodou.** Rode `npm.cmd run test:navegador` num computador com `node_modules`.

## Decisões que tomei sozinho

- F2: a chave da versão mínima é `exclude` (fora do backup), mas sincroniza. Com a nuvem configurada, abrir o portão só lê a versão.
- F1:
  - a tela agrupa por documento e nome, e entra em envelope `guardado:`;
  - lista também os alunos arquivados;
  - registros com dono conhecido vão para o dono.
- F4:
  - sem a nuvem confirmar a reserva, nada é anonimizado (com a nuvem ligada, não se exclui sem internet);
  - a exclusão confere todos os documentos gravados;
  - a confirmação do motor também envia conteúdo que não passou pela fila.
- F6: a trava fica presa ao objeto do rascunho.
- F9(b): a nota identifica o exercício pelo id ou pelo lugar no treino de referência.
- F9(c): o campo vazio guarda 0, mais o `required` do próprio navegador.
- F9(d): o rótulo novo também vai para o servidor antigo (D1).
- Motor: conteúdo igual não é conflito.
- F8: reescrevi os testes das funções apagadas e ajustei o teste de navegador.

## Calibração

- Código: M-20261216-02 · classe: sessao-longa-alto · projeto: Plataforma Terra · pedido: Opus 5.5 · Alto.
- **Motor que rodou:** Opus 5.5 (`claude-opus-5-5`), o mesmo do pedido, sem troca no meio da sessão. Os revisores cegos herdaram o mesmo modelo. A potência não aparece daqui: [NÃO VERIFICADO].
- **Tempo:** cerca de 68 minutos de relógio, das 06:44 às 07:52.
  - Código: cerca de 40 minutos.
  - Verificação: cerca de 28 minutos (testes, ensaio, suíte e correções das revisões; as revisões correram em paralelo).
- **Voltas:** 1. Você não precisou corrigir o rumo.
- **Testes que falharam por erro meu:** 1, o contrato `nuvem-sem-api-d1`, que a suíte pegou.
- **Erros de julgamento:** 9.
  - Pegos pela revisão cega 1 (4): a corrida da reserva do F4, a lista final sem confirmação, o F2 gravando antes de conferir e os registros de outro dono no F1.
  - Pegos pela revisão cega 2 (3): o segundo clique virando sucesso, só a lista sendo conferida e o conteúdo não conferido.
  - Pego pela suíte (1): o endereço do F3 fora de `historicoTreinosApi`.
  - Pego por mim (1): no F9(c), o aviso ia para a caixa de «sucesso».

  Um motor mais forte talvez evitasse parte do F4, como conferir todos os documentos desde o início. As corridas entre dois computadores só apareceram com a nuvem falsa e latência de propósito.
- **Erros de ferramenta:** 5.
  - O servidor de desenvolvimento não sobe com Yarn PnP (ambiente).
  - Nome de arquivo errado num import (`operacoes-treinos`), pego pelo teste.
  - Por duas vezes, uma função nova ficou entre o comentário de outra e o corpo dela, pego por mim.
  - Duas importações sem uso, pegas pelo lint.
  - Li o registro de um agente ainda vazio.

Motor que rodou: Opus 5.5 · [NÃO VERIFICADO] (pedido: Opus 5.5 · Alto; igual) — suficiente
