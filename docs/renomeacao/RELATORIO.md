# Renomeação do motor — relatório (branch `renomeacao-terra`)

**NÃO faça o merge ainda: avise no chat para o Claude do Vinicius revisar a branch.**

O SQL `002_terminologia.sql` **já foi aplicado** no Supabase real (migration `terra_terminologia_v2`, 13/12). Não
aplicar de novo. Depois da revisão, o que falta está em [Passo manual para o Vinicius/Ricardo](#passo-manual-para-o-viniciusricardo).

Rodada 2: 13/12/2026, nesta máquina. Ela terminou a etapa 4, fez a etapa 5 e refez os portões da etapa 8. O texto
original da rodada 1 (14/12, outra máquina, fuso UTC+8) está intacto no fim, em
[Rodada 1 — registro original](#rodada-1--registro-original). Os caminhos `app/...` citados lá são de antes da
etapa 5: veja o de/para abaixo.

## Resumo

| Etapa | Situação | Commit |
|---|---|---|
| Parte A — manual e trava da porta 5173 | Feita | `9d48198` |
| 0 — linha de base, capturas, backup de demonstração | Feita | `91780ef` |
| 1 — `mapa-legado` + `migrarLegado` | Feita | `22d2146` |
| 2 — migração do navegador, backup novo + leitura do antigo, nuvem sem nomes antigos | Feita | `b5db64c` |
| 3 — identificadores do código em português (API do compilador) | Feita (de/para em `docs/renomeacao/mapa-identificadores.md`) | `c68591f` |
| 4 — rotas em português, links antigos redirecionados, `404.html` | Feita | `4180a33` + correção `a133aa4` |
| 5 — código em `src/` por funcionalidade, nomes de arquivo em português | Feita | `806bd4d` |
| 6 — SQL 002 + 001 | Feita. **Já aplicada no Supabase real em 13/12** (não aplicar de novo) | `6b7f85f` |
| 7 — docs, pacote `terra-treinos`, `.bat`, `NOMENCLATURA.md` | Feita, menos a troca de nome dos arquivos de teste | `67888f4` |
| 8 — portões finais | Feita de novo nesta rodada (abaixo) | `e5662ea`, `f34cb67` |

## Etapa 4 — rotas

- Os endereços ficaram em português e por caminho: `/aluno/:id[/perfil|/treino-de-hoje|/registros|/conquistas]`,
  `/entrar/administrador`, `/entrar/treinador/:id`, `/treinador[/aba]`, `/treinador/treinos/novo`,
  `/treinador/treinos/:id/editar` e `/treinador/alunos/:id/consulta`. A tabela completa está em `docs/TELAS.md` e em
  `docs/PUBLICACAO.md` (seção 7). A regra mora em `src/app/rotas.mjs`.
- Os links antigos (`?area=`, `?papel=`, `?praticante=`…) abrem a mesma tela, e o endereço é reescrito para o novo.
  Um endereço que não existe leva à tela inicial.
- O `build:pages` copia `index.html` para `404.html`, então o F5 em qualquer endereço funciona no GitHub Pages.
- **Correção depois do commit da etapa 4** (`a133aa4`): o portão 5 achou dois botões que montavam o endereço a
  partir do caminho atual. Eram "Voltar ao Acompanhamento", na consulta do Mestre, e "Voltar", na tela de acesso
  negado. Com rotas por caminho, eles levavam a um endereço errado. Agora usam `escreverRota`. Há um teste novo em
  `tests/rotas.test.mjs`, que falhou antes da correção e passou depois.
- Dois testes leem o código e quebraram com as rotas novas: `hall-stage-1-2` e `workout-library-edit-preview`.
  Foram reapontados para o código novo, sem afrouxar. O de `hall-stage-1-2` ganhou também um `doesNotMatch` que
  recusa a forma antiga.
- **`workout-celebration-flow`, rodado sozinho:** falhou 1 vez em 19. A falha foi em "duas conquistas", com 27,7 s;
  a saída do erro não foi guardada. Passou nas outras 18, inclusive 10/10 com o cache do Vite limpo, e passou em
  todas as rodadas da suíte inteira. Como não falha sempre, tratei como instabilidade antiga e não desliguei o
  teste. Não provei que ela já existia na `main`.

## Etapa 5 — de/para das pastas (resumo)

Foram 183 arquivos movidos com `git mv`; o git reconhece todos como renomeação, então o histórico de cada arquivo
segue. Só mudaram os imports e os caminhos citados em comentários. O conteúdo do `002_terminologia.sql` não mudou
(hash `c7d08253…` conferido).

| Antes | Depois |
|---|---|
| `app/page.tsx`, `layout.tsx`, `globals.css`, `rotas.mjs`, `access-control.mjs`, `hooks/` | `src/app/` (`controle-acesso.mjs`) |
| `app/components/*` (Hall, PIN, barra, acesso) | `src/app/telas/` (`TelaSelecaoPerfil`, `PinTela`, `AppTopBar`, `AccessDeniedTela`, `AccessLoadingTela`) |
| módulos e componentes de alunos, treinadores, treinos, exercícios, acompanhamento, gamificação, backup, nuvem | `src/funcionalidades/<área>/` (regras) e `src/funcionalidades/<área>/componentes/` (telas) |
| `mapa-legado`, `migracao-navegador`, `privacy-migrations`, `app-storage`, `storage`, `initial-data` | `src/compartilhado/armazenamento/` (`migracoes-privacidade`, `armazenamento`, `dados-iniciais`) |
| normalizadores, utilitários, `asset-url`, tipos, PIN/menu/janelas | `src/compartilhado/{utilitarios,tipos,ui}/` |
| estilo do Grimório | `src/tema/grimorio/` (`telas.css`, `tokens.css`) |
| `supabase/001_schema.sql` | `supabase/migrations/001_esquema.sql` (conteúdo igual) |
| `docs/STAGE-1.7-CLOSURE.md`, `docs/STAGE-1.8-CLOSURE.md` | `docs/historico/` |

- A lista arquivo por arquivo sai de `git show --stat -M 806bd4d`. O mapa por área está em `CLAUDE.md` > "Mapa de pastas".
- `tests/helpers/app-source.mjs` passou a ter duas listas explícitas. `DENTRO` tem os 56 arquivos que formam o
  "código do app", na mesma ordem de antes. `FORA` tem os outros `.ts`/`.tsx`. O helper dá erro se aparecer em
  `src/` um arquivo sem classificação. Explicação em `docs/TESTES-QUE-LEEM-O-CODIGO.md`.
- `db/`, `drizzle/`, `worker/`, `build/` e `.openai/` não foram movidos (no `worker/` e no `scripts/` só mudou um
  comentário com caminho).
- **`.vinext/`**: tinha 13 arquivos de fonte Geist que nenhuma tela usa. Tirei a pasta do git e a pus no
  `.gitignore`. O build passa sem ela e não a recria, e o Pages caiu de 380 para 369 arquivos. As fontes não
  aparecem em nenhuma das 38 capturas.

## Portões da etapa 8 (rodada 2, saída real)

**1. Comandos** (13/12, depois da correção dos botões):

```
npm.cmd run typecheck   -> 0
npm.cmd run lint        -> 0 (0 erros, 0 avisos; inclui docs/renomeacao/roteiros/)
npm.cmd run build       -> 0 ("Validated Sites artifact: ESM Worker default.fetch and hosting manifest are present.")
npm.cmd run test:all    -> tests 1667 | pass 1666 | fail 0 | cancelled 0 | skipped 1 | 129 s
npm.cmd run build:pages -> 0 ("Build do Pages pronto em dist\client/ (369 arquivos)."), 404.html igual a index.html
npm.cmd run build       -> 0 (refeito depois, para o dist/ voltar a ser o do Worker)
```

- Linha de base desta rodada, depois de `npm ci` e antes de mexer em código: 1666 testes, 1665 passam, 0 falham,
  1 pulado.
- O teste a mais é o novo de `rotas.test.mjs`.
- O pulado é o do índice do Pages, que pede `build:pages` antes. Rodado depois do `build:pages`, ele passa.

**2. Interface igual** (`docs/renomeacao/depois/`, 38 telas, 1440 e 390 px):

- Comparei com o site antigo (`main` `ad78ba2`, build local) e com o site novo, os dois servidos pelo mesmo
  servidor estático.
- **Texto (`innerText`): 38/38 idênticos.**
- **Pixels: 33/38 idênticos.** As 5 diferentes são `04-1440` (7 px), `14-390` (6 px), `16-1440` (20 px), `16-390`
  (47 px) e `17-390` (3 px). Duas capturas do site ANTIGO diferem nessas mesmas 5 telas, então é ruído da captura.
  Os 353 arquivos de imagem do site são byte a byte iguais.
- Comparado com as capturas "antes" de 13/12, feitas na outra máquina: texto 34/38. As 4 diferenças são só
  horário e data, por causa do fuso da outra máquina (UTC+8): "19:30" contra "08:30" e "Último: 14/12" contra
  "13/12". O site antigo, capturado hoje aqui, mostra exatamente o mesmo que o novo.
- Arquivos: `comparacao-*.txt`, `log-captura-final.txt`. A rodada anterior foi guardada em `depois/rodada-13-12/`.

**3. Migração no mesmo navegador** (`portao3-migracao-no-chrome.txt`). Abri o site antigo, carreguei os dados de
demonstração e, no mesmo perfil do Chrome e no mesmo endereço, abri o site novo:

- as 19 chaves `rpg-terra-*` continuaram intactas, na abertura e no fim;
- foi gravada a marca `terra-migracao-v1 {"v":1,"copiadas":19}`;
- as 19 cópias `terra-*` têm conteúdo idêntico ao das antigas;
- 11/11 telas com texto IGUAL ao do site antigo;
- o PIN da Ana, o avatar e a carga de 42,5 kg continuaram no lugar.

**4. Backup** (`portao4-backup.txt`, tudo pela tela):

- **A)** `backup-antigo-demo.rpgterra` restaurado no site antigo e no novo dá as mesmas contagens: praticantes 8,
  treinos 6, exercícios 14, histórico 3, cargas 0, planos de ciclo 8, inventário 2, frequência 6, registros 8. O
  conteúdo é igual em 8/8, e o site novo não gravou nenhuma chave `rpg-terra-*`.
- **B)** Num navegador com o backup antigo restaurado, o site novo gerou `terra-backup-20261213-235114.terra`
  (82.403 bytes). Restaurado num navegador limpo, deu as mesmas contagens e conteúdo igual em 8/8.

**5. Rotas no build do Pages servido localmente** (`portao5-rotas.txt`): **43 verificações, 0 falhas.**

- Todas as rotas novas abrem direto, como num F5, na tela e na aba certas depois do PIN.
- F5 quando já se está dentro do app funciona.
- O criador de treino funciona, tanto para treino novo quanto para editar.
- A consulta do Mestre sem liberação mostra a tela certa, e o Voltar corrigido funciona.
- `/administracao`, endereço inexistente e aba inexistente levam à tela inicial.
- Treinador inexistente mostra a tela de acesso negado.
- Os 10 links antigos abrem as mesmas telas do site antigo e são reescritos para o endereço novo.

**6. Busca final de nomes antigos**: em `src/`, `scripts/`, `package.json`, configs e `.github`. Resultado em
[Sobras de nomes antigos](#sobras-de-nomes-antigos-e-por-quê).

Os roteiros que geraram os portões 2 a 5 estão em `docs/renomeacao/roteiros/`, com um LEIA-ME de como rodar.

## O que NÃO foi possível

- **Nomes dos arquivos de teste** continuam em inglês (`tests/*.test.mjs`). `CLAUDE.md`, os docs e a lista de
  testes do checkpoint citam esses nomes. Trocar é mecânico, mas mexe nos 87 arquivos de teste e na documentação. Custo:
  uma rodada curta, sem risco para dado.
- **Prova de que a instabilidade do `workout-celebration-flow` já existia na `main`**: não fiz. Seria rodar o teste
  ~20 vezes na `main`. Custo: ~15 min.
- **Comentário do `002_terminologia.sql`** ainda cita `app/mapa-legado.mjs`, que agora é
  `src/compartilhado/armazenamento/mapa-legado.mjs`. Não mexi, porque o 002 já está aplicado e não se altera. O
  comentário não muda nada no banco.
- **Bancos IndexedDB** (`rpg-terra-special-achievements-v1`, `rpg-terra-data-recovery-v1`): mantidos. Renomear
  exigiria copiar as imagens de um banco para outro. Documentado em `docs/NOMENCLATURA.md`.
- **Campos e valores dentro dos dados salvos** (`practitionerId`, `tier`, `"guild-master"`, `counselor`,
  `escudeiro`…) e **IDs de registros**: não renomeados, por regra (abaixo).

## Sobras de nomes antigos (e por quê)

Busca em `src/`, `scripts/`, `package.json`, configs e `.github` (testes, fixtures e docs ficaram fora da contagem):

| Termo | Arquivos | Ocorrências | Onde estão e por quê |
|---|---|---|---|
| `rpg-terra` / `rpgterra` | 15 | 89 | Fica de propósito por quatro motivos. **(i) O mapa**: `mapa-legado.mjs` (58). **(ii) O formato antigo de backup**: `backup-legado.mjs`, `contrato-backup.mjs`, `scripts/import-backup.mjs`. **(iii) Filtros que impedem subir nome antigo à nuvem ou que procuram chaves proibidas antigas**: `importacao-nuvem.mjs`, `migracoes-privacidade.mjs`, `limpeza-conquistas-legadas.mjs`. **(iv) Os nomes dos bancos IndexedDB**: `conquistas-especiais.mjs`. Há ainda **texto visível**: "Selecione um arquivo com extensão .rpgterra." (`verificacao-backup.mjs`), que só aparece com extensão errada; trocar é decisão de aparência do Vinicius. |
| `guild-master` / `guildMaster` | 25 | 92 | O valor salvo `"guild-master"` (67 vezes entre aspas) é o papel do administrador gravado nos perfis e o parâmetro interno `papel=guild-master` dos links antigos, que precisam continuar abrindo. Aparece também em classes CSS (`globals.css`, `telas.css`); a interface não podia mudar. `guildMasterProfile` (9) é um campo de dado salvo. |
| `counselor` | 22 | 70 | Valor salvo do papel de treinador e campo `counselorId` (11). Inclui o ID `counselor-initial`, um ID de registro. |
| `practitioner` | 67 | 853 | Quase tudo é campo de dado salvo: `practitionerId` (319), `practitionerIds` (50), `practitionerName` (20). Há ainda IDs (`practitioner-ana`…), chaves dos documentos na nuvem e 229 classes CSS. Renomear campo salvo exigiria migrar o conteúdo de cada documento, e a regra é não fazer isso. |
| `teacher` | 20 | 266 | Classes CSS (99 nas folhas de estilo) e valores salvos. Só 3 são identificadores de código (`setTeachers`). |
| `escudeiro` / `aventureiro` / `lendario` | 16 | 97 | Valores salvos do nível (`tier`) e classes CSS de cor de cada nível. |

Não sobrou nenhum identificador de código com os nomes antigos de motor: `RPGTerraApplication` virou
`AplicacaoTerra` na etapa 3 e só é citado num comentário. O texto "RPG TERRA" na tela também não mudou, porque é
interface.

## O que foi testado com dado real vs demonstração

- **Só demonstração.** Os testes usaram três tipos de dado: o backup `docs/renomeacao/backup-antigo-demo.rpgterra`
  (senha `senha-teste-demo-2026`), os dados de exemplo do próprio app e os dados sintéticos dos testes.
- Procurei um backup real (`*.rpgterra` e `*.terra`) em Downloads, Área de Trabalho e Documentos e não encontrei.
- **Nenhum dado real** foi lido, copiado ou alterado.
- O Supabase real **não foi tocado nesta rodada**: nenhum SQL e nenhum `smoke:nuvem`. A nuvem foi testada com o
  Supabase falso dos testes. O build do Pages com nuvem usou só a chave publicável do `.env.cloud.local`.

## Achados (não corrigidos: não perdem dado nem bloqueiam o uso), com custo

- **Depois de restaurar um backup, o app às vezes vai para `/`**: no Pages isso fica fora de
  `/Plataforma-de-treinos`. O problema já existia na `main`: `location.assign("/")` em
  `src/funcionalidades/backup/componentes/DataSecurityBackup.tsx`. Os dados ficam restaurados, mas a pessoa tem de
  reabrir o link do site. Correção: 1 linha (`escreverRota({}, baseDoSite())`) + teste. Custo: pequeno. Recomendo
  na próxima rodada.
- **F5 dentro do aluno pede o PIN de novo**. O treinador fica na aba depois do F5. Não conferi se o site antigo fazia
  o mesmo com `?praticante=` [NÃO VERIFICADO]. Custo para conferir: ~15 min.
- **`workout-celebration-flow` instável**: falhou 1 vez em 19 rodado sozinho (acima). Não desligado.
- **Espaço do navegador**: a migração duplica os dados no `localStorage`, porque as chaves antigas ficam. O risco
  está descrito na rodada 1 e não mudou. O tamanho real dos dados do Ricardo segue [NÃO VERIFICADO].
- **Ordem dos portões**: o `build:pages` sobrescreve `dist/`. Se o `test:all` rodar depois dele, `page-title` e
  `rendered-html` falham com "worker.fetch is not a function". Refaça `npm.cmd run build` antes do `test:all`.

## Passo manual para o Vinicius/Ricardo

O 002 **já está aplicado** no Supabase real (13/12). Não aplique de novo. Falta só:

1. O Claude do Vinicius revisa a branch. Depois disso, **fazer o merge** do PR `renomeacao-terra`; o site do Pages
   é publicado sozinho.
2. Ricardo ou Vinicius rodam `npm.cmd run smoke:nuvem`. O comando pede o login no terminal, sem eco.
3. Em cada computador, abrir o site uma vez: a cópia das chaves é automática. Depois, fechar as abas antigas.
4. Se houver atalho na área de trabalho para `INICIAR-RPG-TERRA.bat`, refazer apontando para `iniciar.bat`.

## Calibração do motor

- Código: **M-20261213-19**. Classe: sessao-longa-alto. Projeto: Plataforma de treinos.
- Pedido: Opus 5.5 · Alto.
- Rodou: Opus 5.5 (`claude-opus-5-5`), lido do contexto. Potência: [NÃO VERIFICADO]. Nesta mesma sessão o modelo
  foi trocado antes com `/model opus`.
- Pedido × rodou: modelo igual; a potência não pôde ser conferida.
- **Tempo**, estimado pelos horários dos commits; o início exato da sessão é [NÃO VERIFICADO]:
  - código (fim da etapa 4 + etapa 5): ~45 min;
  - verificação (testes, capturas e portões 1 a 6): ~50 min.
- **Voltas**: 4.
  - Roteiro de captura: o clique no cartão abria uma aba nova.
  - Portão 4: o primeiro backup novo foi gerado num navegador limpo, o que tornava a comparação errada; refeito.
  - Portão 5: rótulo duplicado de aba e sessão que sobrou entre testes.
  - Avisos de lint nos meus roteiros.
- **Falhas de teste causadas por mim**: 9, em 5 arquivos de teste, depois da mudança de pastas. Eram esperadas,
  porque os testes leem caminhos; foram reapontadas sem afrouxar. Antes disso, 2 da etapa 4 que vinham da sessão
  anterior.
- **Erros de julgamento**: 3.
  - Os botões de voltar da etapa 4 montavam o endereço pelo caminho; quem achou foi o portão 5.
  - A comparação errada do portão 4 B.
  - 2 imports sem uso nos roteiros.
- **Erros de ferramenta**: 4.
  - `git fetch` parado à espera de senha.
  - Falta de python.
  - Fim de linha CRLF quebrando edições.
  - `git stash --staged` criou um stash sem tirar os arquivos do índice; conferi que o conteúdo já estava no
    commit e descartei.
- **Decisões fora do pedido**:
  - corrigir os botões de voltar, que eram regressão da própria etapa 4;
  - tirar o `.vinext/` do git, que o pedido permitia;
  - guardar os roteiros dos portões em `docs/renomeacao/roteiros/`.

```csv
data,codigo,projeto,classe,pedido,rodou,potencia_vista,tempo_codigo_min,tempo_verificacao_min,voltas,erros_julgamento,erros_ferramenta,veredito
2026-12-13,M-20261213-19,Plataforma de treinos,sessao-longa-alto,Opus 5.5 · Alto,Opus 5.5 (claude-opus-5-5),[NÃO VERIFICADO],45,50,4,3,4,suficiente
```

---

## Rodada 1 — registro original

> Texto da rodada 1 (14/12, outra máquina), mantido como foi escrito. **Superado em dois pontos**:
> - o 002 **já foi aplicado** em 13/12, então os trechos que mandam aplicá-lo não valem mais (não aplicar de novo);
> - as etapas 3, 4 e 5 foram feitas na rodada 2.
>
> Os caminhos `app/...` são de antes da etapa 5.

~~**NÃO faça o merge antes de aplicar o SQL.** O banco real hoje só aceita chaves `rpg-terra-*`. O app novo grava
`terra-*`. Primeiro o Claude do Vinicius aplica `supabase/migrations/002_terminologia.sql` pelo conector (passo a
passo em `supabase/LEIA-ME.md`), depois o merge.~~ *(superado: 002 já aplicado em 13/12)*

### Resumo

| Etapa | Situação |
|---|---|
| Parte A — manual e trava da porta 5173 | Feita (commit `9d48198`) |
| 0 — linha de base, capturas, backup de demonstração | Feita (`docs/renomeacao/antes/`, `backup-antigo-demo.rpgterra`) |
| 1 — `mapa-legado` + `migrarLegado` | Feita (`app/mapa-legado.mjs`) |
| 2 — migração do navegador, backup novo + leitura do antigo, nuvem sem nomes antigos | Feita |
| 3 — renomear identificadores do código (API do TypeScript) | **Não feita** (ver abaixo) |
| 4 — rotas em português, redirecionamentos, 404.html | **Não feita** |
| 5 — pastas em `src/` | **Não feita** |
| 6 — SQL 002 + 001 atualizado, testados em PGlite | Feita. **Não aplicada no Supabase real.** |
| 7 — docs, pacote `terra-treinos`, `.bat`, `NOMENCLATURA.md` com teste | Feita, menos a troca de nome dos arquivos de teste |
| 8 — portões finais | Feita (resultados abaixo) |

### O que mudou (em linguagem simples)

- **Chaves do navegador**: as 37 chaves `rpg-terra-*` ganharam nomes em português (`terra-alunos`,
  `terra-historico-treinos`…). Lista completa em `docs/NOMENCLATURA.md`. Um teste confere que essa página e o código batem.
- **Migração em cada computador** (`app/migracao-navegador.mjs`): ao abrir o site, ANTES de tudo, o app copia cada
  chave antiga para a nova pelo `appStorage`, confere a cópia e só então grava a marca `terra-migracao-v1`.
  **Nada é apagado**: as chaves antigas continuam no navegador. Se a cópia falhar no meio, a marca não é gravada,
  aparece o aviso de bloqueio que já existia e, na próxima abertura, a cópia é refeita a partir das antigas.
  A fila e a base da nuvem também são copiadas, com os nomes traduzidos por dentro, para que uma alteração ainda não
  enviada continue na fila.
- **Restauração interrompida no app antigo** (caso raro): o registro é conferido, convertido e regravado com um id
  novo; o antigo fica intacto. Testado.
- **Backup**: sai no formato novo (`terra-backup-AAAAMMDD-HHMMSS.terra`). Os backups antigos (`.rpgterra`) **continuam
  sendo lidos para sempre** (`app/backup-legado.mjs`). Primeiro os hashes são conferidos como foram gravados, depois o
  backup é convertido e passa pela validação completa. As constantes do formato antigo levam o comentário
  "NÃO renomear: contrato de leitura de backups antigos".
- **Nuvem**: o envio inicial, o envio de backup e `scripts/import-backup.mjs` nunca sobem nomes antigos
  (`documentosComNomesNovos` em `app/cloud-import.mjs`, testado).
- **SQL 002** (`supabase/migrations/002_terminologia.sql`):
  - passa a aceitar `terra-*`;
  - copia cada documento (e as 30 versões anteriores) para o nome novo, mantendo a **versão**;
  - até o merge, repete no nome novo cada gravação que o site antigo fizer (espelho de transição);
  - as views de leitura passam a usar os nomes novos.
  Não apaga linha, não muda tabela, coluna nem RLS. Foi testado só em Postgres em memória, partindo do esquema
  exatamente como foi aplicado em 12/12 (`tests/fixtures/`).
- **Pacote** `terra-treinos`; **atalhos** `iniciar.bat` e `validar.bat` (antes `INICIAR-RPG-TERRA.bat` e `VALIDAR-RPG-TERRA.bat`).
- **A interface não mudou.** Comparação de 38 telas (1440 e 390) do site estático antes e depois:
  - texto (`innerText`): **38/38 idênticos**;
  - pixels: 35/38 idênticos. As 3 diferentes (PIN do treinador a 390; Conquistas a 1440 e a 390) diferem igualmente
    entre duas capturas do site ANTIGO, com os mesmos números (198 e 4.306 pixels): é ruído da captura (cursor
    piscando, animação), não mudança. Depois × repetição do antigo: 37/38 idênticos.
  - Arquivos em `docs/renomeacao/depois/comparacao-pixels-*.txt`.

### O que NÃO foi possível

- **Etapa 3 (identificadores do código)**, **etapa 4 (rotas em português com redirecionamento e 404.html)** e
  **etapa 5 (pastas em `src/`)** não foram feitas. Motivo: o centro do bloco era não perder dado. Gastei a sessão em
  chaves, migração, backup e SQL, que são o que mexe em dado real. Cada uma das três mexe em centenas de arquivos e
  pede sua própria rodada de capturas. Feitas às pressas, viriam sem a mesma verificação. Hoje as rotas continuam as
  mesmas (`?area=`, `?papel=`, `?praticante=`…), então **links antigos seguem funcionando**: conferido por HTTP no site
  novo (200 em `/`, `?papel=guild-master`, `?area=criador-treino`, `?praticante=x`; 404 em caminho inexistente).
- **Nomes dos arquivos de teste** continuam em inglês. Eles acompanham os nomes dos módulos (etapa 3), e
  `CLAUDE.md` e `docs/TESTES-QUE-LEEM-O-CODIGO.md` citam esses nomes.
- **Campos e valores dentro dos documentos** (JSON), IDs, papéis e avatares: não renomeados (`migrarValor` copia byte a
  byte; IDs reais não se renomeiam por regra).
- **Bancos IndexedDB** (`rpg-terra-special-achievements-v1`, `rpg-terra-data-recovery-v1`): mantidos. Renomear exigiria
  copiar imagens entre bancos. Está documentado em `docs/NOMENCLATURA.md`.

### Sobras (busca final por `rpg-terra`, `rpgterra`, `RPG-TERRA`, `RPGTerra` no código)

Todas de propósito, menos as duas últimas:

| Onde | O quê | Por quê |
|---|---|---|
| `app/backup-contract.mjs`, `backup-compatibility.mjs`, `backup-legado.mjs`, `backup-verification.mjs`, `DataSecurityBackup.tsx`, `scripts/import-backup.mjs` | `rpg-terra-backup`, `rpg-terra-encrypted-backup`, `rpg-terra-canonical-json-v1`, `application/vnd.rpg-terra.backup+json`, `.rpgterra` | Contrato de leitura dos backups antigos |
| `app/backup-export.mjs` | prefixo `rpg-terra-` na auditoria | Uma chave antiga desconhecida continua bloqueando o backup |
| `app/cloud-import.mjs`, `app/migracao-navegador.mjs` | `rpg-terra-` | Filtro que impede subir nome antigo; comentário |
| `app/special-achievements.mjs`, `app/backup-restoration.mjs` | bancos IndexedDB | Mantidos (acima) |
| `app/privacy-migrations.mjs`, `app/legacy-achievements-cleanup.mjs` | chaves proibidas antigas | A limpeza de privacidade procura o nome antigo |
| `app/mapa-legado.mjs`, testes, `tests/fixtures/` | nomes antigos | É o próprio mapa e os testes do formato antigo |
| `app/page.tsx`, `app/hooks/use-app-controller.tsx` | identificador `RPGTerraApplication` | **Etapa 3, não feita** |
| `app/backup-verification.mjs` | mensagem "Selecione um arquivo com extensão .rpgterra." | **Texto visível**: a interface não podia mudar. A mensagem só aparece com extensão errada e hoje `.terra` também é aceito. Trocar o texto é decisão do Vinicius. |

O texto "RPG TERRA" na tela (17 ocorrências) não mudou: é interface.

### [CONFIRMAR] — o que conferi no código

- **O código usa a tabela `workout_history_entries`?** Sim: `app/cloud-remote.mjs:41` (leitura e gravação da
  sincronização) e `app/cloud-import.mjs:181` (envio de backup). Por isso os nomes de tabela não mudaram.
- **O banco real aceita `terra-*` hoje?** Não: `app_documents_key_format` aceita só `^rpg-terra-…` (001 aplicado).
  O teste `tests/supabase-terminologia.test.mjs` mostra a recusa antes do 002 e a aceitação depois.

### Dado real × demonstração

- Tudo o que foi testado usou **dado de demonstração**: o backup `docs/renomeacao/backup-antigo-demo.rpgterra` (gerado
  pelo app antigo a partir dos dados de exemplo; senha `senha-teste-demo-2026`), dados sintéticos dos testes e o
  Postgres em memória (PGlite).
- **Nenhum dado real** foi lido, copiado ou alterado. O Supabase real não foi tocado (nenhum SQL, nenhum
  `smoke:nuvem`). O navegador do Ricardo não foi aberto.
- Prova num Chrome de verdade (`docs/renomeacao/depois/migracao-no-chrome.txt`), com as 19 chaves antigas do backup de
  demonstração:
  - 19/19 copiadas e 19/19 antigas intactas;
  - marca gravada e nenhum aviso de bloqueio;
  - a segunda abertura não muda nada;
  - a tela inicial mostra os mesmos 6 praticantes que o site antigo mostrava com os mesmos dados.
- O backup gerado pelo site novo durante a captura tem 19 documentos e as mesmas contagens do backup antigo de
  demonstração (8 praticantes, 14 exercícios, 6 treinos, 8 planos de ciclo, histórico de 3 praticantes), só com nomes novos.

### Riscos que ficam

- **Espaço do navegador**: a migração duplica os dados no `localStorage` (as antigas ficam). Os navegadores dão cerca
  de 5 MB. Se os dados de um computador passarem de mais ou menos metade disso, a cópia falha por falta de espaço:
  aparece o aviso de bloqueio e nada é perdido, mas o app não abre ali até liberar espaço. O tamanho real dos dados do
  Ricardo é [NÃO VERIFICADO]. O aviso de bloqueio fala em "arquivo pré-restauração": é o texto que já existia; mudar é
  decisão de aparência.
- **Aba antiga aberta depois do merge**: o que ela gravar fica nas chaves antigas do navegador e, na nuvem, só no nome
  antigo, se o nome novo já tiver andado. Feche as abas antigas depois do merge.
- Aviso do React sobre chave duplicada "0", visto na captura da etapa 0: é anterior a esta branch.

### Passo manual

1. *(SUPERADO: o 002 já foi aplicado em 13/12; não aplicar de novo.)* ~~**Claude do Vinicius, pelo conector do Supabase:** seguir `supabase/LEIA-ME.md` → "Renomeação":
   - conferir a lista de chaves;
   - aplicar o `002_terminologia.sql`;
   - rodar a consulta de conferência (todas `igual = true`, versões iguais).~~
2. Só então **fazer o merge** do PR `renomeacao-terra`.
3. Ricardo ou Vinicius rodam `npm.cmd run smoke:nuvem` (ele agora usa o documento `terra-teste-nuvem`, que o banco só
   aceita depois do 002).
4. Em cada computador, abrir o site uma vez: a migração é automática. Fechar abas antigas.
5. Se houver atalho na área de trabalho para `INICIAR-RPG-TERRA.bat`, refazer apontando para `iniciar.bat`.

### Parte A — trava da porta 5173 (saída real do teste)

```
1) porta livre: GET http://localhost:5173/ -> 200 | linha do Vite: (sem linha Local)
2) porta ocupada: saída do dev = 1 | mensagem: Error: Port 5173 is already in use
   abriu em outra porta? não
3) nada escutando na 5173 ao fim
```

O teste `tests/porta-local.test.mjs` falhou sem a trava (1 passa, 1 falha) e passou com ela.

### Portões finais (saída real)

```
npm.cmd run typecheck   -> 0
npm.cmd run lint        -> 0 (0 erros, 0 avisos)
npm.cmd run build       -> 0
npm.cmd run build:pages -> 0 (380 arquivos em dist/client)
npm.cmd run test:all    -> tests 1644 | pass 1642 | fail 2 | skipped 0
```

As 2 falhas (`page-title` e `rendered-html`: "worker.fetch is not a function") vêm da ordem dos portões: o
`build:pages` rodou depois do `build` e sobrescreveu `dist/`, e esses dois testes leem o Worker do `build` normal.
Refeito o `npm.cmd run build`, os dois rodaram sozinhos: `tests 4 | pass 3 | fail 0 | skipped 1` (o pulado é o do Pages,
que pede `build:pages`). Na etapa 2 (sem `build:pages` antes), o `test:all` deu 1636 testes, 1634 passam; a única falha
foi do teste do SQL rodando enquanto eu editava o 001, e ela passa sozinha (17/17).

Linha de base (clone limpo da `main`, antes de tudo): 1630 testes, 1627 passam, 2 falhas (teste de navegador frio), 1 pulado.

Motor que rodou: Opus 5.5 · [NÃO VERIFICADO] (pedido: Opus 5.5 · Alto; igual) — suficiente

> **Nota (2026-12-14, lote limpeza-testes):** os arquivos de teste citados aqui foram renomeados para nomes em português. O texto acima ficou como estava na época; o de/para está em `docs/limpeza-testes/MAPA-NOMES-TESTES.md`.
