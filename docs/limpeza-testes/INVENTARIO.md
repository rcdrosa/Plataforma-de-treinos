# Inventário dos testes que leem o código (lote "limpeza-testes", 14/12/2026)

O que é: a classificação de cada `test(...)` dos 87 arquivos de `tests/`, feita lendo cada teste. A coluna "cobre"
nomeia o teste que EXECUTA o comportamento (arquivo › nome do teste). As provas por mutação estão em `PROVAS.md`.
O que mudou durante a execução está anotado em [Correções durante a execução](#correções-durante-a-execução), no fim.

## Categorias

| Cat. | Significado | Ação |
|---|---|---|
| **C** | Contrato: segredos e chaves proibidas, esquema SQL, mapa legado, formato de backup, CI, `package.json`, build do Pages, `404.html`, porta única do `localStorage`, arquivos de `public/` | Mantém como está |
| **B** | Só confere que um trecho existe, e outro teste que EXECUTA falharia se o comportamento quebrasse (nomeado) | Apaga |
| **P** | Regra num módulo importável | Reescreve chamando a função com entradas reais; apaga o de texto |
| **N-alto** | Regra só na tela, risco alto (dado, PIN, sessão, permissão, gravação) | Teste de navegador novo (`tests/helpers/browser.mjs`) |
| **N-baixo** | Regra só na tela, risco baixo (texto, rótulo, classe CSS, ordem visual) | Apaga; fica na lista "sem cobertura, risco baixo, aceito" |
| **O** | Ordem/contagem de texto | Apaga, salvo se a ordem é o contrato (vira teste de módulo ou navegador) |
| **E** | Já executa código de verdade (não lê texto) | Fica. Não estava na lista do pedido; entra para a tabela ficar completa |

"Misto": o teste executa E lê texto; a categoria vale para a parte de texto ("apagar só as asserções de texto").

## Decisões do coordenador (tomadas sobre as dúvidas dos inventários)

1. **"Não toca o navegador" agora é executado, não lido.** Vários testes afirmavam por regex que um módulo não usa
   `localStorage`/`window`/relógio. No Node 26 `localStorage` é `undefined` (não `ReferenceError`), e o teste C de
   `cloud-sync` ignora `.mjs`: um módulo com `globalThis.localStorage?.setItem(...)` passaria. Criei
   `tests/helpers/armadilha-navegador.mjs`, que faz o acesso a `localStorage`, `sessionStorage`, `window`, `document`,
   `indexedDB` e `fetch` lançar erro e o registra. Os B de "pureza" só valem com um teste que roda o módulo armado.
2. **Nada em `src/` muda para facilitar teste.** Onde a regra só pode ser testada extraindo código de `src/`
   (ordem "hidratar → ligar a fila" da nuvem; sequência migração → recuperação na abertura), o teste de ordem fica
   como está (registrado como O-contrato mantido) ou a cobertura parcial é aceita e registrada.
3. **Conquista especial concedida pelo Mestre** (XP de dado salvo): teste de navegador com envio do PNG pelo
   DevTools (`DOM.setFileInputFiles`), sem extrair código.
4. **Sem carregador especial para `.ts` no Node** (`normalizadores.ts`, `dados-iniciais.ts`): os dois casos ficam
   N-baixo.
5. **`achievement-catalog-stage-1-4-1.test.mjs` importava 22 outros arquivos de teste**, que por isso rodavam duas
   vezes no `test:all`. Os `import` saem; cada teste continua rodando uma vez.
6. **Testes E que não testam nada** (5 em `exercise-library-core` e `exercise-notes`, achados no inventário G6): fora
   do escopo (não leem código). Ficam, e vão para o relatório.
7. **Mutação que nenhum teste pega** numa defesa redundante (o botão já fica desabilitado, a guarda já é testada em
   outro lugar): aceita como risco baixo e registrada em `PROVAS.md`.
8. **Ordem "gravar a conclusão antes de avaliar conquistas"** (`free-workout-selection`): coberta pelo fluxo de
   navegador de conquistas (falha de gravação não concede conquista), um só para as duas áreas.

## Tabelas por área

As seis tabelas abaixo foram feitas por área, em paralelo; cada uma traz também os fluxos de navegador propostos,
os testes P e as mutações planejadas.

### Backup, nuvem, contratos e infraestrutura

Legenda: "misto" = o teste executa código E lê texto; a ação vale só para as asserções de texto, a parte que executa fica.
Fluxos de navegador F1–F5 descritos na lista 1. Nome com "…" = abreviado.

| arquivo | teste | cat | ação | motivo | cobre (arquivo › teste) |
|---|---|---|---|---|---|
| backup-export | catálogo cobre políticas e inclui teste | C | manter | catálogo do backup (contrato de chaves) | — |
| backup-export | journals bloqueiam somente operação real | E | manter | executa auditLocalStorage | — |
| backup-export | chave futura e legado bloqueiam sem conteúdo | E | manter | executa | — |
| backup-export | chaves desconhecidas são reunidas e a mensagem expõe somente nomes técnicos | E | manter | executa | — |
| backup-export | mensagens distinguem chave, formato, versão, serialização e banco | E | manter | executa | — |
| backup-export | canonicalização é determinística e fiel | C | manter | formato de backup | — |
| backup-export | canonicalização rejeita incompatíveis | E | manter | executa | — |
| backup-export | SHA-256 e base64 são estáveis | E | manter | executa | — |
| backup-export | captura preserva bytes e não escreve | E | manter | executa (storage cujo setItem lança) | — |
| backup-export | marcador legado de seed de teste é preservado exatamente, identificado e hasheado | E | manter | executa | — |
| backup-export | ausência do marcador não o recria nem executa seed | E | manter | executa | — |
| backup-export | prefixo demo não libera outra chave | E | manter | executa | — |
| backup-export | IndexedDB coleta stores em readonly, ordena e incorpora imagem uma vez | E | manter | executa (fake só tem getAll; modes=["readonly"]) | — |
| backup-export | IndexedDB recusa grant órfão, store ausente e versão futura | E | manter | executa | — |
| backup-export | payload inclui contrato, assets e banco vazio | C | manter | formato do backup | — |
| backup-export | criptografia aprovada recupera round-trip sem expor conteúdo | C | manter | formato/cripto do backup | — |
| backup-export | salt, IV e ciphertext são aleatórios | E | manter | executa | — |
| backup-export | adulteração do ciphertext ou cabeçalho falha | E | manter | executa | — |
| backup-export | arquivo único tem nome UTC e resumo impessoal | E | manter | executa | — |
| backup-export | bloqueio anterior à criptografia não produz arquivo parcial nem inclui senha no erro | E | manter | executa | — |
| backup-export | interface restringe acesso e preserva exportação | N-alto | apagar; substituir por F2 | permissão (só Mestre autorizado exporta), senha limpa após gerar; `localStorage.clear` já barrado pelo C de cloud-sync | (F2) |
| backup-export | exportador é somente leitura | B | apagar | o storage e o IndexedDB falsos dos testes lançam/não têm método de escrita | backup-export › "captura preserva bytes e não escreve"; backup-export › "IndexedDB coleta stores em readonly, ordena e incorpora imagem uma vez" |
| backup-export | nome usa UTC | E | manter | executa | — |
| backup-export | backup guarda escolhas de café e chá no histórico completo | E | manter | executa | — |
| backup-export | backup preserva metadados de treino parcial sem mudar contrato | E | manter | executa | — |
| backup-restoration | contrato registra journal bloqueante e banco técnico isolado | C | manter | catálogo/nome do banco de recuperação | — |
| backup-restoration | confirmação exige frase exata e as duas caixas atuais | E | manter | executa | — |
| backup-restoration | preparação valida candidato e produz backup externo verificável | E | manter | executa | — |
| backup-restoration | preparação recusa senha errada, outra aba e journal concorrente | E | manter | executa | — |
| backup-restoration | cancelamento descarta candidato, senha e backup em memória | E | manter | executa | — |
| backup-restoration | substituição integral aplica presentes, remove ausentes e preserva dado externo | E | manter | executa | — |
| backup-restoration | promoção chega a committed, encerra sessão e finaliza após reload | E | manter | executa | — |
| backup-restoration | falha após escrita ativa executa rollback exato sem nova tentativa | E | manter | executa | — |
| backup-restoration | falha do rollback mantém journal e snapshot bloqueados | E | manter | executa | — |
| backup-restoration | estado atual alterado invalida preparação antes do journal | E | manter | executa | — |
| backup-restoration | journal sem snapshot ou corrompido mantém aplicação bloqueada | E | manter | executa | — |
| backup-restoration | fases e pontos de falha são explícitos e estáveis | misto: E + P | manter o deepEqual de RESTORATION_PHASES (contrato do journal); trocar o regex dos pontos de falha por P1 | nomes dos pontos lidos no fonte; a regra (cada ponto é alcançado e falha nele não deixa estado misto) é executável | (P1) |
| backup-restoration | gate antecede aplicação e UI não oferece seleção ou mesclagem | O-contrato + B + N-baixo | apagar; ordem e `gate==="blocked"` → F1; pureza do domínio → B; textos da tela → N-baixo | a ordem É o contrato (recuperar antes de montar o app) | (F1); domínio: backup-restoration › "substituição integral aplica presentes, remove ausentes e preserva dado externo" e › "promoção chega a committed, encerra sessão e finaliza após reload" |
| backup-restoration | campos críticos têm classe visual explícita em todos os estados | N-baixo | apagar | classe CSS/aparência | sem cobertura, risco baixo, aceito |
| backup-restoration | restaura histórico antigo e novo preservando escolhas opcionais | E | manter | executa | — |
| backup-restoration | restauração preserva exatamente blocos do treino parcial | E | manter | executa | — |
| backup-verification | limites v1 são centralizados | C | manter | limites do formato | — |
| backup-verification | arquivo ausente, vazio, grande, extensão e leitura incompleta têm erros distintos | E | manter | executa | — |
| backup-verification | envelope estrito recusa JSON, versões, algoritmo, base64 e campo crítico | E | manter | executa | — |
| backup-verification | base64 é canônico e estrutura tem profundidade limitada | E | manter | executa | — |
| backup-verification | exportador real produz arquivo verificável e resumo impessoal | E | manter | executa | — |
| backup-verification | senha errada e ciphertext adulterado compartilham mensagem segura | E | manter | executa | — |
| backup-verification | localStorage confere marcador, hashes, tamanhos, duplicação e política | E | manter | executa | — |
| backup-verification | documentos e relações recusam JSON, IDs duplicados, professor e concessão órfãos | E | manter | executa | — |
| backup-verification | IndexedDB representado valida stores, versão, IDs, pares e grants | E | manter | executa | — |
| backup-verification | imagem recusa base64, assinatura, tamanho, hash, ausência, órfã e duplicação | E | manter | executa | — |
| backup-verification | payload recusa contrato, canonicalização, assets, contagens e hash | E | manter | executa | — |
| backup-verification | verificador permanece puro e interface não verifica na seleção | N-alto + B + N-baixo | apagar; permissão da página → F2; pureza do domínio → B; textos/accept → N-baixo | regex na página e no componente | domínio: backup-verification › "exportador real produz arquivo verificável e resumo impessoal" (no Node `window`/`localStorage` não existem: qualquer gravação lança) |
| backup-verification | mensagens são distintas e não incluem conteúdo | E | manter | executa | — |
| backup-verification | backup anterior com 73 assets continua verificável | C | manter | leitura do backup antigo | — |
| backup-versioning | matriz oficial suporta a combinação v1 nova e lê a v1 antiga só por conversão, e separa tipos de versão | C | manter | formato/compatibilidade do backup | — |
| backup-versioning | registro de produção permanece vazio e recusa caminho inexistente | E | manter | executa | — |
| backup-versioning | matriz recusa versões ausentes, inválidas, anteriores, futuras e combinações incompatíveis | E | manter | executa | — |
| backup-versioning | conversores sintéticos são puros, determinísticos e integralmente validados | E | manter | executa | — |
| backup-versioning | registro recusa duplicidade, ambiguidade e ciclos | E | manter | executa | — |
| backup-versioning | envelope v1 anterior continua verificável e campos críticos ou versões são recusados | E | manter | executa | — |
| backup-versioning | exportar, verificar, restaurar, repetir e exportar novamente preserva dados restauráveis | E | manter | executa | — |
| data-security-clarity | tutorial apresenta Gerar, Verificar e Restaurar na ordem operacional | N-baixo | apagar | ordem de texto na tela | sem cobertura, risco baixo, aceito |
| data-security-clarity | geração explica senha real, preserva campos na falha e bloqueia duplicação | N-baixo | apagar | texto de aviso, `if(busy)return` (download duplicado) | sem cobertura, risco baixo, aceito (F2 confere de passagem os campos limpos após gerar) |
| data-security-clarity | sessão de geração informa somente o que o navegador conhece | N-baixo | apagar | texto de aviso | sem cobertura, risco baixo, aceito (F2 espera "Download iniciado") |
| data-security-clarity | seleção mostra metadados e Limpar seleção acompanha a presença do arquivo | N-baixo | apagar | rótulos/estado de botão | sem cobertura, risco baixo, aceito |
| data-security-clarity | verificação permanece somente leitura e apresenta somente resumo conhecido | B + P + N-baixo | apagar; `password-too-short` → P3; verificador sem setItem → B; textos → N-baixo | regex no componente e nos módulos | backup-verification › "exportador real produz arquivo verificável e resumo impessoal"; (P3) |
| data-security-clarity | somente restaurar fica bloqueado; Saiba mais permanece ativo e preserva foco | B + P + N-baixo | apagar; `rolling-back`/`matchesLive` → B; `restorationConfirmationsValid` dentro do execute → P2; trava da tela/foco → N-baixo (o domínio revalida o arquivo) | regex | backup-restoration › "falha após escrita ativa executa rollback exato sem nova tentativa"; backup-restoration › "estado atual alterado invalida preparação antes do journal"; (P2) |
| data-security-clarity | três diálogos têm conteúdo, semântica, Escape, foco contido e retorno | N-baixo | apagar | acessibilidade/texto | sem cobertura, risco baixo, aceito |
| data-security-clarity | aluno demonstrativo começa recolhido, isolado e bloqueia envio duplicado | N-baixo | apagar | só em desenvolvimento local; texto/aparência | sem cobertura, risco baixo, aceito |
| data-security-clarity | layout evita estouro e refluí para uma coluna em largura próxima de 390 px | N-baixo | apagar | CSS | sem cobertura, risco baixo, aceito |
| data-security-clarity | interface não cria chave persistida nem registra senha | N-alto | apagar; substituir por F2 | gravação de dado e senha no console | (F2) |
| cloud-auth | mensagens em português: senha errada, sem rede, limite, desconhecido | E | manter | executa | — |
| cloud-auth | login certo e conta na equipe: entra, e a conferência lê a própria linha em team_members | E | manter | executa | — |
| cloud-auth | conta fora de team_members: sai da sessão e explica | E | manter | executa | — |
| cloud-auth | senha errada e sem rede no login | E | manter | executa | — |
| cloud-auth | sessão salva: membro, não membro, sem rede e sem sessão | E | manter | executa | — |
| cloud-auth | o site só aceita a chave publicável; sem variáveis, modo local | C | manter | chave publicável (executa o .ts) | — |
| cloud-auth | portão de login usa só classes que já existem no CSS e fica depois da restauração | misto: C + O-contrato + N-baixo | manter só `doesNotMatch(service_role/sb_secret_)`; ordem → F1; classes CSS e `signInEquipe` → N-baixo | quem é da equipe é garantido no banco (RLS) | ordem: (F1); RLS: supabase-schema › "usuário fora de team_members não lê nem grava" |
| cloud-import | documentos do localStorage viram linhas e o histórico não vira documento | E | manter | executa | — |
| cloud-import | histórico: uma linha por registro, id repetido mantém o primeiro e avisa, id do praticante pelo nome | E | manter | executa | — |
| cloud-import | texto que não é JSON vira {__raw} e volta idêntico; "1" segue número | E | manter | executa | — |
| cloud-import | imagem especial: 1 imagem com imagePath e sem imageBlob no documento | E | manter | executa | — |
| cloud-import | createRestWriter: apikey no login, Bearer do login, upsert por id, x-upsert nas imagens, sem service-role | E | manter | executa | — |
| cloud-import | o código do envio nunca menciona service-role | C | manter | segredo | — |
| cloud-load-guard | limites: 15 s por etapa da nuvem e aviso de demora aos 12 s | E | manter | executa | — |
| cloud-load-guard | withTimeout devolve o valor quando a promessa termina a tempo e avisa o estouro quando não termina | E | manter | executa | — |
| cloud-load-guard | withTimeout não chama o temporizador como método (no navegador isso dá "Illegal invocation") | misto: E + B | apagar só o `doesNotMatch(source, …)` | a parte que executa (temporizador que lança "Illegal invocation") já pega a regressão | cloud-load-guard › mesmo teste (parte executada) |
| cloud-load-guard | cenário (b): nuvem lenta demais na primeira carga abre com os dados locais, sem apagar nada | E | manter | executa | — |
| cloud-load-guard | cenário (c): team_members com erro 500 tem saída (login), e team_members sem resposta conta como sem rede | E | manter | executa | — |
| cloud-load-guard | cenário (d): a rede cai depois do login: a carga termina offline e os dados locais ficam intactos | E | manter | executa | — |
| cloud-load-guard | cenário (e): IndexedDB bloqueado por outra aba não prende a coleta de conquistas especiais | E | manter | executa | — |
| cloud-load-guard | cenário (e): com a nuvem cheia, uma coleta de conquistas especiais presa não impede a carga de terminar | E | manter | executa | — |
| cloud-load-guard | toda conexão IndexedDB do app fecha quando outra aba pede versão nova | misto: E + O→P | manter a parte que executa closeOnVersionChange; trocar a contagem de `.open(` por P4 | contagem de texto em 3 arquivos | (P4) |
| cloud-load-guard | portão: as três telas de carga oferecem saída depois de 12 s e registram cada etapa | misto: N-alto + N-baixo | apagar; "sem Abrir local com restauração/migração pela metade" → F3; textos, console.info, uso de *WithLimit → N-baixo | misturar dados se abrir no meio da restauração | (F3) |
| cloud-no-d1-history-api | toda chamada a /api/workout-history no navegador passa pela porta que respeita a nuvem | C | manter | porta única (como a regra do appStorage); armazenamento.ts não é importável no Node | — |
| cloud-no-d1-history-api | src/compartilhado/armazenamento/armazenamento.ts: com a nuvem ligada, nem a leitura nem a gravação chegam ao fetch do D1 | C (dúvida) | manter | idem; viraria P se armazenamento.ts importasse `./app-storage.ts` com extensão | — |
| cloud-sync-review | mudança feita DURANTE o envio da mesma chave também sobe (não fica parada só neste computador) | E | manter | executa | — |
| cloud-sync-review | hidratação que quebra no meio (navegador sem espaço) não derruba o portão e tenta de novo depois | E | manter | executa | — |
| cloud-sync-review | o cliente do navegador liga a fila de envio mesmo quando a primeira hidratação falha | O-contrato | virar teste de módulo (P5) se o coordenador aceitar extrair a sequência; senão manter | a ordem hidratar→ligar a fila É o contrato; cliente-sincronizacao.ts não é importável (imports sem extensão) e sem Supabase não há navegador | (P5) |
| cloud-sync-review | sem a primeira hidratação (abriu sem internet), nada sobe sozinho para uma nuvem vazia | E | manter | executa | — |
| cloud-sync-review | sem a primeira hidratação, a volta da internet faz a hidratação completa (com a cópia local) antes de enviar | E | manter | executa | — |
| cloud-sync-review | uma chave recusada pela nuvem não trava o envio das outras e continua na fila | E | manter | executa | — |
| cloud-sync-review | sessão expirada ou login sem acesso: aviso claro, fila guardada, nada local apagado | E | manter | executa | — |
| cloud-sync-review | adaptador supabase-js: o status HTTP da resposta chega ao motor (401/403 viram aviso de sessão) | E | manter | executa | — |
| cloud-sync-review | registro de histórico com data impossível não trava o lote: usa o dia de completedAt (o banco recusaria a data) | E | manter | executa | — |
| cloud-sync | primeira abertura numa máquina vazia carrega tudo da nuvem e não envia nada | E | manter | executa | — |
| cloud-sync | nuvem vazia e navegador vazio: o que for criado aqui (até restaurar um backup) não sobe sozinho | E | manter | executa | — |
| cloud-sync | nuvem vazia e dados neste computador: não envia nada sozinho e não mexe no local | E | manter | executa | — |
| cloud-sync | primeiro contato com dados diferentes: guarda a cópia local antes de aplicar a nuvem, e a cópia nunca é sobrescrita | E | manter | executa | — |
| cloud-sync | navegador sem espaço para a cópia e para a fila: o valor daqui é mantido e o app abre | E | manter | executa | — |
| cloud-sync | primeiro contato com uma cópia antiga de outra vez: o valor daqui vai para a fila antes de ser trocado | E | manter | executa | — |
| cloud-sync | gravação otimista: envia só o que mudou, com a versão que leu | E | manter | executa | — |
| cloud-sync | conflito: outra pessoa salvou antes; a nuvem não é sobrescrita e o valor daqui fica na fila | E | manter | executa | — |
| cloud-sync | sem eco: o que chega da nuvem não é reenviado, mesmo se o app regravar o mesmo valor | E | manter | executa | — |
| cloud-sync | sem internet: a mudança fica na fila guardada e sobe quando a conexão volta (mesmo depois de recarregar) | E | manter | executa | — |
| cloud-sync | histórico vai registro a registro; remover vira deleted_at e nada é apagado de verdade | E | manter | executa | — |
| cloud-sync | histórico local ilegível não é trocado nem enviado | E | manter | executa | — |
| cloud-sync | chave que não é dado do usuário fica só neste computador; remover uma chave aqui não apaga a nuvem | E | manter | executa | — |
| cloud-sync | hash do documento não depende da ordem das chaves (o jsonb reordena) | E | manter | executa | — |
| cloud-sync | as chaves novas da sincronização estão classificadas e o backup continua funcionando | C | manter | classificação no BACKUP_STORAGE_CATALOG | — |
| cloud-sync | conquistas especiais: mesmo formato do envio de backup; só troca aqui se todas as imagens conferem | E | manter | executa | — |
| cloud-sync | conquistas especiais sobem (imagem + documentos) e, se diferentes nos dois lados, nada é trocado | E | manter | executa | — |
| cloud-sync | adaptador supabase-js: versão otimista, conflito, falta de rede e histórico paginado | E | manter | executa | — |
| cloud-sync | o app só grava no localStorage pela porta única (appStorage) | C | manter | regra "nada grava fora do appStorage" | — |
| cloud-sync | aviso do topo só aparece quando algo não está sincronizado | E | manter | executa | — |
| cloud-upload | preparar o envio só lê: resume o que vai e mostra o que já existe na nuvem | E | manter | executa | — |
| cloud-upload | sem a confirmação explícita nada é enviado | E | manter | executa | — |
| cloud-upload | envio confirmado: não troca o que já está na nuvem e confere cada documento e registro | E | manter | executa | — |
| cloud-upload | com a opção marcada, substitui os documentos que já existiam (versão nova, não apaga) | E | manter | executa | — |
| cloud-upload | a conferência acusa o que não chegou na nuvem | E | manter | executa | — |
| cloud-upload | depois do envio a sincronização começa sem trocar nada deste computador | E | manter | executa | — |
| cloud-upload | gravador supabase-js: sem substituir, registro repetido é ignorado e imagem existente é mantida | E | manter | executa | — |
| cloud-upload | botão de envio: confirmação obrigatória, só no painel do Mestre e com classes que já existiam | misto: C + B + N-alto + N-baixo | manter `doesNotMatch(service_role/sb_secret_)` e o `match(CLOUD_UPLOAD_CONFIRMATION…)` (executa a constante); `disabled=` → B; `authorized`/aba → F2; classes CSS → N-baixo | a confirmação é imposta no módulo | cloud-upload › "sem a confirmação explícita nada é enviado"; (F2) |
| smoke-cloud | senha só pelo teclado: nunca de argumento, variável de ambiente ou arquivo, e nunca impressa | C | manter | senha da equipe | — |
| smoke-cloud | mexe só no documento de teste e só com a chave publicável | C | manter | chave publicável, Supabase real | — |
| smoke-cloud | sem terminal interativo o script recusa e não lê nada | E | manter | executa o script | — |
| supabase-schema | (12 testes: aplicar o esquema duas vezes não duplica nada; anon não lê nem grava nada; usuário fora de team_members não lê nem grava; membro grava e lê; o membro enxerga a própria linha em team_members; UPDATE com versão errada falha com version_conflict (40001); com a certa, passa; a versão anterior é guardada e a poda mantém 30; app_documents recusa a chave do histórico e chaves fora do padrão; v_practitioners não expõe o PIN; v_exercise_loads lê '83,5 kg' como 83.5 e carga vazia como nulo; v_attendance conta 1 dia para 2 treinos no mesmo dia; soft delete sai da frequência; membro não executa add_team_member; membro sobe objeto no bucket e intruso não) | C | manter | esquema SQL executado no PGlite | — |
| supabase-terminologia | (5 testes: 002: mapa do SQL é igual ao de src/compartilhado/armazenamento/mapa-legado.mjs (todo documento…; 002 copia cada documento para o nome novo com valor e versão iguais, não apaga nada e pode rodar de novo; 002 espelho de transição: gravação do site antigo chega ao nome novo; se o nome novo já andou, não é tocado; 002: views passam a ler os nomes novos e o PIN continua fora; 001 atualizado + 002 num banco novo dá o mesmo resultado) | C | manter | migração SQL e mapa legado | — |
| mapa-legado | (6 testes: mapa: nomes novos únicos, no padrão terra-<kebab-case ASCII>, e inverso exato; mapa cobre toda chave antiga do catálogo do backup (nenhuma fica sem destino); migrarLegado: entrada antiga ganha cópia nova, nada é apagado e o texto é idêntico; migrarLegado é idempotente e deixa dado desconhecido intacto; migrarLegado: chave antiga vale sobre cópia nova parcial (a marca ainda não existia); linha de base: o app restaura o backup de demonstração gerado pelo app antigo) | C | manter | mapa de nomes legado e leitura do backup antigo (todos executam) | — |
| migracao-navegador | migração do navegador: copia cada chave antiga para a nova, não apaga nada e grava a marca por último | E | manter | executa | — |
| migracao-navegador | migração interrompida (sem espaço) não grava a marca, mantém as antigas e é refeita por inteiro na próxima abertura | E | manter | executa | — |
| migracao-navegador | depois da migração o backup sai só com os nomes novos e as mesmas contagens | E | manter | executa | — |
| migracao-navegador | backup antigo: hashes conferidos como foram gravados; qualquer adulteração é recusada antes da conversão | C | manter | leitura do backup antigo | — |
| migracao-navegador | envio para a nuvem nunca sobe nome antigo: backup antigo convertido e documentos com os dois nomes | E | manter | executa | — |
| migracao-navegador | restauração interrompida no app antigo: o registro é convertido, ganha id novo e a recuperação termina com os nomes novos | E | manter | executa | — |
| migracao-navegador | restauração antiga com registro adulterado: a migração falha, a marca não é gravada e nada é apagado | E | manter | executa | — |
| migracao-navegador | abertura do app: migração antes da recuperação de restauração e do portão da nuvem | O-contrato + B | apagar; ordem → F1; `doesNotMatch(window.localStorage\|removeItem)` do módulo → B | a ordem É o contrato | (F1); módulo: migracao-navegador › "migração do navegador: copia cada chave antiga para a nova, não apaga nada e grava a marca por último" |
| nomenclatura | docs/NOMENCLATURA.md lista exatamente o mapa de chaves, na mesma ordem | C | manter | doc exigida pelo mapa legado | — |
| nomenclatura | docs/NOMENCLATURA.md lista exatamente os nomes técnicos e o formato do backup | C | manter | idem | — |
| nomenclatura | docs/NOMENCLATURA.md cita a marca da migração | C | manter | idem | — |
| nomenclatura | docs/NOMENCLATURA.md: os nomes novos de tipos e componentes existem no código | C | manter | doc ↔ código (de/para da renomeação) | — |
| pages-build | assetUrl só acrescenta o subcaminho na hora de exibir, e só no Pages | E | manter | executa o .ts | — |
| pages-build | os caminhos SALVOS continuam os originais (sem o subcaminho) | E | manter | executa | — |
| pages-build | toda imagem exibida passa por assetUrl (menos blob: e data:) | C | manter | build do Pages (regra estrutural como a do appStorage) | — |
| pages-build | modo Pages: export estático com subcaminho, sem Worker/D1; o modo normal não muda | C | manter | build do Pages | — |
| pages-build | workflow do Pages: main + manual, testes antes, só Variables públicas, permissões mínimas | C | manter | CI/workflow, segredos | — |
| pages-build | build do Pages confere subcaminho e recusa chave que não é a publicável | C | manter | build do Pages, package.json | — |
| pages-build | build do Pages no GitHub Actions recusa, antes de compilar, variáveis faltando ou fora do formato | C | manter | executa o script; chave publicável | — |
| pages-build | guia de publicação cobre os passos manuais e os avisos de segurança | C | manter | doc de publicação/segurança | — |
| page-title | layout.tsx define o título e a descrição do RPG TERRA | B | apagar | lê o layout.tsx | page-title › "o index.html gerado pelo build tem o título e a descrição certos" (depende do build antes dos testes, como no checkpoint) |
| page-title | o index.html gerado pelo build tem o título e a descrição certos | E | manter | executa o Worker do build | — |
| page-title | o index.html do GitHub Pages (quando gerado) tem o título e a descrição certos | E | manter | lê o artefato do build (pula sem build:pages) | — |
| porta-local | vite.config.ts trava o servidor local na porta 5173 | C | manter | os dados do navegador dependem da origem (porta fixa = mesmos dados) | — |
| porta-local | o manual de operação local cita o endereço http://localhost:5173/ | C (dúvida) | manter | doc operacional ligada ao contrato da porta; poderia ser N-baixo | — |
| rendered-html | renders development preview metadata | E | manter | executa o Worker | — |
| grimorio-d06-registro | D-06: o Registro do praticante só recebe a ação de excluir no modo Mestre assistido | N-alto | apagar; substituir por F5 | permissão + exclusão de registro | (F5) |
| grimorio-d06-registro | D-06: a janela de exclusão continua montada (usada só pelo Mestre assistido) | N-alto | apagar; substituir por F5 | caminho de exclusão do Mestre | (F5) |
| grimorio-d06-registro | D-06: a consulta somente leitura do Mestre continua igual e sem excluir | N-alto | apagar; substituir por F5 | permissão (consulta é só leitura) | (F5) |
| avatar-assets | 135 avatares oficiais preservam integridade, formato, transparência e completude | C | manter | arquivos de public/ (executa o validador) | — |
| rotas | link antigo ${antigo} vai para ${novo} com o mesmo destino (13 casos) | E | manter | executa rotas.mjs | — |
| rotas | o mesmo vale com o subcaminho do GitHub Pages | E | manter | executa | — |
| rotas | todas as abas do treinador têm caminho e voltam para a mesma aba | E | manter | executa | — |
| rotas | subcaminhos do aluno viram a aba inicial | E | manter | executa | — |
| rotas | rota desconhecida e /administracao (reservada) caem na seleção de perfil | E | manter | executa | — |
| rotas | parâmetros que não têm lugar no caminho continuam na consulta | E | manter | executa | — |
| rotas | ids com caracteres especiais vão e voltam | E | manter | executa | — |
| rotas | canonicalizarEndereco troca sem recarregar e mantém o estado e o # | E | manter | executa | — |
| rotas | botões de voltar não montam o endereço a partir do caminho atual (com rotas por caminho isso prende na mesma tela) | misto: E + N-baixo | apagar só os regex de `page.tsx`/`AccessDeniedTela.tsx`; manter as chamadas a escreverRota/lerRota | navegação, nenhum dado | sem cobertura, risco baixo, aceito |
| rotas | depois de restaurar um backup o app volta ao endereço do site, não à raiz do domínio (no Pages, / fica fora do app) | misto: E + N-alto | apagar só os regex de `DataSecurityBackup.tsx`; trocar por F4 | fim da restauração (dado) e aviso de rollback | (F4) |
| rotas-navegador | rotas novas abrem direto (F5) e links antigos viram o endereço novo | E | manter | navegador | — |

#### 1. N-alto: cenários de navegador (um `test()` por fluxo)

Todos com `startViteApp()` + `connectBrowser()` e semeadura por `Page.addScriptToEvaluateOnNewDocument` (como em `workout-celebration-flow` e `rotas-navegador`). As constantes vêm importadas dos módulos (`BACKUP_RESTORATION_JOURNAL_KEY` = `terra-pendente-restauracao-dados-v1`, `MARCA_MIGRACAO` = `terra-migracao-v1`, `chaveAntiga`), não copiadas.

- **F1. Abertura: migração → recuperação → app** (substitui backup-restoration "gate antecede…", migracao-navegador "abertura do app…", a parte de ordem de cloud-auth "portão de login…").
  1. Semeia `localStorage.clear()`, `terra-migracao-v1` = marca válida (o valor que `migrarNavegador` grava) e o journal `{schemaVersion:1,operationId:"op",phase:"prepared",recordSha256:"ausente"}` sem snapshot no IndexedDB. Abre `/`.
     Confere: aparece `main.restoration-maintenance.critical` com "RPG TERRA bloqueado"; `.select-screen` nunca aparece (`waitFor` do bloqueio, depois `document.querySelector('.select-screen')===null`); o journal continua no localStorage.
  2. Semeia `localStorage.clear()` e só chaves ANTIGAS (`rpg-terra-practitioners` com um aluno de nome único, p. ex. "Aluno Legado E2E", e `rpg-terra-workout-library` etc. se preciso), sem a marca. Abre `/`.
     Confere: `.select-screen` mostra "Aluno Legado E2E" e nenhum aluno da demonstração; depois disso `terra-alunos` tem o aluno e `terra-migracao-v1` existe; a chave antiga continua lá. Isso prova que a migração terminou antes de o app montar e ler os dados (senão o app semearia a demonstração).
  3. (opcional, se couber) chave antiga do journal de restauração adulterada, sem marca → "RPG TERRA bloqueado" (a migração falha → `.catch` → bloqueio).
  Limite: a ordem migração→recuperação (as duas antes do app) não se distingue barato no navegador; ver dúvida 2.

- **F2. Segurança dos dados: quem vê e higiene da geração** (substitui backup-export "interface restringe acesso…", data-security-clarity "interface não cria chave persistida nem registra senha", a parte de página de backup-verification "verificador permanece puro…" e a parte `authorized` de cloud-upload "botão de envio…").
  1. Sessão de treinador: `sessionStorage['terra-sessao-acesso-v1']={role:'counselor',profileId:'counselor-initial'}`. Abre `/treinador/seguranca-dados?perfil=counselor-initial`.
     Confere: `.admin-tabs` aparece; nenhum botão "Segurança dos dados" nas abas; nenhum `h3` "Gerar backup", "Verificar backup" ou "Restaurar dados"; nenhum texto "Enviar os dados deste computador para a nuvem".
  2. Sessão do Mestre (`{role:'guild-master',profileId:'guild-master'}`), mesma rota com `?perfil=administrador`. Liga `Runtime.enable` e guarda `Runtime.consoleAPICalled`; `Browser.setDownloadBehavior` para uma pasta temporária. Tira foto das chaves de localStorage/sessionStorage.
     Preenche senha e confirmação com 11 caracteres → o botão de gerar não gera (desabilitado ou mensagem "pelo menos 12"). Preenche "senha-e2e-segura-42" → clica gerar → espera "Download iniciado".
     Confere: os dois campos de senha ficam com `value===""`; as chaves de localStorage e sessionStorage são as mesmas de antes (nenhuma chave nova); nenhuma mensagem de console contém a senha; há um `.terra` na pasta de download.

- **F3. "Está demorando…" não oferece abrir no meio de restauração/migração** (substitui a parte N-alto de cloud-load-guard "portão: as três telas…").
  Semeia, antes do app, `indexedDB.open`/`indexedDB.databases` que nunca respondem (`indexedDB.open=()=>({})`, `indexedDB.databases=()=>new Promise(()=>{})`) para o portão ficar em "Verificando a integridade dos dados locais…". Três aberturas, cada uma espera o aviso dos 12 s ("Está demorando mais que o normal."):
  1. marca presente, sem journal → há "Abrir com os dados deste computador"; clicar abre `.select-screen`.
  2. marca presente + journal → há "Tentar de novo", NÃO há "Abrir com os dados deste computador", aparece "Há uma restauração de backup pela metade".
  3. sem a marca, sem journal → NÃO há "Abrir com os dados deste computador".
  Na implementação, confirmar em que chamada a abertura fica presa (migração ou recuperação); se a 1 não ficar presa (sem journal a recuperação pode não abrir o IndexedDB), prender `migrarNavegador` não é possível com a marca presente — nesse caso a 1 sai e ficam 2 e 3.

- **F4. Restauração completa pela tela** (substitui a parte de texto de rotas "depois de restaurar um backup…").
  No Node, gera um `.terra` com `generateEncryptedBackup` (aluno de nome único "Aluno Restaurado E2E") e grava num arquivo temporário. No navegador, sessão do Mestre em `/treinador/seguranca-dados?perfil=administrador`; seleciona o arquivo no input de verificação (`DOM.setFileInputFiles`), senha, "Verificar backup"; depois restaurar: o app gera o backup pré-restauração (download permitido), marca as duas caixas, digita `RESTORATION_CONFIRMATION_PHRASE`, confirma.
  Confere: o endereço final é `${prefixo}/` (a raiz do site, não a do domínio: com `TERRA_E2E_URL` do Pages isso é `/Plataforma-de-treinos/`); aparece "Restauração concluída e verificada. Será necessário entrar novamente."; `.select-screen` lista "Aluno Restaurado E2E"; o journal sumiu; `terra-sessao-acesso-v1` sumiu do sessionStorage.
  É o fluxo mais caro e mais frágil (download + upload); se não couber, o mínimo é o Pages com `TERRA_E2E_URL`.

- **F5. D-06: quem exclui registro** (substitui os 3 testes de grimorio-d06-registro).
  Semeia um aluno com PIN `0000` e um registro de histórico (como em `workout-celebration-flow`).
  1. Aluno sozinho: abre `/aluno/<id>/registros`, PIN 0000. Confere: o registro aparece; nenhum botão "Excluir registro"; aparece "Este registro é somente leitura.".
  2. Mestre assistido: na tela de PIN do mesmo aluno, preenche o campo "Acesso do Mestre" (PIN do Mestre semeado) e o PIN do aluno. Confere: aparece "Modo Mestre: este registro pode ser excluído."; o botão "Excluir registro" existe; clicar abre a janela de exclusão (`HistoricoDeleteModal`); cancelar não apaga nada (o registro continua no localStorage).
  3. Consulta do Mestre: abre a consulta somente leitura pelo caminho real (Calendário do Mestre → praticante, ou `/treinador/alunos/<id>/consulta?chave=…` se a chave puder ser semeada). Confere: "CONSULTA DO MESTRE · SOMENTE LEITURA", sem nenhum "Excluir".

#### 2. P: testes de módulo

- **P1** `src/funcionalidades/backup/restauracao-backup.mjs` › `executeBackupRestoration` (+ `recoverPendingRestoration`). Casos: (a) execução normal com `fault: p=>calls.push(p)` → `calls` tem, na ordem, `before-journal, after-journal, write-indexeddb, after-indexeddb, write-localstorage, after-localstorage, verification` (e `final-cleanup` no caminho em que ele existe; conferir ao implementar); (b) para cada ponto de ida, falha nele → `rejects` com journal ausente (antes do journal) ou `status:"rolled-back"` com `storage.snapshot()` idêntico ao de antes e recoveryStore vazio; nunca estado misto; (c) falha em `rollback-indexeddb` e em `rollback-localstorage` (somada a uma falha de ida) → `status:"blocked"`, journal `rollback-failed`.
- **P2** mesmo módulo › `executeBackupRestoration(prepared, confirmações inválidas)`: frase vazia, frase com espaço, `safetySaved:false`, `replaceAll:false`, `prepared=null` → `rejects` com `code==="confirmation-required"`; journal `terra-pendente-restauracao-dados-v1` continua ausente; storage idêntico.
- **P3** `src/funcionalidades/backup/exportacao-backup.mjs` › `encryptBackupPayload` / `generateEncryptedBackup`: 11 caracteres → `password-too-short` (e `backupExportErrorMessage` diz "pelo menos 12"); 12 caracteres → gera; `" 000000000000 "` → decifra só com a mesma string, com espaços (`decryptBackupEnvelopeForTest`), e falha com a senha sem os espaços; senha não-string → recusa.
- **P4** IndexedDB: fake `factory.open()` que devolve um request e registra o `db`. Chamar `collectConquistasEspeciais(factory)` (exportacao-backup), `createIndexedDbConquistaEspecialBackend(factory)` (uma leitura; conquistas-especiais), `createIndexedDbRecoveryStore(factory)` (uma leitura/gravação) e `createIndexedDbActiveStore(factory).replace(...)` (restauracao-backup). Para cada abertura: `typeof db.onversionchange==="function"` e chamá-lo fecha o `db`; se o request disparar `onblocked`, a promessa rejeita (dentro de `withTimeout(…, 50)` → `ok:true` com erro, nunca `timedOut`).
- **P5** (precisa de extração em `src`, ver dúvida 1) mover o corpo de `starting = (async () => {…})` de `cliente-sincronizacao.ts` para uma função de `.mjs` (p. ex. `ligarSincronizacao({ engine, setWriteListener, timeoutMs })`). Casos: `hydrate` rejeita → `setWriteListener` chamado uma vez; `hydrate` nunca resolve → depois do limite o listener é ligado; `hydrate` resolve → o listener é ligado só depois (registrar a ordem dos eventos).

#### 3. Mutações para prova

Risco alto (B, P, N-alto):

| # | arquivo | edição (antes → depois) | deve falhar |
|---|---|---|---|
| M1 (B) | `src/funcionalidades/backup/exportacao-backup.mjs` | `captureLocalStorage(storage,cryptoApi=globalThis.crypto){auditLocalStorage(storage);` → `captureLocalStorage(storage,cryptoApi=globalThis.crypto){auditLocalStorage(storage);storage.setItem("terra-x","1");` | backup-export › "captura preserva bytes e não escreve" |
| M2 (B) | `src/funcionalidades/backup/restauracao-backup.mjs` | `export function replaceIncludedLocalStorage(storage,candidate){` → `export function replaceIncludedLocalStorage(storage,candidate){storage.clear?.();localStorage.clear();` | backup-restoration › "substituição integral aplica presentes, remove ausentes e preserva dado externo" (`localStorage` não existe no Node: TypeError; e `foreign-app` sumiria) |
| M3 (B) | `src/funcionalidades/backup/verificacao-backup.mjs` | `export async function verifyBackupFile(options={}){return(` → `export async function verifyBackupFile(options={}){window.localStorage.setItem("x","1");return(` | backup-verification › "exportador real produz arquivo verificável e resumo impessoal" |
| M4 (B) | `src/compartilhado/armazenamento/migracao-navegador.mjs` | depois de `const antes = lerTudo(storage);` acrescentar `for (const k of Object.keys(antes)) if (k.startsWith("rpg-terra-")) storage.removeItem(k);` | migracao-navegador › "migração do navegador: copia cada chave antiga para a nova, não apaga nada e grava a marca por último" |
| M5 (B) | `src/funcionalidades/nuvem/envio-nuvem.mjs` | `if (confirmed !== true) return { applied: false, reason: "confirmation-required" };` → apagar a linha | cloud-upload › "sem a confirmação explícita nada é enviado" |
| M6 (B) | `src/funcionalidades/backup/restauracao-backup.mjs` | em `recoverPendingRestoration`/`execute`: `if(!await matchesLive(prepared.candidate.payload,context))failure(` → `if(false)failure(`; e, para o "estado alterado", trocar a conferência do estado atual antes do journal por `true` | backup-restoration › "estado atual alterado invalida preparação antes do journal" (conferir ao implementar qual `matchesLive` guarda esse caso) |
| M7 (B) | `src/funcionalidades/nuvem/limite-carga-nuvem.mjs` | `const { set, clear } = timers;` e as chamadas `set(`/`clear(` → `timers.set(`/`timers.clear(` | cloud-load-guard › "withTimeout não chama o temporizador como método (no navegador isso dá \"Illegal invocation\")" (parte executada) |
| M8 (P1) | `src/funcionalidades/backup/restauracao-backup.mjs` | `await inject(options.fault,"after-localstorage");` → apagar | P1 (a): `after-localstorage` falta na lista de pontos alcançados |
| M9 (P2) | `src/funcionalidades/backup/restauracao-backup.mjs` | `if(!prepared\|\|!restorationConfirmationsValid(confirmations))failure("confirmation-required")` → `if(!prepared)failure("confirmation-required")` | P2 |
| M10 (P3) | `src/funcionalidades/backup/exportacao-backup.mjs` | `password.length<12)throw` → `password.length<8)throw` | P3 (11 caracteres passaria) |
| M11 (P4) | `src/funcionalidades/backup/restauracao-backup.mjs` | em `createIndexedDbRecoveryStore`: `req.onsuccess=()=>resolve(closeOnVersionChange(req.result))` → `req.onsuccess=()=>resolve(req.result)` | P4 (onversionchange ausente no banco de recuperação) |
| M12 (P5) | (depois da extração) | mover `setWriteListener(...)` para dentro do `then` de sucesso da hidratação | P5 (hydrate rejeita → listener não ligado) |
| M13 (F1) | `src/app/page.tsx` | `if(gate==="blocked")return <main className="restoration-maintenance critical"` → `if(gate==="blocked"&&false)return <main className="restoration-maintenance critical"` | F1 passo 1 (o app monta com restauração pela metade) |
| M14 (F1) | `src/app/page.tsx` | `if(gate==="checking")return <main className="restoration-maintenance" role="status">` → `if(gate==="checking"&&false)return <main className="restoration-maintenance" role="status">` | F1 passo 2 (o app monta antes da migração e mostra a demonstração) e passo 1 |
| M15 (F2) | `src/funcionalidades/treinadores/componentes/PainelTreinador.tsx` | `{allowedAbaTreinador(currentRole,"security") && <button aria-current={adminAba === "security"` → `{<button aria-current={adminAba === "security"` | F2 passo 1 (o treinador vê a aba Segurança dos dados) |
| M16 (F2) | `src/funcionalidades/backup/componentes/DataSecurityBackup.tsx` | `setPassword("")` (depois de gerar) → apagar | F2 passo 2 (campo de senha continua preenchido) |
| M17 (F3) | `src/app/page.tsx` | `onLocal={pendingRestoration\|\|pendingMigration?undefined:()=>setGate("ready")}` → `onLocal={()=>setGate("ready")}` | F3 casos 2 e 3 |
| M18 (F4) | `src/funcionalidades/backup/componentes/DataSecurityBackup.tsx` | `outcome.status==="committed")location.assign(escreverRota({}, baseDoSite()));` → `outcome.status==="committed")location.assign("/");` | F4 com `TERRA_E2E_URL` do Pages (endereço final fora de `/Plataforma-de-treinos/`); no Vite local a raiz é a mesma, então lá não falha — dizer isso no teste |
| M19 (F5) | `src/funcionalidades/alunos/componentes/TelaAluno.tsx` | `onDelete={assistidoAccessActive ? (entry,button)=>{` → `onDelete={true ? (entry,button)=>{` | F5 passo 1 (aluno vê "Excluir registro") |
| M20 (F5) | `src/app/page.tsx` | `<HistoricoDeleteModal ctx={ctx} />` → apagar | F5 passo 2 (a janela de exclusão não abre) |

Risco baixo (amostra; ninguém deve falhar, é só para registrar o que se aceita perder):

| # | arquivo | edição | resultado esperado |
|---|---|---|---|
| L1 | `src/app/layout.tsx` | `title: "RPG TERRA",` → `title: "RPG TERRA X",` | falha page-title › "o index.html gerado pelo build tem o título e a descrição certos" (depois do build): prova o B de page-title |
| L2 | `src/funcionalidades/backup/componentes/DataSecurityBackup.tsx` | `<strong>1. Gerar</strong>` ↔ `<strong>2. Verificar</strong>` (troca a ordem do tutorial) | nenhum teste falha (aceito) |
| L3 | `src/app/globals.css` | `.data-security-card{min-width:0` → `.data-security-card{min-width:auto` | nenhum teste falha (aceito) |

### Gamificação — motor e avaliadores de conquistas

Arquivos: `achievement-catalog-stage-1-4-1`, `achievement-emblems`, `achievement-engine`, `achievement-family-exercises`, `achievement-inventory`, `achievement-notifications`, `coffee-tea-achievements`, `consecutive-weeks-evaluator`, `continuous-achievement-evaluator`, `seasonal-achievement-evaluator` (todos `.test.mjs`). 287 `test(...)`, nenhum gerado em laço. 257 só executam código (E) ou conferem contrato (C); 30 leem texto do código.

| arquivo | teste | cat | ação | motivo | cobre (arquivo › teste) |
|---|---|---|---|---|---|
| achievement-catalog-stage-1-4-1 | catálogo inicial contém 13 linhas mensuráveis e cinco modelos sazonais | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | IDs das definições são estáveis e únicos | C | fica | IDs estáveis de conquistas (regra 1); executa o catálogo | — |
| achievement-catalog-stage-1-4-1 | tipos públicos ficam limitados a contínua e sequência | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | marcos de treinos e meses são exatos | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | marcos de tonelagem são exatos em quilogramas e apresentados em toneladas | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | marcos de Swing, Apoios e abdominais por repetição são exatos | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | caminhada usa metros e marcos exatos | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | barra fixa possui seus marcos exatos | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | isometria usa segundos e marcos exatos | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | abdominais por repetição e isometria são linhas independentes | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | café e chá são métricas independentes com limite futuro de um por treino | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | mês ativo exige quatro treinos | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | sequência usa semana de segunda a domingo e um treino mínimo | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | marcos de semanas consecutivas são exatos | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | congelamento de dezembro cobre 21 a 31 e retorna em primeiro de janeiro | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | modelos usam meses completos do Hemisfério Sul | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | Verão declara mínimo normal e exceção completa de dezembro | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | Verão recebe o ano em que termina | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | demais estações usam o ano civil | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | Quatro Estações depende das quatro edições do mesmo ano | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | IDs de edições sazonais são determinísticos | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | seed é idempotente e usa schema explícito sem ativar avaliador | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | seed preserva edições válidas e ordem futura sem usar nome como identidade | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | definição arquivada não é restaurada pela hidratação | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | estado arquivado sobrevive até a dados parcialmente inválidos | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | hidratação tolera JSON inválido e não duplica em nova leitura | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | arquivamento e restauração são puros e não excluem definições | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | validação rejeita marcos negativos, duplicados e fora de ordem | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | validação rejeita unidade incompatível e família inexistente | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | validação rejeita IDs e ordens duplicados no catálogo | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | alterações estruturais são permitidas antes de concessões | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | alterações estruturais ficam bloqueadas depois de concessões | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | textos, chave visual e ordem continuam editáveis depois de concessões | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | catálogo não contém fórmulas livres, código ou progresso | E | fica | executa `catalogo-conquistas.mjs` | — |
| achievement-catalog-stage-1-4-1 | persistência nova permanece isolada e usa somente o catálogo atual | C + N-alto | manter só `assert.equal(CATALOGO_CONQUISTAS_STORAGE_KEY,"terra-conquistas-catalogo-v1")`; apagar a regex | a chave é contrato (C). A regex só prova que `readCatalogoConquistasForBiblioteca(appStorage)` aparece em algum lugar (há 6 chamadas; apagar 5 não a quebra). O que importa: a conclusão de treino avalia com o catálogo salvo (edições do Mestre) → dado salvo (conquistas). Sem teste de navegador → cenário F1-c | (proposto) F1 |
| achievement-catalog-stage-1-4-1 | microetapa não altera CSS, cria tela ou integra o Criador | N-baixo | apagar | guarda de arquitetura de microetapa: `.mjs` sem `<section>`/`globals.css`; não protege comportamento | sem cobertura, risco baixo, aceito |
| achievement-emblems | pacote público contém exatamente os 83 PNGs oficiais 1024 por 1024 | C | fica | arquivos de `public/achievements/v1` (lê os PNGs, não o código) | — |
| achievement-emblems | mapa técnico possui 83 caminhos únicos e resolve todos no diretório público | C | fica | mapa de emblemas × arquivos reais de `public/` | — |
| achievement-emblems | contagens por ID estável cobrem níveis, Abdominais, semanas, meses, treinos e estações | E | fica | executa `emblemas-conquista.mjs`/`biblioteca-conquistas.mjs` | — |
| achievement-emblems | edições sazonais 2026, 2027 e 2028 são distintas e incluem o Inverno 2028 revisado | C | fica | hash do PNG oficial em `public/` | — |
| achievement-emblems | Café e Chá permanecem separados e sem qualquer asset provisório | E | fica | executa `emblemas-conquista.mjs`/`biblioteca-conquistas.mjs` | — |
| achievement-emblems | as 46 placas dinâmicas recebem posição e valores curtos ou longos do catálogo | E | fica | executa `emblemas-conquista.mjs`/`biblioteca-conquistas.mjs` | — |
| achievement-emblems | formatador converte tonelagem, distância, repetições, tempo e meses sem alterar o critéri… | E | fica | executa `emblemas-conquista.mjs`/`biblioteca-conquistas.mjs` | — |
| achievement-emblems | alteração administrativa válida muda a placa em memória sem modificar o PNG | E | fica | executa `emblemas-conquista.mjs`/`biblioteca-conquistas.mjs` | — |
| achievement-emblems | números e anos incorporados nunca produzem sobreposição dinâmica | E | fica | executa `emblemas-conquista.mjs`/`biblioteca-conquistas.mjs` | — |
| achievement-emblems | mapa detecta configuração visual incompatível de número incorporado | E | fica | executa `emblemas-conquista.mjs`/`biblioteca-conquistas.mjs` | — |
| achievement-emblems | Biblioteca expõe todos os níveis, anos e o estado arquivado sem escrita | E | fica | executa `emblemas-conquista.mjs`/`biblioteca-conquistas.mjs` | — |
| achievement-emblems | componente usa SVG responsivo, Next Image lazy e só monta coleções abertas | N-baixo | apagar | aparência/desempenho (lazy, viewBox, CSS aspect-ratio) | sem cobertura, risco baixo, aceito |
| achievement-emblems | Galeria só monta arte conquistada e Biblioteca mantém todos os níveis | N-baixo | apagar | filtro de exibição no TSX; a regra de quais itens entram na projeção (sem caminho de imagem para não conquistados) já é executada | tests/practitioner-earned-emblems.test.mjs › itens não conquistados nunca entram na projeção nem fornecem caminho de imagem (parcial; o filtro do TSX fica sem cobertura, aceito) |
| achievement-emblems | catálogo conserva ativação nula e Treinos Concluídos 250/500 sem duplicação | E | fica | executa `emblemas-conquista.mjs`/`biblioteca-conquistas.mjs` | — |
| achievement-engine | ativação nula desabilita motor, candidatos e inventários | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | data de avaliação inválida não usa relógio nem cria estado técnico | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | resultado reúne os três avaliadores e separa linhas de progresso | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | Caf\u00e9 e Ch\u00e1 geram candidatos independentes na primeira data v\u00e1lida | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | praticantes são independentes e a ordem de entrada não altera o resultado | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | décimo treino cria candidato na data civil do registro que atravessa o marco | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | um registro pode atravessar mais de um marco sem inventar horários | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | mês ativo usa a data do quarto treino que cumpriu o requisito | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | dezembro sazonal é cumprido no segundo treino válido e ignora congelamento | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | marco semanal usa o primeiro treino elegível da semana que o completou | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | quebra posterior reinicia progresso atual e preserva quatro e oito semanas | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | novo alcance semanal não duplica nem substitui a primeira data | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | IDs de candidatos e inventário são determinísticos e idempotentes | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | estações usam seus encerramentos civis e Quatro Estações encerra na Primavera | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | Verão bissexto recebe 29 de fevereiro | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | estação não produz candidato antes do encerramento | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | edições e anos sazonais permanecem independentes | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | definição arquivada não gera candidato novo e item antigo permanece | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | definição e registro inválidos geram diagnóstico sem interromper as demais linhas | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | versão futura do inventário é preservada pelo motor | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | motor não usa nome visível como identidade estável | E | fica | executa `motor-conquistas.mjs` | — |
| achievement-engine | módulos permanecem puros, sem persistência, concessão real, React ou relógio | B | apagar | relógio implícito: os testes E passam `evaluationDate` fixo e falham se o motor usar `new Date()`; `window.`/`localStorage` lançam ReferenceError no Node e o teste C de `cloud-sync` já recusa `localStorage` fora do appStorage; o resto procura nomes antigos (`achievement-engine`, `card-badges`…) que não existem mais em lugar nenhum (asserção vazia) | tests/achievement-engine.test.mjs › data de avaliação inválida não usa relógio nem cria estado técnico; tests/achievement-inventory.test.mjs › documento vazio possui schema explícito e nenhum instante implícito |
| achievement-engine | chave técnica nova permanece isolada da chave antiga e de perfis | B | apagar | a chave `terra-conquistas-inventario-v1` já é conferida pela constante exportada; o resto (motor sem `terra-alunos`, tela sem a chave) é arquitetura | tests/achievement-inventory.test.mjs › documento vazio possui schema explícito e nenhum instante implícito (assert da chave); tests/mapa-legado.test.mjs (C) |
| achievement-engine | XP, níveis, ranking, testes controlados e Família de conquista continuam fora do motor | B | apagar | só confere que palavras existem (`totalXp`, `mensalAlunoRanking`, `Teste Inicial`); o comportamento é executado em outros testes; o rótulo "Família de conquista" é N-baixo | tests/hall-ranking-source.test.mjs › ranking do Hall conta os mesmos dias que o calendário do Perfil, a partir do histórico de treinos; tests/workout-celebration-flow.test.mjs › fluxo real: XP, celebração, Hall e notificações do perfil; tests/continuous-achievement-evaluator.test.mjs › cenário controlado inicial usa prescrições reais |
| achievement-family-exercises | normalização retrocompatível assume exercício real sem família | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | normalização compatibiliza achievementFamilyId singular legado por ID técnico | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | exercício pode ficar sem família | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | exercício aceita uma família por ID | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | exercício aceita várias famílias e elimina IDs repetidos | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | famílias iniciais possuem IDs estáveis | C | fica | ID estável de família (regra 1); executa o módulo | — |
| achievement-family-exercises | opções de família sobrevivem à normalização persistida | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | renomear família preserva seu ID e vínculo | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | criação e edição preservam famílias e marcação de teste | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | duplicação preserva famílias e marcação de teste | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | quarentena e restauração preservam famílias e marcação | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | arquivar família em uso mantém opção reconhecida | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | exclusão definitiva de família em uso é bloqueada | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | família usada em exercício na quarentena também bloqueia exclusão | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | filtro por família encontra qualquer vínculo selecionado | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | marcação de dado de teste exige booleano true explícito | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | seed contém exatamente os oito exercícios solicitados | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | todos os exercícios iniciais têm ID único, família e marcação de teste | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | medidas especiais do seed são distância e tempo | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | seed é idempotente e não duplica em recargas | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | seed não recria exercício que está na quarentena | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | seed respeita nome único preexistente sem alterar exercício real | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | Biblioteca expõe famílias, filtro múltiplo e identificação TESTE | N-baixo | apagar | rótulos e trecho do filtro na tela; o filtro por família em si é executado no módulo | tests/achievement-family-exercises.test.mjs › filtro por família encontra qualquer vínculo selecionado (regra); tela sem cobertura, aceito |
| achievement-family-exercises | classificação de conquista não foi integrada às operações do Criador | N-baixo | apagar | guarda de arquitetura (ausência de texto em `operacoes-treino.mjs`) | sem cobertura, risco baixo, aceito |
| achievement-family-exercises | criar, persistir e hidratar mantém exercício ativo com família e dado de teste | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | hidratação semeia sem sobrescrever exercícios criados | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | quarentenar, recarregar e restaurar preserva as duas coleções | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | restauração remove definitivamente o item da chave de quarentena | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | seed não sobrescreve catálogo após restauração | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | etiquetas omitem família ausente e preservam TESTE independente | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | etiquetas mostram nomes oficiais completos na ordem associada | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | TESTE e famílias coexistem sem acoplamento e sem mutar dados | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | etiquetas respeitam opção arquivada e ignoram ID sem nome oficial | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | Biblioteca, filtros e Quarentena usam o mesmo cabeçalho informativo | O / N-baixo | apagar | `split` em `function ExercicioListHeading(` + CSS; selos executados no módulo | tests/achievement-family-exercises.test.mjs › etiquetas mostram nomes oficiais completos na ordem associada (selos); layout sem cobertura, aceito |
| achievement-family-exercises | resumo de Família de conquista cobre zero, uma e várias seleções | E | fica | executa `biblioteca-exercicios.mjs`/`selos-lista-exercicios.mjs` | — |
| achievement-family-exercises | Classificação e instrução começa recolhida no cadastro e na edição | O / N-baixo | apagar | contagem (`=== 2`) e `split` de formulários; recolhido/aberto é aparência. A presença do seletor de família nos 2 formulários passa a ser coberta por F2 | (proposto) F2 para a parte de dado |
| achievement-family-exercises | Família de conquista começa recolhida e preserva seleção ao fechar | N-alto | apagar e substituir por F2 | a marcação das famílias grava `achievementFamilyIds` no exercício; sem isso a tonelagem/repetições não contam para conquistas (dado salvo). Nenhum teste de navegador cobre | (proposto) F2 |
| achievement-family-exercises | famílias ficam em uma coluna, com checkbox e rótulo completo clicável | N-baixo | apagar | CSS e estrutura do rótulo | sem cobertura, risco baixo, aceito |
| achievement-family-exercises | Biblioteca flui sem rolagem vertical interna ou altura limitadora | N-baixo | apagar | CSS + existência dos `onClick` de editar/duplicar/remover; a lógica de duplicar/quarentena é executada no módulo | tests/achievement-family-exercises.test.mjs › quarentenar, recarregar e restaurar preserva as duas coleções (lógica); botões sem cobertura, aceito |
| achievement-family-exercises | Classificação e Família são details irmãos consecutivos nos dois formulários | O / N-baixo | apagar | AST (`createSourceFile`) e ordem de irmãos JSX: aparência | sem cobertura, risco baixo, aceito |
| achievement-family-exercises | títulos das duas seções usam caixa alta sem alterar nomes acessíveis | N-baixo | apagar | CSS | sem cobertura, risco baixo, aceito |
| achievement-inventory | documento vazio possui schema explícito e nenhum instante implícito | E | fica | executa `inventario-conquistas.mjs` | — |
| achievement-inventory | validação aceita documento íntegro e diagnostica estrutura inválida | E | fica | executa `inventario-conquistas.mjs` | — |
| achievement-inventory | normalização segura cria vazio para entrada inválida sem mutar a origem | E | fica | executa `inventario-conquistas.mjs` | — |
| achievement-inventory | incorporação é idempotente e não duplica o mesmo candidato | E | fica | executa `inventario-conquistas.mjs` | — |
| achievement-inventory | item existente e sua primeira data vencem reavaliação posterior | E | fica | executa `inventario-conquistas.mjs` | — |
| achievement-inventory | reavaliação corrige data anterior preservando ID e sem nova concessão | E | fica | executa `inventario-conquistas.mjs` | — |
| achievement-inventory | ordenação e primeira concessão são determinísticas | E | fica | executa `inventario-conquistas.mjs` | — |
| achievement-inventory | duplicata de entrada é diagnosticada e incorporada uma única vez | E | fica | executa `inventario-conquistas.mjs` | — |
| achievement-inventory | candidatos inválidos e de outro praticante são tolerados e diagnosticados | E | fica | executa `inventario-conquistas.mjs` | — |
| achievement-inventory | item conquistado permanece mesmo se sua definição não estiver mais ativa | E | fica | executa `inventario-conquistas.mjs` | — |
| achievement-inventory | versão futura desconhecida é preservada sem apagamento silencioso | E | fica | executa `inventario-conquistas.mjs` | — |
| achievement-inventory | contexto técnico identifica primeira concessão e bloqueio estrutural | E | fica | executa `inventario-conquistas.mjs` | — |
| achievement-inventory | ausência de itens válidos mantém alterações estruturais liberadas | E | fica | executa `inventario-conquistas.mjs` | — |
| achievement-inventory | módulo técnico declara chave mas não acessa armazenamento ou relógio | B | apagar | `new Date()` no documento vazio quebraria o `deepEqual`; `window.` lança ReferenceError no Node; `localStorage` fora do appStorage já é recusado pelo teste C de `cloud-sync` | tests/achievement-inventory.test.mjs › documento vazio possui schema explícito e nenhum instante implícito; tests/achievement-inventory.test.mjs › ordenação e primeira concessão são determinísticas |
| achievement-notifications | somente IDs controlados com isTestData podem acessar o adaptador | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | leitura do inventário barra perfil real antes de consultar storage | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | primeira ativação cria linha de base silenciosa com conquistas antigas conhecidas | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | linha de base é idempotente e não reescreve quando nada mudou | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | nova conquista automática só vira evento após constar no inventário | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | conquista histórica descoberta é absorvida sem notificação e a próxima continua nova | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | progresso, candidato calculado, abandono e falha sem inventário não criam evento | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | identidade automática usa o item persistido e nunca o nome visível | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | evento automático é idempotente e reconciliação idêntica não escreve | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | reconciliação recupera evento quando a escrita inicial falhou | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | falha da notificação não altera inventário, histórico, XP, ciclo ou cargas | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | cadastro especial sem concessão não gera evento | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | nova concessão especial ativa cria evento mesmo sem inventário automático | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | correção da data atualiza evento sem criar segunda notificação | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | revogação antes da confirmação retira da fila sem apagar o evento | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | reconcessão usa geração nova e não reutiliza a revogada | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | confirmação reconhece todos os eventos apresentados e impede reaparição | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | adiamento e fechamento do aplicativo preservam pendentes por recarga | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | reconhecimento rejeita perfil administrativo ou real sem leitura e sem escrita | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | JSON inválido e versão futura são preservados sem sobrescrita | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | documento persiste apenas referências e nunca Blob, base64 ou PNG | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | fila materializa somente imagens realmente adquiridas e ordena especiais antes das automá… | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | eventos ficam isolados entre os dois perfis controlados | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| achievement-notifications | integração preserva ordem: commit, inventário, reconciliação e apresentação | O → B | apagar | a ordem é contrato (evento só depois do inventário gravado), mas o teste de navegador já executa a conclusão e confere diálogo, eventos pendentes gravados e reaparição | tests/workout-celebration-flow.test.mjs › fluxo real: XP, celebração, Hall e notificações do perfil |
| achievement-notifications | janela exibe toda a lista em um di\u00e1logo acess\u00edvel | N-baixo | apagar | marcadores de acessibilidade (role, Tab, Escape) e texto; "toda a lista" já é conferido no navegador (nº de `h3` = nº de conquistas) | tests/workout-celebration-flow.test.mjs › fluxo real: XP, celebração, Hall e notificações do perfil (lista); acessibilidade sem cobertura, aceito |
| achievement-notifications | celebra\u00e7\u00e3o exige confirma\u00e7\u00e3o; notifica\u00e7\u00f5es gerais ainda pod… | B (+ N-baixo) | apagar | confirmação obrigatória, saída para o Hall só depois de confirmar, reconhecimento gravado e não-reaparição já são executados no navegador; travas de Escape/clique fora durante a celebração são UX (os eventos continuam pendentes, sem perda) | tests/workout-celebration-flow.test.mjs › fluxo real: XP, celebração, Hall e notificações do perfil |
| achievement-notifications | integração especial estabelece linha de base antes da mutação e reconcilia depois | O → N-alto | apagar e substituir por F3 (ou extrair `notificacaoAwareConcessao` para `.mjs` e virar P) | a ordem é contrato: linha de base de notificação e de XP ANTES da concessão especial; se vier depois, a concessão é absorvida em silêncio (sem aviso e, pela mesma função, sem XP da concessão). Só existe no TSX `BibliotecaConquistasEspecial.tsx` | (proposto) F3 |
| achievement-notifications | microetapa não reintroduz feed, kudos, Supabase ou alteração da seleção livre | N-baixo | apagar | ausência de palavras (`kudos`, `Supabase`) + presença de `chooseProjectedTreino(`; a seleção livre é de outra área | sem cobertura, risco baixo, aceito |
| achievement-notifications | estilos são responsivos, contrastantes e respeitam redução de movimento | N-baixo | apagar | CSS | sem cobertura, risco baixo, aceito |
| achievement-notifications | inventário persistido pode ser lido sem ser alterado | E | fica | executa `notificacoes-conquista.mjs` com storage em memória | — |
| coffee-tea-achievements | opcoes independentes, valores antigos e datas dos marcos | E | fica | executa conclusão/inventário/XP com storage em memória | — |
| coffee-tea-achievements | os cinco marcos sao concedidos uma vez na data exata | E | fica | executa conclusão/inventário/XP com storage em memória | — |
| coffee-tea-achievements | registro da conclusao guarda booleanos sem alterar XP e recusa duplicata | E | fica | executa conclusão/inventário/XP com storage em memória | — |
| coffee-tea-achievements | nenhuma, uma ou duas bebidas mant\u00eam exatamente 900 XP por conclus\u00e3o | E | fica | executa conclusão/inventário/XP com storage em memória | — |
| coffee-tea-achievements | b\u00f4nus autom\u00e1tico permanece separado dos 900 XP do treino | E | fica | executa conclusão/inventário/XP com storage em memória | — |
| coffee-tea-achievements | uma conclus\u00e3o preserva zero, uma, duas ou tr\u00eas conquistas em invent\u00e1rio, X… | E | fica | executa conclusão/inventário/XP com storage em memória | — |
| coffee-tea-achievements | dez PNGs oficiais sao identicos aos hashes aprovados, RGBA sRGB e transparentes | C | fica | hashes dos PNGs oficiais de Café/Chá em `public/` | — |
| coffee-tea-achievements | confirmacao final oferece cancelamento, checkboxes e retorno atual | B + N-alto | apagar e estender F1 | checkboxes Café/Chá, confirmar e ir para a tela de conclusão já são executados no navegador. NÃO coberto: "Voltar" e o reinício `setHadCafe(false); setHadCha(false)` ao reabrir; se quebrar, uma bebida marcada e cancelada vai para o registro do treino → conquista Café/Chá concedida errada (dado salvo) | tests/workout-celebration-flow.test.mjs › fluxo real: XP, celebração, Hall e notificações do perfil (checkboxes/confirmar); (proposto) F1-b (cancelar/reiniciar) |
| consecutive-weeks-evaluator | ativação nula retorna disabled sem praticantes | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | ativação e avaliação inválidas são diagnosticadas | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | avaliação anterior à ativação é inválida | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | ignora treino anterior à ativação e posterior à avaliação | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | rejeita treino incompleto, identidade e praticante ausentes sem interromper | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | data civil inválida não usa o instante como substituto | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | deduplica por ID e uma semana avança no máximo uma vez | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | praticantes são independentes | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | resultado independe da ordem e não altera entradas | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | semana civil começa segunda e termina domingo | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | domingo e segunda consecutivos pertencem a semanas diferentes | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | um ou vários treinos validam uma única semana | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | calcula duas, quatro, oito e doze semanas consecutivas | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | semana vazia quebra e treino posterior reinicia em um | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | lacuna entre registros quebra a sequência | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | semana atual treinada compõe e semana atual vazia não quebra | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | maior sequência histórica permanece distinta da atual | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | marcos atuais reiniciam depois da quebra | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | progresso cobre abaixo, igualdade, intervalo, vários marcos e máximo | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | restante usa o próximo marco do catálogo | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | marcos são lidos do catálogo fornecido | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | ativação no meio da semana considera somente dias posteriores | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | viradas de mês, ano e ano bissexto preservam semanas civis | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | campo date protege contra deslocamento por offset UTC | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | 20 de dezembro conta; 21 e 31 são ignorados | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | congelamento não avança nem quebra a sequência | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | retomada em primeiro de janeiro avança a sequência preservada | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | semana parcial anterior ao congelamento exige treino até dia 20 | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | semana totalmente congelada é neutra | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | semana parcialmente ativa após congelamento fica pendente e pode avançar | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | treino congelado não compensa semana ativa anterior | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | definições contínuas e sazonais são ignoradas sem erro | E | fica | executa `avaliador-semanas-consecutivas.mjs` | — |
| consecutive-weeks-evaluator | núcleo não persiste, concede, usa relógio implícito, React ou UI | B | apagar | relógio: os testes E com datas fixas falham se o avaliador usar a data de hoje; `window.`/`localStorage`: ReferenceError no Node + teste C de `cloud-sync`; JSX/`globals.css` em `.mjs` não compila | tests/consecutive-weeks-evaluator.test.mjs › ignora treino anterior à ativação e posterior à avaliação |
| consecutive-weeks-evaluator | sistema antigo, catálogo e telas permanecem isolados | B | apagar | `consecutive-weeks-evaluator` é nome antigo que não existe mais (asserção vazia); `evaluatorActivationDate: null` já é executado | tests/achievement-emblems.test.mjs › catálogo conserva ativação nula e Treinos Concluídos 250/500 sem duplicação; tests/achievement-engine.test.mjs › ativação nula desabilita motor, candidatos e inventários |
| continuous-achievement-evaluator | cenário equivalente ao C2 calcula 4 × 5 × 83 e apresenta 1,66 t | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | mesmo exercício em blocos distintos soma as voltas próprias | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | histórico expandido por volta soma ocorrências sem multiplicar novamente | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | histórico legado sem voltas usa fallback seguro de uma volta | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | voltas presentes mas inválidas não inventam volume | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | duas sessões reais resolvidas por exerciseId somam 3,32 t e alcançam 1 t na primeira data | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | família congelada vence catálogo futuro e formato singular legado é compatível | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | IDs reais não controlados cobrem as oito famílias técnicas | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | exercício sem família congelada ou vínculo estável permanece rejeitado | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | sistema com ativação nula retorna estado explícito desativado | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | exclui treino anterior e inclui treino no dia ou depois da ativação | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | exclui treino não concluído | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | deduplica pela identidade estável e conta no máximo uma unidade | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | prescrição exata e faixas usam média com piso | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | prescrição rejeita limites invertidos, zero, negativos e decimais | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | conta somente séries concluídas e limita à prescrição | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | exercício ou bloco explicitamente incompleto não contribui | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | agachamento calcula séries × repetições × carga total sem duplicação bilateral | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | levantamento terra calcula tonelagem | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | carga ausente ou zero gera tonelagem zero sem impedir treino | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | carga decimal é válida | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | carga executada com unidade preserva tonelagem de agachamento e levantamento terra | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | cargas negativas, NaN e infinitas não geram tonelagem | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | swing, barra fixa, apoios e abdominal somam repetições | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | isometria abdominal usa segundos e permanece separada | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | caminhada do fazendeiro usa metros e ignora carga | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | medida incompatível não contribui | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | famílias são vinculadas por ID, nunca pelo nome | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | exercício com múltiplas famílias contribui para cada linha compatível | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | exercício sem família relevante é diagnosticado | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | um e três treinos não formam mês; quatro formam | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | dois meses ativos são contados uma vez cada | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | deduplica antes de calcular mês ativo | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | limite de ativação dentro do mês exclui registros anteriores | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | marcos vêm do catálogo fornecido | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | progresso cobre abaixo, igualdade, intervalo, múltiplos e máximo | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | restante e percentual ficam limitados | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | caf\u00e9 e ch\u00e1 contam somente escolhas expl\u00edcitas | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | sequências e estações são ignoradas explicitamente | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | não altera a entrada e é independente da ordem | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | tolera registros corrompidos e expõe diagnósticos | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | cenário controlado inicial usa prescrições reais | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | cenário controlado avançado usa prescrições reais | E | fica | executa `avaliador-conquistas-continuas.mjs` | — |
| continuous-achievement-evaluator | núcleo não persiste, concede, importa React ou altera interface | B | apagar | `window.`/`localStorage`: ReferenceError no Node + teste C de `cloud-sync`; JSX em `.mjs` não roda; o avaliador não recebe data de avaliação (não há relógio a proteger) | tests/continuous-achievement-evaluator.test.mjs › sistema com ativação nula retorna estado explícito desativado |
| continuous-achievement-evaluator | sistema legado e ativação oficial permanecem isolados | B | apagar | `continuous-achievement-evaluator` é nome antigo (asserção vazia); ativação nula já é executada | tests/achievement-emblems.test.mjs › catálogo conserva ativação nula e Treinos Concluídos 250/500 sem duplicação |
| seasonal-achievement-evaluator | ativação nula retorna disabled | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | datas de ativação e avaliação inválidas são diagnosticadas | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | registros inválidos são isolados e diagnosticados | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | data civil inválida não recebe fallback de completedAt | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | ignora conclusões anteriores à ativação e posteriores à avaliação | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | deduplica exclusivamente pelo ID antes do total mensal | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | praticantes permanecem independentes | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | resultado independe da ordem e não altera entradas | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | um treino em dezembro não cumpre o mês | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | dois treinos até 20 de dezembro cumprem o mês | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | mais de dois treinos válidos também cumprem dezembro | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | treino em 20 de dezembro conta | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | treinos em 21 e 31 de dezembro não contam | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | um treino anterior ao congelamento e outro congelado não cumprem dezembro | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | dois treinos válidos mais treinos congelados mantêm dezembro cumprido | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | janeiro e fevereiro continuam exigindo quatro treinos | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | regra especial de dezembro vem do catálogo fornecido | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | Verão usa dezembro do ano anterior e janeiro e fevereiro do ano identificador | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | Outono, Inverno e Primavera usam seus limites civis exatos | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | fevereiro bissexto termina em 29 e ano comum em 28 | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | campo date preserva calendário civil apesar do offset de completedAt | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | IDs são determinísticos, únicos e anos diferentes independentes | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | estação futura fica upcoming e estação iniciada fica in_progress | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | estação não conclui antecipadamente mesmo com todos os meses já contabilizados | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | estação encerrada completa ou incompleta recebe estado exato | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | um mês incompleto impede a estação e informa meses restantes | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | ativação depois do começo torna a edição inelegível sem fabricar retroatividade | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | percentuais permanecem limitados entre zero e cem | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | Quatro Estações exige as quatro edições do mesmo ano | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | três estações não completam Quatro Estações e individuais permanecem | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | nenhuma estação concluída mantém quatro dependências restantes | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | Quatro Estações não mistura edições de anos diferentes | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | dependências anuais vêm do catálogo | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | definições alheias são ignoradas explicitamente | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | avaliador não persiste, concede, usa relógio implícito, React ou UI | B | apagar | relógio: testes E com datas fixas; `window.`/`localStorage`: ReferenceError + teste C de `cloud-sync` | tests/seasonal-achievement-evaluator.test.mjs › ignora conclusões anteriores à ativação e posteriores à avaliação |
| seasonal-achievement-evaluator | avaliador semanal permanece inalterado e isolado | N-baixo | apagar | procura `seasonal-achievement-evaluator` (nome antigo, não existe mais: asserção vazia) e `kudos` | sem cobertura, risco baixo, aceito |
| seasonal-achievement-evaluator | cada último dia da janela inicial mantém a edição elegível | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | primeiro dia do segundo mês torna a edição iniciada após o prazo | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | ativação em 20 de dezembro é elegível e em 21 de dezembro não é | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | treino anterior à ativação é excluído e treino no próprio dia é incluído | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |
| seasonal-achievement-evaluator | ativação tardia dentro da janela preserva a meta mensal integral | E | fica | executa `avaliador-conquistas-temporada.mjs` | — |

Observação (fora da tabela): `achievement-catalog-stage-1-4-1.test.mjs` importa outros 22 arquivos de teste (`import "./continuous-achievement-evaluator.test.mjs"` etc.). No `test:all` (um arquivo por vez) esses testes rodam duas vezes: no arquivo deles e de novo aqui. Apagar um teste de texto num desses arquivos tira as duas execuções; não muda a classificação acima. Para decidir: remover esses 22 `import` (o arquivo volta a ter só os próprios 36 testes) deixa o `test:all` mais rápido, sem perder nada.

#### 1. N-alto: cenários de navegador propostos

**F1: estender `tests/workout-celebration-flow.test.mjs`** (mesmo Vite, novos `t.test` dentro do `test` que já existe, para não abrir o Vite de novo). Cobre: `coffee-tea-achievements` › confirmacao final… (parte cancelar/reiniciar) e `achievement-catalog-stage-1-4-1` › persistência nova… (parte catálogo salvo).
- **F1-b (Café cancelado não vale)**: perfil de teste novo, entrar no treino, `Finalizar treino`, marcar Café (`.workout-beverage-option input`[0]), clicar `Voltar` (`.workout-completion-confirmation button.secondary`), clicar `Finalizar treino` de novo. Conferir: as duas caixas estão desmarcadas. Confirmar sem marcar nada. Conferir: resumo com 900 XP, nenhum `.achievement-notification-dialog`, e a última entrada de `terra-historico-treinos` do perfil com `hadCoffee:false` e `hadTea:false`.
- **F1-c (a conclusão usa o catálogo salvo)**: antes de entrar no perfil, gravar pelo navegador em `terra-conquistas-catalogo-v1` uma cópia de `INITIAL_CATALOGO_CONQUISTAS` com o nome da definição Café trocado para `Café E2E` (nome é editável depois de concessões). Rodar o cenário "uma conquista" (Café). Conferir: o `h3` do diálogo de celebração contém `Café E2E`. Se a conclusão deixar de ler o catálogo salvo, ela usa o catálogo inicial e mostra o nome original.

**F2: novo `tests/familia-conquista-navegador.test.mjs`** (um `test`, um Vite). Cobre `achievement-family-exercises` › Família de conquista começa recolhida e preserva seleção ao fechar (e a parte de dado de "Classificação e instrução começa recolhida…").
1. Entrar como administrador (PIN, como em `rotas-navegador.test.mjs`), abrir a Biblioteca de exercícios.
2. Cadastro: preencher nome `E2E família`; conferir que `details.achievement-family-choice` começa com `open===false`; abrir, marcar "Agachamento", fechar o `details`; conferir que o `summary` diz `Família de conquista — 1 selecionada`; salvar.
3. Ler `terra-exercicios-catalogo`: o exercício `E2E família` tem `achievementFamilyIds` igual a `[FAMILIA_CONQUISTA_IDS.squat]`.
4. Recarregar a página, editar o mesmo exercício: "Agachamento" continua marcado; marcar também "Levantamento terra", salvar. Conferir que o storage tem as duas IDs nessa ordem e que o formulário de cadastro voltou vazio (nenhuma caixa marcada).

**F3: concessão especial avisa o aluno** (novo teste de navegador ou, mais barato, refatoração). Cobre `achievement-notifications` › integração especial estabelece linha de base antes da mutação e reconcilia depois.
- Navegador: Mestre cria uma conquista especial (precisa enviar um PNG válido pelo `input[type=file]` via CDP `DOM.setFileInputFiles`) e a concede ao perfil de teste "Teste Inicial". Depois abrir esse perfil (PIN). Conferir: aparece `.achievement-notification-dialog` com a conquista especial, `terra-conquistas-notificacoes-v1` tem 1 evento `pending` com `source:"special"` e o XP do perfil subiu o bônus especial.
- Alternativa (decidir na fase 2): mover `notificacaoAwareConcessao` de `BibliotecaConquistasEspecial.tsx` para um `.mjs` (ex.: `gamificacao/concessao-com-notificacao.mjs`) e testar com storage em memória: depois de `operation()` conceder, `reconcileNotificacoesConquista` devolve 1 pendente. Se a linha de base for criada depois, devolve 0. Isso mexe em `src/`, então precisa de autorização. É mais barato e mais estável que o PNG pelo navegador.

#### 2. P (vira teste de módulo)
Nenhum. Toda regra de módulo desta área já é executada pelos 251 testes E. Os testes de texto que sobram conferem tela (TSX/CSS) ou nomes antigos. A única candidata a P depende de extrair código de um TSX (F3, alternativa acima).

#### 3. Mutações para prova
Para cada mutação: arquivo, edição exata (antes → depois) e o teste que deve falhar.

Risco alto (B e N-alto):
1. `src/funcionalidades/gamificacao/motor-conquistas.mjs` (l. 276): `const evaluation = civilDay(evaluationDate);` → `const evaluation = civilDay(evaluationDate ?? new Date().toISOString().slice(0,10));`. Deve falhar: `achievement-engine` › data de avaliação inválida não usa relógio nem cria estado técnico (o caso `undefined` passa a avaliar).
2. `src/funcionalidades/gamificacao/avaliador-semanas-consecutivas.mjs` (l. 56): `const evaluation=civilDay(evaluationDate);` → `const evaluation=civilDay(new Date().toISOString().slice(0,10));`. Deve falhar: `consecutive-weeks-evaluator` › ignora treino anterior à ativação e posterior à avaliação (também: avaliação anterior à ativação é inválida).
3. `src/funcionalidades/gamificacao/avaliador-conquistas-temporada.mjs` (l. 52): `const evaluation=civilDay(evaluationDate);` → `const evaluation=civilDay(new Date().toISOString().slice(0,10));`. Deve falhar: `seasonal-achievement-evaluator` › ignora conclusões anteriores à ativação e posteriores à avaliação.
4. `src/funcionalidades/gamificacao/avaliador-conquistas-continuas.mjs` (l. 85, primeira linha do corpo da função): inserir `window.localStorage.getItem("x");` antes de `if(!catalogo?.evaluatorActivationDate)`. Deve falhar com ReferenceError: `continuous-achievement-evaluator` › sistema com ativação nula retorna estado explícito desativado. O C `cloud-sync` › o app só grava no localStorage pela porta única (appStorage) também falha.
5. `src/funcionalidades/gamificacao/inventario-conquistas.mjs` (l. 24–27, `createEmptyInventarioConquistas`): `schemaVersion: INVENTARIO_CONQUISTAS_SCHEMA_VERSION,` → `schemaVersion: INVENTARIO_CONQUISTAS_SCHEMA_VERSION, updatedAt: new Date().toISOString(),`. Deve falhar: `achievement-inventory` › documento vazio possui schema explícito e nenhum instante implícito.
6. `src/funcionalidades/gamificacao/catalogo-conquistas.mjs` (l. 97): `evaluatorActivationDate: null,` → `evaluatorActivationDate: "2026-01-01",`. Deve falhar: `achievement-emblems` › catálogo conserva ativação nula e Treinos Concluídos 250/500 sem duplicação; `achievement-engine` › ativação nula desabilita motor, candidatos e inventários.
7. `src/app/hooks/use-app-controller.tsx` (conclusão, ~l. 1492): `reconcileNotificacoesConquista({storage:appStorage,profile:perfilConquista,inventory:after.inventory,` → `…inventory:before.inventory,`. Deve falhar: `workout-celebration-flow` › fluxo real: XP, celebração, Hall e notificações do perfil (cenário "uma conquista", asserção "celebração não reconhece notificações do perfil": pendentes 0 ≠ 1).
8. `src/app/hooks/use-app-controller.tsx` (l. 1063–1068, `confirmCelebracaoConquistaTreino`): apagar a linha `exitSession();`. Deve falhar: `workout-celebration-flow` › fluxo real… (`waitFor('.select-screen')` estoura o tempo).
9. `src/app/hooks/use-app-controller.tsx` (l. 1051): `eventIds:presentedItems.map(item=>item.eventId)` → `eventIds:[]`. Deve falhar: `workout-celebration-flow` › fluxo real… ("conquista reconhecida não deve reaparecer").
10. `src/funcionalidades/alunos/componentes/AbaTreinoAluno.tsx` (l. 61): `onClick={() => { setHadCafe(false); setHadCha(false); setShowConclusaoTreinoConfirmation(true); }}` → `onClick={() => { setShowConclusaoTreinoConfirmation(true); }}`. Deve falhar: F1-b (caixa Café continua marcada depois de Voltar; `hadCoffee:true` no histórico). Hoje nenhum teste falha.
11. `src/app/hooks/use-app-controller.tsx` (~l. 1468, conclusão): `const catalogo=(()=>{const read=readCatalogoConquistasForBiblioteca(appStorage);return read.compatible?read.catalog:INITIAL_CATALOGO_CONQUISTAS;})();` → `const catalogo=INITIAL_CATALOGO_CONQUISTAS;`. Deve falhar: F1-c (o `h3` mostra "Café…" original em vez de `Café E2E`). Hoje a regex do teste de catálogo NÃO falha com essa mutação, porque ainda há outras 5 chamadas.
12. `src/funcionalidades/treinadores/componentes/AbaExerciciosTreinador.tsx` (l. 57): `onChange={ids=>setNewExercicio({...newExercicio,achievementFamilyIds:ids})}` → `onChange={()=>{}}`. Deve falhar: F2 passo 3. A regex atual também não pega, porque só confere `selectedIds=` e o `onChange` do componente filho.
13. `src/funcionalidades/gamificacao/componentes/BibliotecaConquistasEspecial.tsx` (l. 38): apagar `initializeNotificacaoConquistaBaseline({storage:appStorage,profile,inventory:inventario.inventory,specialDefinitions:registros,specialGrants:concessoes});`. Também vale mover o laço `for(const profile of targets){…}` para depois de `const result=await operation();`. Deve falhar: F3 (nenhum evento especial pendente).

Risco baixo (amostra; devem passar sem falha nenhuma, o que é aceito):
14. `src/funcionalidades/gamificacao/componentes/EmblemaConquista.tsx` (l. 31): `loading={priority?"eager":"lazy"}` → `loading="eager"`. Nenhum teste falha.
15. `src/app/globals.css`: em `.achievement-family-choice summary{…}`, apagar `text-transform:uppercase`. Nenhum teste falha.
16. `src/funcionalidades/gamificacao/componentes/NotificacaoConquistaDialog.tsx` (l. 19): `if(event.key==="Escape"&&!conclusaoXp&&!busy)` → `if(event.key==="Escape"&&!busy)`. Nenhum teste falha. Efeito: Esc fecha a celebração; os eventos continuam `pending` e reaparecem no perfil, sem perda de dado.

### Gamificação — conquistas especiais, reais e de teste; conclusão de treino

Arquivos: `tests/special-achievement-grants`, `special-achievements`, `real-achievement-activation`, `test-achievement-persistence`,
`test-scenarios-stage-1-4-1`, `repeated-test-workout-completion`, `workout-celebration-flow` (todos `.test.mjs`).
Tudo abaixo foi conferido no código (`src/` só leitura). Sonda executada fora do repo: `processRealConclusaoConquista`
grava só `terra-conquistas-ativacoes-v1` e `terra-conquistas-inventario-v1` (então o P4 é viável).

Abreviações de arquivo na coluna "cobre": `grants`=special-achievement-grants, `special`=special-achievements,
`real`=real-achievement-activation, `testpers`=test-achievement-persistence, `repeated`=repeated-test-workout-completion,
`celebration`=workout-celebration-flow, `partial`=partial-workout-completion, `master-lib`=master-achievement-library.

| arquivo | teste | cat | ação | motivo | cobre (arquivo › teste) |
|---|---|---|---|---|---|
| special-achievement-grants | acesso administrativo exige os quatro sinais e barra URL, Conselheiro e Praticante | E | manter | executa o repositório com um backend que falha se for tocado | — |
| special-achievement-grants | somente os dois IDs controlados com isTestData true são elegíveis | E | manter | executa | — |
| special-achievement-grants | perfil real hidratado preserva elegibilidade entre listagem e transação | E | manter | executa | — |
| special-achievement-grants | perfil real é rejeitado antes de consultar o adaptador | E | manter | executa | — |
| special-achievement-grants | concessão individual funciona para Teste Inicial e Teste Avançado | E | manter | executa | — |
| special-achievement-grants | lote aos dois perfis e everGranted usam uma única mutação atômica | E | manter | executa | — |
| special-achievement-grants | falha transacional no lote preserva definição e não deixa concessão parcial | E | manter | executa | — |
| special-achievement-grants | data civil atual e passada são aceitas, futura e calendário inválido são rejeitados sem fuso | E | manter | executa | — |
| special-achievement-grants | definição arquivada, inválida e futura bloqueia nova concessão sem ser alterada | E | manter | executa | — |
| special-achievement-grants | clique repetido e segunda concessão ativa são idempotentes sem escrita | E | manter | executa | — |
| special-achievement-grants | correção de data preserva identidade e firstGrantedAt e no-op não escreve | E | manter | executa | — |
| special-achievement-grants | revogação preserva registro e everGranted e bloqueia exclusão futura | E | manter | executa | — |
| special-achievement-grants | reconcessão reutiliza identidade, limpa revogação corrente e incrementa histórico | E | manter | executa | — |
| special-achievement-grants | autoridade visual exige definição válida e concessão ativa, inclusive se arquivada depois | E | manter | executa | — |
| special-achievement-grants | recarga consulta a store grants e preserva a projeção sem duplicar Blob | E | manter | executa (backend de memória) | — |
| special-achievement-grants | Galeria mostra especial sem ativação automática e painel a projeta primeiro sem progresso | E | manter | executa | — |
| special-achievement-grants | especiais são ordenadas por data decrescente com desempate técnico | E | manter | executa | — |
| special-achievement-grants | banco evolui sem duplicar PNG e usa store e índice composto de concessões | C + P (misto) | manter as 2 asserções de constante (`CONQUISTA_ESPECIAL_DATABASE_VERSION===2`, `CONCESSAO_..._STORE_NAME==="grants"`: são identificadores do dado salvo, mudar = perder concessões); apagar só os 2 `assert.match` no fonte; reescrever como P1 | o índice único e a transação conjunta moram em `createIndexedDbConquistaEspecialBackend(factory)`, que aceita uma fábrica injetada | P1 (novo) |
| special-achievement-grants | UI lista somente perfis controlados, confirma ações e revoga object URLs | N-baixo (misto) | apagar | rótulos, `role="alert"`, "Processando…", CSS, `revokeObjectURL` (vazamento de memória) e a ordem "Conquistas especiais" antes de `model.sections` (O) = aparência. As partes de risco alto já têm comportamento: "lista somente perfis controlados" → B; "confirma ações" → P3 | B: real › "lote especial aceita reais e controlados, exclui quarentena e bloqueia duplicação" e grants › "somente os dois IDs controlados com isTestData true são elegíveis"; confirmação: P3 |
| special-achievement-grants | concessões preservam inventários automáticos, XP, ranking e histórico | P + N-alto (misto) | apagar; o `doesNotMatch` do domínio vira P2; os `assert.match` de `initializeNotificacaoConquistaBaseline`/`reconcileNotificacoesConquista` no componente viram o fluxo de navegador D | o componente `BibliotecaConquistasEspecial.tsx` (`notificacaoAwareConcessao`) é quem cria linha de base, concede XP especial (`reconcileXpRecompensasFromBaseline`) e notifica: dado salvo (XP), só existe na tela | P2 (novo) + Fluxo D |
| special-achievements | acesso exige simultaneamente papel, permissão, autenticação e painel autorizado | E | manter | executa | — |
| special-achievements | criação válida gera ID injetável estável e categoria special | E | manter | executa | — |
| special-achievements | nome e edição duplicados são rejeitados ignorando caixa, acentos e espaços | E | manter | executa | — |
| special-achievements | mesmo nome pode existir em edições diferentes | E | manter | executa | — |
| special-achievements | assinatura e MIME são verificados no arquivo real | E | manter | executa | — |
| special-achievements | decodificação inválida, dimensão incorreta e ausência real de transparência são rejeitadas | E | manter | executa | — |
| special-achievements | arquivo acima de 5 MB é rejeitado antes da decodificação | E | manter | executa | — |
| special-achievements | bytes originais e SHA-256 correto são preservados | E | manter | executa | — |
| special-achievements | persistência usa banco e store IndexedDB exclusivos e nunca localStorage | C + P (misto) | manter as 3 asserções de constante (`CONQUISTA_ESPECIAL_DB_NAME==="rpg-terra-special-achievements-v1"`, store `"definitions"`, schema 1: nome do banco = chave de dado, regra 1 do CLAUDE.md); apagar só o `match`/`doesNotMatch` no fonte; substituídos por P1 (usa IndexedDB) e P2 (não toca localStorage/sessionStorage/fetch) | o teste do `cloud-sync` sobre localStorage ignora `.mjs`, então não cobre este módulo | P1 + P2 (novos) |
| special-achievements | abrir, pesquisar, filtrar e cancelar não produzem escrita | E | manter | executa | — |
| special-achievements | acesso forjado e ações sem confirmação são barrados antes do armazenamento | E | manter | executa | — |
| special-achievements | criação somente persiste depois da confirmação explícita | E | manter | executa | — |
| special-achievements | conteúdo idêntico não escreve e edição preserva ID, createdAt e categoria | E | manter | executa | — |
| special-achievements | substituição exige confirmação e troca Blob atomicamente | E | manter | executa | — |
| special-achievements | falha transacional na substituição preserva integralmente imagem anterior | E | manter | executa | — |
| special-achievements | arquivamento e restauração confirmados reutilizam o mesmo ID | E | manter | executa | — |
| special-achievements | exclusão forte funciona somente quando everGranted é false | E | manter | executa | — |
| special-achievements | duas criações simultâneas equivalentes geram no máximo um registro | E | manter | executa | — |
| special-achievements | falha de transação não cria registro parcial | E | manter | executa | — |
| special-achievements | documentos inválidos e versões futuras são isolados e preservados | E | manter | executa | — |
| special-achievements | domínio especial não toca catálogo, inventários, concessões ou progresso | P | apagar; reescrever como P2 | o módulo não recebe `storage`; a forma real de provar "não toca" é armar armadilhas em `globalThis.localStorage/sessionStorage/fetch` e rodar todas as operações | P2 (novo) |
| special-achievements | UI exige autorização composta, mantém divisões separadas e gerencia URLs com ciclo de vida | N-baixo (misto) | apagar | rótulos "Automáticas/Especiais/Nova conquista especial", Escape, `aria-modal`, `revokeObjectURL`, ausência de `toast`/`dangerouslySetInnerHTML` = aparência/acessibilidade. Partes de risco alto já cobertas: a trava de permissão (B) e `disabled={busy}` (B, contra criação dupla) | B: master-lib › "somente a permissão real do Mestre expõe e administra a Biblioteca" (aba bloqueada para Conselheiro); special › "acesso exige simultaneamente papel, permissão, autenticação e painel autorizado" (repositório recusa sem PIN/painel); special › "duas criações simultâneas equivalentes geram no máximo um registro" |
| special-achievements | layout especial é responsivo e possui cartões, foco e controles legíveis | N-baixo | apagar | só CSS (grade, `@media`, `:focus-visible`) | sem cobertura, risco baixo, aceito |
| special-achievements | os 83 PNGs aprovados permanecem com o hash agregado byte a byte | C | manter | arquivos de `public/` exigidos pelo catálogo | — |
| real-achievement-activation | elegibilidade real exige praticante ativo, ID estável e ausência de quarentena | E | manter | executa | — |
| real-achievement-activation | nome semelhante não autoriza perfil sem identidade e estado elegíveis | E | manter | executa | — |
| real-achievement-activation | abrir, hidratar, selecionar treino e abandonar não ativam perfil real | E | manter | executa | — |
| real-achievement-activation | primeiro commit válido cria ativação versionada e inclui a própria sessão | E | manter | executa | — |
| real-achievement-activation | fronteira pela sessão âncora exclui anteriores inclusive no mesmo dia | E | manter | executa | — |
| real-achievement-activation | âncora ausente falha fechada sem ampliar histórico ou inventário | E | manter | executa | — |
| real-achievement-activation | ativação e inventário sobrevivem à recarga com hidratação idempotente | E | manter | executa | — |
| real-achievement-activation | ativações reais são individuais e não usam a chave controlada | E | manter | executa | — |
| real-achievement-activation | catálogo global permanece com ativação nula | E | manter | executa | — |
| real-achievement-activation | Galeria real mostra estado inativo, depois progresso iniciado em um | E | manter | executa | — |
| real-achievement-activation | pipeline real preserva e reidrata quatro sessões C como 6,64 t | E | manter | executa (conclusão → commit → JSON → hidratação → Galeria) | — |
| real-achievement-activation | as oito famílias atravessam conclusão, commit, JSON, adaptador e Galeria reais | E | manter | executa | — |
| real-achievement-activation | linha de base real é silenciosa e aquisição posterior gera notificação automática | E | manter | executa | — |
| real-achievement-activation | conquista especial pode existir e notificar antes da ativação automática | E | manter | executa | — |
| real-achievement-activation | lote especial aceita reais e controlados, exclui quarentena e bloqueia duplicação | E | manter | executa | — |
| real-achievement-activation | integração mantém commit antes de ativação, inventário e notificações e restringe consumo ao próprio praticante | O → N-alto (misto) + B | apagar | (a) commit ANTES da ativação é o próprio contrato (se o commit falhar, nada de conquista) → Fluxo A2; (b) ativação → inventário → notificação: B; (c) "só o próprio praticante consome" (permissão) → Fluxo C; (d) `hydrateRealConquistaPersistence` ligado na abertura → Fluxo A4; (e) `allowCompletedCycleRepeat:isAuthorizedTestPerfilConquista` → Fluxos A1 e B1 | (b) B: celebration › "fluxo real: XP, celebração, Hall e notificações do perfil" (sub-testes "uma/duas/três conquistas" conferem diálogo e `pending===count`); demais: Fluxos A1, A2, A4, B1, C |
| real-achievement-activation | legado, ranking, Café e Chá permanecem isolados | P + N-baixo (misto) | apagar; parte da persistência vira P4; `doesNotMatch(page,/sidebar-achievements\|achievement-feed/)` é visual antigo removido | P4 prova pelo comportamento quais chaves o adaptador grava e que não chama rede | P4 (novo); marcadores visuais: sem cobertura, risco baixo, aceito |
| test-achievement-persistence | catálogo global continua nulo e autorização exige ID controlado com flag real | E | manter | executa | — |
| test-achievement-persistence | abrir aplicação, perfil ou treino não ativa nem cria documentos | E | manter | executa | — |
| test-achievement-persistence | abandono, conclusão parcial e evento não aplicado não ativam | E | manter | executa | — |
| test-achievement-persistence | conclusão precisa existir no histórico aceito antes de ativar | E | manter | executa | — |
| test-achievement-persistence | primeiro RegistroTreino válido ativa pela data civil e já conta | E | manter | executa | — |
| test-achievement-persistence | histórico anterior à ativação não conta e o segundo treino posterior incorpora | E | manter | executa | — |
| test-achievement-persistence | ativações dos dois perfis são independentes | E | manter | executa | — |
| test-achievement-persistence | nome semelhante, perfil real, flag genérica e ID controlado sem flag são rejeitados | E | manter | executa | — |
| test-achievement-persistence | filtro de autorização ocorre antes de acessar o histórico geral | E | manter | executa | — |
| test-achievement-persistence | hidratação preserva ativação e restaura inventário sem duplicar | E | manter | executa | — |
| test-achievement-persistence | mesma conclusão é idempotente, não reescreve e preserva primeira data | E | manter | executa | — |
| test-achievement-persistence | segunda conquista é incorporada e progresso recalculável não é persistido | E | manter | executa | — |
| test-achievement-persistence | catálogo, histórico, XP e ranking não são escritos pelo adaptador | E | manter | executa (conjunto de chaves gravadas) | — |
| test-achievement-persistence | JSON inválido e schema inválido são tolerados sem apagamento silencioso | E | manter | executa | — |
| test-achievement-persistence | versões futuras de ativação e inventário são preservadas | E | manter | executa | — |
| test-achievement-persistence | falha ao escrever inventário não desfaz conclusão e hidratação posterior recupera | E | manter | executa | — |
| test-achievement-persistence | limpeza técnica remove somente o perfil escolhido | E | manter | executa | — |
| test-achievement-persistence | limpeza do segundo perfil é independente e perfil real não pode ser limpo | E | manter | executa | — |
| test-achievement-persistence | limpeza ausente é no-op e nunca executa automaticamente | E | manter | executa | — |
| test-achievement-persistence | persistência integra após o commit e a Galeria separada não cria notificação | O → N-alto (misto) + B + N-baixo | apagar | (a) ordem commit → `processTestConclusaoConquista` = contrato → Fluxo A2 (variante perfil de teste); (b) `if (conclusaoBloco.kind === "empty") return` → B (o módulo recusa zero blocos, e a tela passa `completedBlockIds`); (c) `completionResult: result` no ramo de teste → Fluxo B1; (d) `doesNotMatch(runtime,/…notification/)` → B (conjunto de chaves gravadas) + P4 (rede); (e) CSS e rótulos "Galeria de conquistas", "Conquistas <b>{n}</b>" → N-baixo | (b) B: partial › "zero blocos não grava XP, frequência, ciclo, histórico, café ou chá"; (d) B: testpers › "catálogo, histórico, XP e ranking não são escritos pelo adaptador"; (a)(c): Fluxos A2, B1 |
| test-achievement-persistence | Café e Chá seguem sem itens e documentos ficam limitados aos IDs controlados | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | cria exatamente os dois perfis de teste com IDs estáveis | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | perfis possuem marcação interna explícita e fluxo normal ativo | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | preparação de perfis é idempotente e não duplica na hidratação | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | perfil existente preserva dados acrescentados posteriormente | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | perfil deliberadamente em quarentena não é ressuscitado | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | ranking exclui perfis de teste pela marcação e preserva perfis reais | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | população central de métricas mantém somente dados reais sem alterar a origem | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | cria exatamente os dois treinos controlados com IDs estáveis | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | treino inicial possui composição exata por IDs oficiais | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | treino avançado possui composição exata por IDs oficiais | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | prescrições são exatas e respeitam repetição, distância e tempo | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | treinos não possuem cargas fictícias | E | manter | regex sobre o JSON dos DADOS exportados, não sobre o código | — |
| test-scenarios-stage-1-4-1 | preparação de treinos é idempotente e respeita quarentena | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | treino real e alterações posteriores permanecem intactos | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | planos vinculam cada perfil ao treino correspondente sem progresso fictício | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | hidratação de planos é idempotente e preserva execução posterior | E | manter | executa | — |
| test-scenarios-stage-1-4-1 | Hall inclui selo e sementes sem criar ambiente separado | N-baixo | apagar | selo "Perfil de teste"/classe CSS = aparência; ligação `seedTestPerfis` só afeta perfis fictícios (sem dado de praticante real). O Fluxo B1 confere de quebra o selo e a semeadura | sem cobertura dedicada, risco baixo, aceito (B1 cobre de passagem) |
| test-scenarios-stage-1-4-1 | cenário não cria histórico, XP, kudos ou conquistas | E | manter | regex sobre o JSON dos dados semeados | — |
| test-scenarios-stage-1-4-1 | não existe integração geral nova com o Criador de Treino | N-baixo | apagar | regra de arquitetura (dois `.mjs` não citam `TEST_EXERCICIO_IDS`); nada muda para o usuário | sem cobertura, risco baixo, aceito |
| repeated-test-workout-completion | `${key === "initial" ? "Teste Inicial" : "Teste Avançado"} conclui duas sessões do mesmo treino no mesmo dia` (2 casos) | E | manter | executa | — |
| repeated-test-workout-completion | mesma sessão continua idempotente apesar do plano já avançado | E | manter | executa | — |
| repeated-test-workout-completion | Teste Avançado soma levantamento terra imediatamente, após recarga e em segunda execução legítima | E | manter | executa | — |
| repeated-test-workout-completion | Teste Avançado registra 1.000 kg por 5 repetições como 5.000 kg além do ciclo | E | manter | executa | — |
| repeated-test-workout-completion | conclusão além do ciclo persiste histórico, XP, inventário e notificação automática | E | manter | executa | — |
| repeated-test-workout-completion | Teste Inicial mantém o mesmo progresso por ID estável no Agachamento | E | manter | executa | — |
| repeated-test-workout-completion | reavaliação não duplica inventário nem altera primeira data | E | manter | executa | — |
| repeated-test-workout-completion | perfis controlados mantêm IDs, históricos e inventários isolados | E | manter | executa | — |
| repeated-test-workout-completion | falha do adaptador de conquistas não desfaz histórico, XP ou ciclo | E | manter | executa | — |
| repeated-test-workout-completion | perfil real continua impedido de ultrapassar o total canônico do ciclo | E | manter | executa | — |
| repeated-test-workout-completion | interface usa identidade de sessão e trava o callback antes de qualquer escrita | O + B + P + N-alto (misto) | apagar | (a) trava `completedTreinoSessions` antes do commit: a duplicação de dado é impedida pelo módulo (mesmo `executionId` → mesmo `id` → `applied:false`), e `completeTreino` é síncrono até o commit, então um 2º clique só roda depois dele → B; (b) 3 regex em `operacoes-treino.mjs` → B; (c) `expectedCompletedCount` divergente nunca é executado com valor errado → P5 + Fluxo A3 (ligação na tela); (d) `allowCompletedCycleRepeat:isAuthorizedTestPerfilConquista(...)` → Fluxos A1/B1 | (a) B: repeated › "mesma sessão continua idempotente apesar do plano já avançado"; (b) B: repeated › "mesma sessão continua idempotente apesar do plano já avançado" (`existingEntries.some`), repeated › "perfil real continua impedido de ultrapassar o total canônico do ciclo" (limite do ciclo), repeated › "Teste Inicial conclui duas sessões do mesmo treino no mesmo dia" (`allowCompletedCicloRepeat !== true`: o 3º treino passa do ciclo de 2); (c) P5 + Fluxo A3 |
| workout-celebration-flow | fluxo real: XP, celebração, Hall e notificações do perfil | E | manter | navegador real; 4 sub-testes ("sem conquista", "uma conquista", "duas conquistas", "três conquistas") | — |

#### 1. N-alto — cenários de navegador propostos

Proposta: um arquivo novo `tests/conclusao-treino-navegador.test.mjs` com UM Vite (`before`/`after` com `startViteApp()`),
dois `test()` (um por fluxo) e sub-testes `t.test` com Chrome novo cada (como `workout-celebration-flow`). A semeadura
usa o mesmo `Page.addScriptToEvaluateOnNewDocument` de `workout-celebration-flow` (`enterTreino`), que já sabe montar perfil real,
treino de 1 bloco, plano, histórico e marcas de demonstração; vale extrair esse `seed` para `tests/helpers/` e reaproveitar.

**Fluxo 1 — `test("conclusão de treino: barreiras de dado na tela")`** (perfil do Praticante)
- **A1 — perfil real não passa do ciclo** (cobre `allowCompletedCycleRepeat:isAuthorizedTestPerfilConquista`). Semear perfil real
  (`isTestData:false`), plano `{totalCycles:1, workoutIds:[w], completed:[1 item]}` e 1 entrada de histórico. Entrar com PIN 0000,
  aba Treino, concluir o bloco, "Finalizar treino", confirmar. Conferir: aviso "Este ciclo já foi concluído."; tamanho de
  `terra-historico-treinos[nome]` continua 1; `terra-registro-frequencia` igual; `xpTotal` em `terra-alunos` igual.
  (Se a tela não oferecer o botão com ciclo completo, o teste deve conferir isso e o histórico igual: é a mesma proteção.)
- **A2 — commit falha → nenhuma conquista** (cobre a ORDEM commit → ativação/inventário/notificação, nos dois ramos). Antes de
  confirmar, `browser.evaluate` troca `Storage.prototype.setItem` por uma versão que lança erro só para `'terra-historico-treinos'`
  (o `appStorage` grava via `window.localStorage.setItem`). Confirmar. Conferir: aviso "Não foi possível salvar a conclusão";
  `terra-conquistas-ativacoes-v1`, `terra-conquistas-ativacoes-teste-v1` e `terra-conquistas-inventario-v1` ausentes;
  `terra-historico-treinos` e `terra-registro-frequencia` iguais ao semeado (rollback); `terra-pendente-conclusao-treino-v1` ausente.
  Rodar 2 vezes: perfil real (ramo `processRealConclusaoConquista`) e "Teste Inicial" (ramo `processTestConclusaoConquista`).
- **A3 — outra aba avançou o ciclo** (cobre `expectedCompletedCount:cicloAluno.completed.length`). Plano com 1 treino e
  `totalCycles:12`, 0 concluídos. Abrir a aba Treino, concluir o bloco; ANTES de "Finalizar", `evaluate` grava em
  `localStorage` um `terra-planos-ciclo` com 1 `completed` a mais (mesmo `updatedAt`, como faria outra aba) e o histórico
  correspondente. Confirmar. Conferir: aviso "A prescrição avançou em outra aba…"; histórico com 1 entrada (só a "da outra aba").
  Obs.: com 1 só treino e o mesmo `updatedAt`, a assinatura da prescrição e o treino recomendado não mudam, então só o
  `expectedCompletedCount` barra — a mutação abaixo derruba o teste.
- **A4 — hidratação na abertura recupera inventário** (cobre a chamada `hydrateRealConquistaPersistence` no controlador).
  Semear perfil real com 10 entradas de histórico, `terra-conquistas-ativacoes-v1` com âncora na 1ª (igual ao cenário
  "três conquistas") e SEM `terra-conquistas-inventario-v1`. Abrir `/aluno/<id>` e entrar com PIN. Conferir: aparece
  `terra-conquistas-inventario-v1` com inventário do `practitionerId` contendo `completed-workouts` (10 treinos).
- **B1 — perfil de teste conclui além do ciclo e usa a persistência de teste** (cobre `allowCompletedCycleRepeat` no ramo de teste,
  `completionResult: result` e, de passagem, `seedTestPerfis` e o selo). Semear `terra-alunos` SEM os perfis de teste (o app semeia),
  e `terra-planos-ciclo` para "Teste Inicial" com o treino `TEST_TREINO_IDS.initial`, `totalCycles:1`, 1 concluído. No Hall,
  conferir cartão "Teste Inicial" com `.test-profile-badge` "Perfil de teste". Entrar (PIN 0000), concluir os blocos e confirmar.
  Conferir: `.complete-screen` aparece; histórico de "Teste Inicial" +1; `terra-conquistas-ativacoes-teste-v1` com ativação de
  `practitioner-test-initial`; `terra-conquistas-ativacoes-v1` ausente.

**Fluxo 2 — `test("Mestre: quem vê e quem concede conquistas")`** (sessão de Mestre semeada em `sessionStorage`, como
`rotas-navegador.test.mjs` › `SESSAO_ADMINISTRADOR`)
- **C — Mestre olhando o perfil do praticante não consome as notificações dele** (cobre o `currentRole==="practitioner" && …
  routedPerfilAluno?.id===perfilGaleriaConquista?.id && isEligiblePerfilConquista` em `refreshNotificacoesConquista` e
  `confirmNotificacoesConquista`). Semear perfil real com inventário e um evento `pending` em `terra-conquistas-notificacoes-v1`
  (pode copiar o estado que o cenário "uma conquista" do `celebration` deixa). Com sessão de Mestre, abrir `/aluno/<id>/treino-de-hoje`.
  Conferir: `.achievement-notification-dialog` não aparece; o documento de notificações fica byte a byte igual.
  Depois, como praticante (PIN 0000), o diálogo aparece (controle positivo).
- **D — conceder conquista especial pelo painel gera XP e notificação só para o alvo** (cobre `notificacaoAwareConcessao` em
  `BibliotecaConquistasEspecial.tsx`: linha de base antes, `reconcileXpRecompensasFromBaseline` e `reconcileNotificacoesConquista` depois).
  Abrir `/treinador/conquistas` como Mestre, "Especiais" → "Nova conquista especial", enviar por `DOM.setFileInputFiles` um PNG
  1024×1024 com transparência gerado no teste (zlib), confirmar; "Conceder" a "Teste Inicial" com a data de hoje, confirmar.
  Conferir: `xpTotal` de "Teste Inicial" sobe 3000 (`XP_RECOMPENSAS.specialAchievement`); "Teste Avançado" não muda;
  `terra-conquistas-notificacoes-v1` tem evento `pending` `source:"special"` só para `practitioner-test-initial`;
  `terra-historico-treinos` não muda. Entrar como "Teste Inicial" (PIN 0000): diálogo mostra o nome da conquista especial.
  É o sub-teste mais caro (upload); ver dúvidas.

#### 2. P — testes de módulo propostos

- **P1 — `src/funcionalidades/gamificacao/conquistas-especiais.mjs` › `createIndexedDbConquistaEspecialBackend(factory)`**
  (com `createConquistaEspecialRepository` e `createConcessaoConquistaEspecialRepository` de `concessoes-conquistas-especiais.mjs`).
  Fábrica IndexedDB falsa escrita no teste (não há `fake-indexeddb` no projeto; `tests/backup-export.test.mjs` tem `indexedFactory`
  só de leitura — servirá de base): `databases()`, `open(name,version)` disparando `onupgradeneeded`/`onsuccess` em microtarefa,
  `objectStoreNames.contains`, `createObjectStore` e `createIndex` registrando chamadas, `transaction(names,mode)` registrando
  nomes e modo, `getAll/put/add/delete` com `onsuccess`, `oncomplete` depois das requisições e `abort()`. Casos:
  (a) banco inexistente + criação confirmada → `open("rpg-terra-special-achievements-v1",2)`, store `definitions` e `grants` com
  `keyPath:"id"`, índice `achievementPractitioner` sobre `["achievementId","practitionerId"]` com `unique:true`;
  (b) banco v1 com 1 definição → upgrade cria só `grants`+índice, não recria `definitions`, a definição (mesmo Blob) continua lá;
  (c) `grantBatch` para 2 perfis → UMA transação `["definitions","grants"]` em `"readwrite"`, 2 `put` em grants e 1 em definitions;
  (d) `databases()` informa versão 3 → `readState` rejeita `schema-future` e nenhuma transação de escrita é aberta;
  (e) operação que lança dentro de `mutateState` → `abort()` chamado e nada gravado; (f) `factory` ausente → erro `indexeddb-unavailable`;
  (g) leitura sem banco (`databases()` vazio) → `readAll()` devolve `[]` sem criar banco.
- **P2 — mesmos dois módulos, "não toca outro armazenamento"**. Em `try/finally`, trocar `globalThis.localStorage`,
  `globalThis.sessionStorage` por `Proxy` que lança em qualquer acesso e `globalThis.fetch` por função que lança; rodar com
  `createMemoryConquistaEspecialBackend` o ciclo completo: `create` → `edit` → `replaceImage` → `setStatus` (arquivar/restaurar) →
  `grantBatch` (2 perfis) → `correctDate` → `revoke` → reconcessão → `forProfile` → `listManagement` → `remove` de outra definição.
  Conferir: nada lança; o único estado alterado é `backend.snapshot()`/`grantSnapshot()`; `backend.writes` igual ao nº de operações
  aplicadas. Substitui os `doesNotMatch` de "persistência usa banco…", "domínio especial não toca…" e "concessões preservam…".
- **P3 — `concessoes-conquistas-especiais.mjs`, confirmação obrigatória**. `prepareConcessaoConquistaEspecialBatch`,
  `prepareConcessaoConquistaEspecialDateCorrection`, `prepareConcessaoConquistaEspecialRevocation` sem `confirmed` (e com
  `confirmed:false`) → `reason:"confirmation-required"`; `repository.grantBatch/correctDate/revoke` sem `confirmed` com backend de
  memória que já tem 1 concessão → mesma razão e `backend.writes` inalterado. (Hoje nenhum teste executa esse caminho nas concessões.)
- **P4 — `persistencia-conquistas-reais.mjs` (`processRealConclusaoConquista`, `hydrateRealConquistaPersistence`) e
  `persistencia-conquistas-teste.mjs` (`processTestConclusaoConquista`)**. Storage espião semeado com `terra-historico-treinos`,
  `terra-alunos`, `terra-registro-frequencia`, `terra-planos-ciclo`, `terra-conquistas-notificacoes-v1` e o catálogo; `globalThis.fetch`
  armado. Conferir: conjunto de chaves gravadas = `{terra-conquistas-ativacoes-v1, terra-conquistas-inventario-v1}` (real) e
  `{TEST_ATIVACOES…, INVENTARIO…}` (teste); demais chaves byte a byte iguais; `fetch` nunca chamado; o inventário serializado não tem
  `kudos`/`ranking`. Casos: 1ª conclusão, conclusão repetida (zero gravações), hidratação depois de recarga (zero gravações).
- **P5 — `src/funcionalidades/treinos/operacoes-treino.mjs` › `createConclusaoTreino`, `expectedCompletedCount`**.
  Plano com 1 concluído: `expectedCompletedCount:0` e `2` → `applied:false`, `reason:"stale-workout"`, `workoutHistory`/`trainingLog`/
  `cyclePlans` devolvidos iguais aos de entrada; `expectedCompletedCount:1` → `applied:true`; `undefined` e `"1"` (não inteiro) → ignorado,
  `applied:true`.

#### 3. Mutações para prova

Cada mutação deve derrubar o teste indicado (para B, o teste já existente; para P/N, o teste novo). As de risco baixo mostram que
nada falha (risco aceito).

| # | cat | arquivo de `src/` | edição (antes → depois) | deve falhar |
|---|---|---|---|---|
| 1 | B | `app/hooks/use-app-controller.tsx` | `reconcileNotificacoesConquista({storage:appStorage,profile:perfilConquista,inventory:after.inventory,` → `…inventory:before.inventory,` (dentro de `completeTreino`) | celebration › "fluxo real: XP, celebração, Hall e notificações do perfil" (sub-teste "uma conquista": diálogo não aparece / `pending` 0) |
| 2 | B | `funcionalidades/treinos/operacoes-treino.mjs` | `if (existingEntries.some(entry => entry.id === id)) {` → `if (false) {` | repeated › "mesma sessão continua idempotente apesar do plano já avançado" |
| 3 | B | `funcionalidades/treinos/operacoes-treino.mjs` | `if (plan.completed.length >= plan.totalCycles * plan.workoutIds.length && allowCompletedCicloRepeat !== true) {` → `if (false) {` | repeated › "perfil real continua impedido de ultrapassar o total canônico do ciclo" |
| 4 | B | `funcionalidades/treinos/operacoes-treino.mjs` | mesma linha → `if (plan.completed.length >= plan.totalCycles * plan.workoutIds.length) {` (tira a exceção dos perfis de teste) | repeated › "Teste Inicial conclui duas sessões do mesmo treino no mesmo dia" (3º treino passa do ciclo de 2) |
| 5 | B | `funcionalidades/treinos/operacoes-treino.mjs` | `if (Array.isArray(completedBlocoIds) && conclusaoBloco.completedBlockIds.length === 0) {` → `if (false) {` | partial › "zero blocos não grava XP, frequência, ciclo, histórico, café ou chá" |
| 6 | B | `funcionalidades/gamificacao/persistencia-conquistas-teste.mjs` | 1ª linha do corpo de `processTestConclusaoConquista`: acrescentar `storage?.setItem?.("terra-conquistas-notificacoes-v1","{}");` | testpers › "catálogo, histórico, XP e ranking não são escritos pelo adaptador" |
| 7 | B | `app/controle-acesso.mjs` | `counselor: new Set(["trainer:open", "workouts:manage",` → `counselor: new Set(["trainer:open", "achievements:manage", "workouts:manage",` | master-lib › "somente a permissão real do Mestre expõe e administra a Biblioteca" |
| 8 | B | `funcionalidades/gamificacao/conquistas-especiais.mjs` | `&&access.authenticated===true&&access.panelAuthorized===true;` → `&&access.authenticated===true;` | special › "acesso exige simultaneamente papel, permissão, autenticação e painel autorizado" |
| 9 | B | `funcionalidades/gamificacao/conquistas-especiais.mjs` | na criação: `if(duplicateExists(registros,fields.value))return{applied:false,reason:"duplicate"};` → apagar | special › "duas criações simultâneas equivalentes geram no máximo um registro" |
| 10 | B | `funcionalidades/gamificacao/concessoes-conquistas-especiais.mjs` | `isEligiblePerfilConquista(profile)&&profile.active===true&&profile.quarantined!==true;` → `isEligiblePerfilConquista(profile)&&profile.active===true;` | real › "lote especial aceita reais e controlados, exclui quarentena e bloqueia duplicação" |
| 11 | P1 | `funcionalidades/gamificacao/conquistas-especiais.mjs` | `concessoes.createIndex("achievementPractitioner",["achievementId","practitionerId"],{unique:true});` → `…{unique:false});` | P1 caso (a) |
| 12 | P1 | `funcionalidades/gamificacao/conquistas-especiais.mjs` | em `openDatabase`: `if(!db.objectStoreNames.contains(CONQUISTA_ESPECIAL_STORE_NAME))db.createObjectStore(` → `db.createObjectStore(` (recria sempre) | P1 caso (b) |
| 13 | P2 | `funcionalidades/gamificacao/concessoes-conquistas-especiais.mjs` | no início de `concessaoBatch=async options=>{` acrescentar `globalThis.localStorage?.getItem("terra-alunos");` | P2 |
| 14 | P3 | `funcionalidades/gamificacao/concessoes-conquistas-especiais.mjs` | linha 56 (`prepareConcessaoConquistaEspecialBatch`): `if(!confirmed)return{applied:false,reason:"confirmation-required"};` → apagar; e em `concessaoBatch` `if(!options?.confirmed)return{applied:false,reason:"confirmation-required"};` → apagar | P3 |
| 15 | P4 | `funcionalidades/gamificacao/persistencia-conquistas-reais.mjs` | logo depois da linha `const {storage,profile,access,completionResult: conclusaoResult,…}=input;` em `processRealConclusaoConquista`: acrescentar `storage?.setItem?.("terra-alunos","[]");` | P4 |
| 16 | P5 | `funcionalidades/treinos/operacoes-treino.mjs` | `if (Number.isInteger(expectedCompletedCount) && expectedCompletedCount !== plan.completed.length) {` → `if (false) {` | P5 |
| 17 | N-alto | `app/hooks/use-app-controller.tsx` | `allowCompletedCycleRepeat:isAuthorizedTestPerfilConquista(perfilConquista),` → `allowCompletedCycleRepeat:true,` | Fluxo 1 › A1 |
| 18 | N-alto | `app/hooks/use-app-controller.tsx` | mesma linha → `allowCompletedCycleRepeat:false,` | Fluxo 1 › B1 |
| 19 | N-alto | `app/hooks/use-app-controller.tsx` | no ramo `processTestConclusaoConquista({`: `completionResult: result,` → `completionResult: null,` | Fluxo 1 › B1 |
| 20 | N-alto | `app/hooks/use-app-controller.tsx` | mover a linha `commitConclusaoTreino(appStorage, result, nextHistoricoCargas);` para depois do `} catch { /* conclusão principal já confirmada; … */ }` | Fluxo 1 › A2 (ativação/inventário gravados apesar da falha) |
| 21 | N-alto | `app/hooks/use-app-controller.tsx` | `expectedCompletedCount:cicloAluno.completed.length,` → apagar a linha | Fluxo 1 › A3 |
| 22 | N-alto | `app/hooks/use-app-controller.tsx` | `hydrateRealConquistaPersistence({` (no efeito de hidratação, ~linha 310) → `false && hydrateRealConquistaPersistence({` | Fluxo 1 › A4 |
| 23 | N-alto | `app/hooks/use-app-controller.tsx` | `const ownEligiblePerfil=currentRole==="practitioner"&&isAbaAluno&&` → `const ownEligiblePerfil=isAbaAluno&&` e `const ownPerfil=currentRole==="practitioner"&&isAbaAluno&&` → `const ownPerfil=isAbaAluno&&` | Fluxo 2 › C |
| 24 | N-alto | `funcionalidades/gamificacao/componentes/BibliotecaConquistasEspecial.tsx` | em `notificacaoAwareConcessao`: `reconcileNotificacoesConquista({storage:appStorage,profile,inventory:inventario.inventory,specialDefinitions:fresh.definitions,specialGrants:fresh.grants});` → apagar | Fluxo 2 › D (sem evento `pending` especial) |
| 25 | N-alto | mesmo arquivo | `const xpResult=reconcileXpRecompensasFromBaseline({` … → trocar `sources:{special:fresh.grants.filter(` por `sources:{special:concessoes.filter(` | Fluxo 2 › D (XP não sobe 3000) |
| 26 | baixo | `app/telas/TelaSelecaoPerfil.tsx` | `<span className="test-profile-badge">Perfil de teste</span>` → apagar | nenhum teste dedicado (só B1, de passagem) — aceito |
| 27 | baixo | `app/globals.css` | `.special-achievement-grid{display:grid;grid-template-columns:repeat(3` → `repeat(2` | nenhum — aceito |
| 28 | baixo | `funcionalidades/gamificacao/componentes/ConquistaEspecialBlobImage.tsx` | `useEffect(()=>()=>URL.revokeObjectURL(source),[source]);` → `useEffect(()=>()=>{},[source]);` | nenhum — aceito (vazamento de memória, sem dado) |

### Gamificação — telas de conquistas, emblemas e avatares (G4)

Arquivos: legacy-achievements-cleanup, legacy-achievements-visual-removal, master-achievement-library,
practitioner-achievement-gallery, practitioner-earned-emblems, avatar-catalog, team-avatars, avatar-floating-preview.
Total: 98 `test(...)` (nenhum gerado em laço).

| arquivo | teste | cat | ação | motivo | cobre (arquivo › teste) |
|---|---|---|---|---|---|
| legacy-achievements-cleanup | remove exatamente a chave legada sem ler, interpretar, escrever ou limpar tudo | E | manter | importa `removeLegacyConquistas` e usa storage que lança em getItem/setItem/clear | — |
| legacy-achievements-cleanup | ausência da chave e chamadas repetidas são seguras e idempotentes | E | manter | executa o módulo | — |
| legacy-achievements-cleanup | erro de acesso fica isolado e não escapa para interromper a inicialização | E | manter | executa o módulo | — |
| legacy-achievements-cleanup | limpeza não acessa sessionStorage nem IndexedDB e usa somente removeItem | B | apagar | regex no fonte do adaptador; qualquer getItem/setItem/clear/laço cai no teste 1 (o storage falso lança, o `catch` devolve `removed:false`, e o teste confere as chaves protegidas intactas) | legacy-achievements-cleanup › remove exatamente a chave legada sem ler, interpretar, escrever ou limpar tudo |
| legacy-achievements-cleanup | aplicação executa a limpeza no cliente sem criar interface ou marcador | N-alto | apagar e trocar por navegador (fluxo A) | o controlador chama `removeLegacyConquistas(appStorage)` na abertura; sem a chamada a chave antiga fica e o backup recusa com `forbidden-legacy` (ver backup-export › "chave futura e legado bloqueiam sem conteúdo"). Parte "sem `<button`/marker" é N-baixo | nenhum (hoje só texto) |
| legacy-achievements-cleanup | sistemas atuais e dados protegidos continuam disponíveis | N-baixo | apagar | só confere que 6 identificadores existem no texto concatenado; sumir com eles quebra o typecheck/import | sem cobertura, risco baixo, aceito |
| legacy-achievements-cleanup | nome da chave antiga fica limitado ao adaptador e a estes testes | C | manter (apagar só o `assert.match(adapter,…)`, redundante) | `LEGACY_CONQUISTAS_STORAGE_KEY === "rpg-terra-achievements"` é nome legado de chave (contrato); também em `CHAVES_ANTIGAS_PROIBIDAS` (mapa-legado) | — |
| legacy-achievements-visual-removal | Hall não renderiza emblemas nem feed antigo de conquistas | N-baixo | apagar | ausência/presença de textos e classes no TSX | sem cobertura, risco baixo, aceito |
| legacy-achievements-visual-removal | perfil não renderiza Salão, cartões, kudos ou feed antigo | N-baixo | apagar | idem (rótulos) | sem cobertura, risco baixo, aceito |
| legacy-achievements-visual-removal | painel do Mestre não oferece aba, concessão ou administração visual do legado | N-baixo | apagar | rótulos; a aba de conquistas atual é protegida por `allowedAbaTreinador` (executado em master-achievement-library) | sem cobertura, risco baixo, aceito |
| legacy-achievements-visual-removal | modal de praticante não apresenta contadores ou textos visuais do legado | N-baixo | apagar | textos | sem cobertura, risco baixo, aceito |
| legacy-achievements-visual-removal | feed de tarefas continua presente sem se apresentar como conquista | N-baixo | apagar | textos/classes | sem cobertura, risco baixo, aceito |
| legacy-achievements-visual-removal | estilos exclusivos do legado saíram e layout restante ocupa a largura | N-baixo | apagar | CSS | sem cobertura, risco baixo, aceito |
| legacy-achievements-visual-removal | dados, estado, migração e tipo exclusivos do legado foram removidos | N-baixo | apagar | ausência de funções mortas; a chave legada é removida (fluxo A) e bloqueada no backup (backup-export, C) | sem cobertura, risco baixo, aceito |
| legacy-achievements-visual-removal | novo sistema continua desativado, isolado e sem inventário visual | B | apagar | a parte que importa é `evaluatorActivationDate: null` no catálogo inicial; o resto (nomes de arquivo ausentes, `freezeFromDay`, `decemberMinimumCompletedWorkouts`, `evaluateContinuousConquistas` existirem) é executado nos testes dos avaliadores (consecutive-weeks-evaluator › "congelamento não avança nem quebra a sequência"; seasonal-achievement-evaluator › "regra especial de dezembro vem do catálogo fornecido") | practitioner-achievement-gallery › abertura ativa é somente leitura e não altera catálogo, histórico ou inventário (`assert.equal(INITIAL_CATALOGO_CONQUISTAS.evaluatorActivationDate,null)`); master-achievement-library › persistência escreve somente o catálogo em alteração válida e evita no-op |
| master-achievement-library | somente a permissão real do Mestre expõe e administra a Biblioteca | E | manter | executa biblioteca-conquistas e controle-acesso | — |
| master-achievement-library | resumo e cartões derivam integralmente o catálogo oficial | E | manter | executa | — |
| master-achievement-library | pesquisa encontra nome, descrição e família ignorando caixa e acentos | E | manter | executa | — |
| master-achievement-library | família, tipo, estado e unidade filtram isolados e em conjunto | E | manter | executa | — |
| master-achievement-library | detalhes mantêm ID, família, tipo e unidade técnicos protegidos | E | manter | executa | — |
| master-achievement-library | nome e descrição válidos preservam o ID; vazios e limites inválidos são rejeitados | E | manter | executa | — |
| master-achievement-library | ordem é numérica, determinística e conflitos são rejeitados | E | manter | executa | — |
| master-achievement-library | marcos exigem confirmação, valores positivos, únicos e crescentes | E | manter | executa | — |
| master-achievement-library | leitura da Biblioteca nunca escreve e preserva JSON inválido e versões futuras | E | manter | executa | — |
| master-achievement-library | persistência escreve somente o catálogo em alteração válida e evita no-op | E | manter | executa | — |
| master-achievement-library | arquivamento e restauração exigem confirmação, preservam ID e não duplicam | E | manter | executa | — |
| master-achievement-library | Café e Chá permanecem separados e aguardando fonte oficial | E | manter | executa | — |
| master-achievement-library | regras sazonais são legíveis e preservam meses, datas e IDs | E | manter | executa | — |
| master-achievement-library | integração exige autenticação do Mestre e não oferece acesso forjado | N-alto + P | apagar; trocar por fluxo B (navegador) + teste P | permissão: botão da aba (`allowedAbaTreinador(currentRole,"achievements")`), guarda do render e guarda do controlador (`currentRole!=="guild-master"`). A guarda de papel também mora em `prepareCatalogoConquistasChange` (reason `forbidden`), que hoje não é executada com papel errado → P. `ensureCatalogoConquistas(appStorage)` ausente na abertura → conferir no fluxo A. "componente sem localStorage" já é contrato C de cloud-sync | nenhum (hoje só texto) |
| master-achievement-library | UI protege campos estruturais, confirma ações sensíveis e não oferece exclusão | N-baixo | apagar | rótulos/avisos; a proteção real (protected-field, confirmation-required, sem exclusão) está executada nos testes E acima | sem cobertura de UI, risco baixo, aceito |
| master-achievement-library | cancelar e abrir são locais da interface; perfis, XP, ranking e Galeria ficam isolados | N-alto (duplicado) + N-baixo | apagar | `completedTreinoSessions.current.has(executionId)` e `isAuthorizedTestPerfilConquista(perfilConquista)` são trava de conclusão dupla (XP/histórico duplicados) — o mesmo trecho já é afirmado por repeated-test-workout-completion › "interface usa identidade de sessão e trava o callback antes de qualquer escrita" (também texto; área de treinos). Resto (Cancelar, sem setItem, botão da Galeria) é N-baixo | nenhum (repeated-… também só lê texto); fluxo D |
| practitioner-achievement-gallery | Galeria autoriza exclusivamente os dois IDs controlados quando isTestData é true | E | manter | executa galeria-conquistas | — |
| practitioner-achievement-gallery | perfil real, nome parecido e perfil genérico de teste não consultam nem expõem dados | E | manter | executa | — |
| practitioner-achievement-gallery | perfil controlado inativo vê mensagem simples sem relógio, histórico, catálogo ou inventário | E | manter | executa | — |
| practitioner-achievement-gallery | abertura ativa é somente leitura e não altera catálogo, histórico ou inventário | E | manter | executa | — |
| practitioner-achievement-gallery | inventário persistido é a autoridade para adquirido, data civil e primeiro marco | E | manter | executa | — |
| practitioner-achievement-gallery | candidatos apenas calculados não aparecem como conquistas adquiridas | E | manter | executa | — |
| practitioner-achievement-gallery | progresso contínuo reflete imediatamente o histórico recém-concluído sem duplicar escrita | E | manter | executa | — |
| practitioner-achievement-gallery | ordem, nomes, descrições, marcos e unidade visual vêm do catálogo vigente | E | manter | executa | — |
| practitioner-achievement-gallery | Café e Chá aparecem na Galeria como conquistas contínuas | E | manter | executa | — |
| practitioner-achievement-gallery | semana atual, melhor sequência, quebra e marcos permanentes ficam distintos | E | manter | executa | — |
| practitioner-achievement-gallery | edições sazonais exibidas são as derivadas pelo motor, com meses e período corretos | E | manter | executa | — |
| practitioner-achievement-gallery | Quatro Estações mantém edição anual separada e não mistura anos | E | manter | executa | — |
| practitioner-achievement-gallery | perfil avançado usa somente seu próprio histórico e inventário | E | manter | executa | — |
| practitioner-achievement-gallery | integração da aba é restrita por modelo técnico e continua disponível ao treinador que abre o perfil controlado | N-baixo | apagar | o controlador faz `galeriaConquistasVisible = galeriaConquistasModel.visible`; o que protege dado é o modelo (perfil real não consulta storage nem expõe nada), já executado. Botão aparecer à toa só mostraria a aba vazia | dados: practitioner-achievement-gallery › perfil real, nome parecido e perfil genérico de teste não consultam nem expõem dados; botão: sem cobertura, risco baixo, aceito |
| practitioner-achievement-gallery | UI usa emblemas oficiais de forma responsiva e continua sem ações de escrita | N-baixo (+B na parte do adaptador) | apagar | CSS/tokens; "adaptador não escreve" é B: o storage falso registra writes e não tem removeItem | practitioner-achievement-gallery › abertura ativa é somente leitura e não altera catálogo, histórico ou inventário |
| practitioner-achievement-gallery | microetapa não cria Biblioteca Mestra, notificação, ativação real ou concessão visual | N-baixo | apagar | ausência de palavras no fonte; data de ativação nula já é executada | practitioner-achievement-gallery › abertura ativa é somente leitura… (parte da ativação) |
| practitioner-achievement-gallery | formatador civil apresenta os doze meses em português sem alterar códigos internos | E | manter | executa | — |
| practitioner-achievement-gallery | datas e intervalos civis usam dd/mm/aaaa sem conversão de fuso | E | manter | executa | — |
| practitioner-achievement-gallery | cartões preservam datas e IDs técnicos internamente, mas não os deixam visíveis | E | manter | executa o modelo | — |
| practitioner-achievement-gallery | descrições e marcos futuros recebem regras maiores e continuam responsivos | N-baixo | apagar | CSS | sem cobertura, risco baixo, aceito |
| practitioner-achievement-gallery | formatador canônico preserva valores internos e cobre unidades, conversões e plurais | E | manter | executa | — |
| practitioner-achievement-gallery | resumo conta famílias iniciadas sem duplicar edições e objetivos disponíveis | E | manter | executa | — |
| practitioner-achievement-gallery | Primavera 2026 ativada em 02/09 fica em andamento com 3 de 4 e falta um treino | E | manter | executa | — |
| practitioner-achievement-gallery | estados sazonais e dependências de Quatro Estações usam texto específico | E | manter | executa | — |
| practitioner-achievement-gallery | interface fornece busca sem acentos, filtros inclusivos, cartões e detalhe acessíveis sem escrita | N-baixo | apagar | busca/filtro/aria/Escape no TSX; só leitura, não grava | sem cobertura, risco baixo, aceito |
| practitioner-achievement-gallery | layout móvel mantém tipografia legível, reflow e rolagem normal da página | N-baixo | apagar | CSS | sem cobertura, risco baixo, aceito |
| practitioner-achievement-gallery | auditoria catálogo versus Galeria preserva todos os marcos das famílias aplicáveis | E | manter | executa | — |
| practitioner-achievement-gallery | progresso calculado mantém todos os objetivos não concedidos e destaca o próximo sem duplicá-lo | E | manter | executa | — |
| practitioner-achievement-gallery | um, vários e todos os marcos concedidos particionam o catálogo sem perda ou duplicação | E | manter | executa | — |
| practitioner-achievement-gallery | Café, Chá, tonelagem, repetições, distância e sequência exibem nomes e unidades completos | E | manter | executa | — |
| practitioner-achievement-gallery | Estações, Quatro Estações e especiais preservam suas estruturas legítimas sem falsos marcos | E | manter | executa | — |
| practitioner-achievement-gallery | cartão aberto renderiza listas verticais completas e não limita coleções | N-baixo | apagar | TSX/CSS (o modelo com todas as listas já é E: "auditoria catálogo versus Galeria…") | sem cobertura de UI, risco baixo, aceito |
| practitioner-achievement-gallery | todos os cartões nascem recolhidos e busca ou filtros não abrem o primeiro resultado | N-baixo | apagar | estado visual `useState(false)` | sem cobertura, risco baixo, aceito |
| practitioner-achievement-gallery | minicartão conquistado mostra somente imagem e data, mantendo nome acessível e diálogo completo | N-baixo | apagar | TSX/CSS | sem cobertura, risco baixo, aceito |
| practitioner-earned-emblems | projeção reserva especiais antes de progressivas e sazonais sem criar item oficial | E | manter | executa vitrine-conquistas | — |
| practitioner-earned-emblems | progressiva mostra somente o maior marco adquirido sem alterar níveis anteriores | E | manter | executa | — |
| practitioner-earned-emblems | novo marco superior substitui somente a projeção resumida | E | manter | executa | — |
| practitioner-earned-emblems | Estações e Quatro Estações acumulam todas as edições conquistadas | E | manter | executa | — |
| practitioner-earned-emblems | ordenação usa data decrescente e desempate técnico estável | E | manter | executa | — |
| practitioner-earned-emblems | painel progressivo recebe data civil, progresso, próximo nível e estado máximo | E | manter | executa | — |
| practitioner-earned-emblems | itens não conquistados nunca entram na projeção nem fornecem caminho de imagem | E | manter | executa | — |
| practitioner-earned-emblems | modelo oculto de perfil real não consulta storage e não exibe seção | E | manter | executa | — |
| practitioner-earned-emblems | os dois perfis controlados com isTestData recebem a seção e recarga preserva o inventário como autoridade | E | manter | executa | — |
| practitioner-earned-emblems | componente é somente leitura, acessível e fecha por X, fora e Escape | N-baixo | apagar | aria/teclado no TSX; `window.localStorage` fora do appStorage já é barrado pelo contrato C de cloud-sync | sem cobertura, risco baixo, aceito |
| practitioner-earned-emblems | seção fica abaixo do contador, preserva duas colunas e painel móvel seguro | N-baixo | apagar | ordem de elementos + CSS | sem cobertura, risco baixo, aceito |
| practitioner-earned-emblems | estado vazio é discreto e Café ou Chá não são materializados pelo componente | N-baixo | apagar | texto do estado vazio; "não materializa" já é E ("itens não conquistados nunca entram na projeção…") | sem cobertura, risco baixo, aceito |
| avatar-catalog | catálogo central possui temporada, 14 IDs únicos, nomes e 135 assets | E | manter | executa catalogo-avatares (IDs = contrato) | — |
| avatar-catalog | aliases legados resolvem IDs técnicos sem depender de acentos | E | manter | executa | — |
| avatar-catalog | as 14 identidades cromáticas preservam textos e valores técnicos centrais | E | manter | executa | — |
| avatar-catalog | Cunhã é exclusivamente feminina e nenhum caminho inválido é inventado | E | manter | executa | — |
| avatar-catalog | cinco estágios geram caminhos oficiais seguros e saturam acima de 35 | E | manter | executa | — |
| avatar-catalog | cadastro e edição preservam dados e impedem Cunhã masculina | E | manter | executa cadastro-aluno | — |
| avatar-catalog | interface usa catálogo, filtros, ampliação e proteção administrativa | N-alto (+N-baixo) | apagar; trocar por fluxo B | permissão: `<AvatarBiblioteca>` só para Mestre autenticado (botão da aba via `allowedAbaTreinador(currentRole,"avatars")`). Rótulos de filtro e "Avatar indisponível" são N-baixo. A abertura como Mestre já é executada por avatar-floating-preview | Mestre vê: avatar-floating-preview › zoom de Mestre, Conselheiro e Praticante flutua na viewport e preserva interação; Conselheiro não vê: nenhum → fluxo B |
| avatar-catalog | Hall, perfil e Galeria recebem variantes cromáticas sem afetar administrativos ou indisponíveis | N-baixo | apagar | aparência (props, CSS, tamanhos); as variáveis cromáticas já são E | sem cobertura, risco baixo, aceito |
| team-avatars | catálogos da equipe são separados da Temporada 1 e filtrados por papel | E | manter | executa | — |
| team-avatars | Mestre inicia no avatar transparente padrão; escolha cria documento estável e recarga o mantém | E | manter | executa | — |
| team-avatars | genéricos antigos não são selecionáveis e são exibidos com o padrão transparente; desconhecido tem fallback | E | manter | executa | — |
| team-avatars | cadastro e troca de Conselheiro não mudam vínculos, PIN nem permitem exclusividade ou papel errado | E | manter | executa perfis-treinador | — |
| team-avatars | biblioteca e seletores confirmam escolha sem tocar dados antes de confirmar | O + N-alto + N-baixo (+E) | apagar só as asserções de texto; manter as 2 linhas `can(...)`/`allowedAbaTreinador(...)` (E) | O: `indexOf` da ordem das seções (aparência). N-alto: seletor só grava depois de "Confirmar" (gravação), `currentRole!=="counselor"&&<HistoricoCargas` (o que o Conselheiro vê), evento `storage` das chaves do Mestre/treinadores (outra aba não sobrescreve com estado velho). N-baixo: títulos, aria-pressed, Tab/Escape | nenhum → fluxos B e C |
| team-avatars | assets da equipe têm PNG RGBA íntegro, 1024 px e hashes distintos | C | manter | arquivos de `public/` exigidos pelo catálogo; lê bytes reais | — |
| team-avatars | backup novo inclui chave opcional e antigo sem chave continua verificável | E | manter | executa backup (contrato de backup) | — |
| team-avatars | restauração antiga remove preferência; nova a recupera; rollback recupera estado anterior | E | manter | executa | — |
| team-avatars | restauração completa de backup antigo usa fallback e backup prévio guarda escolha | E | manter | executa | — |
| team-avatars | rollback real de backup antigo restaura a chave exclusiva do Mestre | E | manter | executa | — |
| team-avatars | restauração completa de backup novo recupera RR sem alterar Conselheiros | E | manter | executa | — |
| avatar-floating-preview | zoom de Mestre, Conselheiro e Praticante flutua na viewport e preserva interação | E | manter | navegador real | — |

#### 1. N-alto — cenários de navegador propostos

Três `test()` novos (A, B, C) num arquivo só (ex.: `tests/gamificacao-navegador.test.mjs`), **um único `startViteApp()`**
para os três (abrir em `before`, fechar em `after`); cada fluxo usa um `connectBrowser()` próprio (perfil limpo).
Sessão semeada como em avatar-floating-preview (`Page.addScriptToEvaluateOnNewDocument` + `removeScriptToEvaluateOnNewDocument`
depois da primeira navegação, para não repetir a semente).

- **Fluxo A — abertura limpa a chave legada e não semeia o catálogo** (cobre legacy-cleanup "aplicação executa a limpeza…" e a parte `ensureCatalogoConquistas` de master-library "integração exige…").
  1. Semear antes da 1ª navegação: `localStorage.setItem('rpg-terra-achievements','{x')` e `localStorage.setItem('terra-alunos', <valor qualquer válido>)` (ou só a chave legada, se semear alunos atrapalhar a migração).
  2. Abrir `/` e esperar a tela de seleção de perfil.
  3. Conferir: `localStorage.getItem('rpg-terra-achievements')===null`; `terra-alunos` igual ao semeado (ou ao que a migração produz); `localStorage.getItem('terra-conquistas-catalogo-v1')===null`.
  (Fase 2: confirmar que nada mais na abertura grava o catálogo; se gravar por motivo legítimo, tirar só essa conferência.)
- **Fluxo B — Conselheiro não vê o que é do Mestre** (master-library "integração exige…", avatar-catalog "interface usa catálogo…", parte `HistoricoCargas` de team-avatars).
  1. Sessão `{role:'counselor',profileId:'counselor-initial'}` em `terra-sessao-acesso-v1`; abrir `?area=treinador&aba=conquistas&papel=counselor`.
  2. Esperar `.admin-tabs`. Conferir: nenhum botão de `.admin-tabs` com texto "Conquistas" nem "Avatares"; nenhum `.achievement-library-grid` nem `.avatar-admin-gallery` no DOM; a aba ativa caiu em Treinos.
  3. Navegar para `?area=treinador&aba=avatares&papel=counselor`: mesma conferência.
  4. Abrir um praticante vinculado à Conselheira (se não houver nos dados iniciais, semear `terra-alunos`/`terra-treinadores-v1` antes da 1ª navegação) na aba de perfil com detalhes de carga: conferir que o componente de histórico de cargas não aparece (seletor da `HistoricoCargas`; mesmo trecho aberto como Mestre deve aparecer — controle positivo).
- **Fluxo C — avatar do Mestre só grava depois de confirmar; outra aba atualiza** (team-avatars "biblioteca e seletores…").
  1. Sessão Mestre (como avatar-floating-preview), abrir `?area=treinador&papel=guild-master`.
  2. Abrir o seletor "Avatar do Mestre"; clicar na opção "Escolher avatar RR". Conferir: aparece `.team-avatar-confirm-backdrop` e `localStorage.getItem('terra-perfil-administrador-v1')===null`.
  3. Clicar "Cancelar": confirmação some, chave continua `null`.
  4. Repetir e clicar "Confirmar": chave vira `{"version":1,"avatarId":"master-rr"}`.
  5. Simular outra aba: `localStorage.setItem('terra-treinadores-v1', <lista com Conselheira de nome trocado>)` e `dispatchEvent(new StorageEvent('storage',{key:'terra-treinadores-v1'}))`; abrir a aba Professores e conferir o nome novo na tela (prova que o estado foi relido e não será sobrescrito com o velho).
- **Fluxo D — conclusão dupla não duplica XP/histórico** (parte `completedTreinoSessions` / `isAuthorizedTestPerfilConquista` de master-library "cancelar e abrir…"). **Mesmo trecho da área de treinos** (repeated-test-workout-completion › "interface usa identidade de sessão…"): propor ao coordenador que vire UM passo extra no `workout-celebration-flow` (já abre o app e conclui um treino real): disparar o "Confirmar" da conclusão duas vezes seguidas (dois `click()` no mesmo tick) e conferir 1 entrada nova em `terra-historico-treinos` e XP somado uma vez. Não criar fluxo próprio aqui.

#### 2. P — testes de módulo

- `src/funcionalidades/gamificacao/biblioteca-conquistas.mjs` › `prepareCatalogoConquistasChange` e `persistCatalogoConquistasChange` (novo `test` em master-achievement-library):
  - `role:"counselor"`, `"practitioner"`, `"Mestre"`, `undefined` com mudança válida (`{name:"X"}`) → `applied:false`, `reason:"forbidden"`, catálogo devolvido igual ao de entrada (`deepEqual` com o clone).
  - Idem com `action:"archive",confirmed:true` e `action:"milestones",confirmed:true` → `forbidden`.
  - `persistCatalogoConquistasChange(store, read, resultadoForbidden)` → `written:false` e `store.writes` vazio.

#### 3. Mutações para prova

Risco alto (todas devem fazer algum teste falhar):

| # | arquivo de `src/` | edição (antes → depois) | deve falhar |
|---|---|---|---|
| 1 (B) | `funcionalidades/gamificacao/limpeza-conquistas-legadas.mjs` | `    storage.removeItem(LEGACY_CONQUISTAS_STORAGE_KEY);` → `    storage.getItem(LEGACY_CONQUISTAS_STORAGE_KEY); storage.removeItem(LEGACY_CONQUISTAS_STORAGE_KEY);` | legacy-achievements-cleanup › remove exatamente a chave legada sem ler, interpretar, escrever ou limpar tudo |
| 2 (B) | `funcionalidades/gamificacao/catalogo-conquistas.mjs` (linha ~97) | `  evaluatorActivationDate: null,` → `  evaluatorActivationDate: "2026-01-01",` | practitioner-achievement-gallery › abertura ativa é somente leitura e não altera catálogo, histórico ou inventário; master-achievement-library › persistência escreve somente o catálogo em alteração válida e evita no-op |
| 3 (B) | `funcionalidades/gamificacao/galeria-conquistas.mjs` | dentro de `buildGaleriaConquistasAlunos`, antes do `return` do caso ativo, inserir `storage.setItem?.("x","y");` | practitioner-achievement-gallery › abertura ativa é somente leitura e não altera catálogo, histórico ou inventário |
| 4 (N-alto) | `app/hooks/use-app-controller.tsx` (linha ~974) | `    removeLegacyConquistas(appStorage);` → `    // removeLegacyConquistas(appStorage);` | fluxo A |
| 5 (N-alto) | `app/hooks/use-app-controller.tsx` (mesmo `useEffect`) | inserir `ensureCatalogoConquistas(appStorage);` (com o import de `catalogo-conquistas.mjs`) | fluxo A (conferência do catálogo) |
| 6 (N-alto) | `funcionalidades/treinadores/componentes/PainelTreinador.tsx` (linha ~78) | `{allowedAbaTreinador(currentRole,"achievements") && <button` → `{true && <button` | fluxo B (passo 2) |
| 7 (N-alto) | `funcionalidades/treinadores/componentes/PainelTreinador.tsx` (linha ~79) | `{allowedAbaTreinador(currentRole,"avatars") && <button` → `{true && <button` | fluxo B (passos 2–3) |
| 8 (N-alto) | `funcionalidades/alunos/componentes/AbaPerfilAluno.tsx` (linha ~125) | `(currentRole!=="counselor"&&<HistoricoCargas` → `(<HistoricoCargas` | fluxo B (passo 4) |
| 9 (P) | `funcionalidades/gamificacao/biblioteca-conquistas.mjs` (linha ~135) | apagar `  if (!canManageBibliotecaConquistas(role)) return {applied:false,reason:"forbidden",catalog: catalogo};` | novo teste P (master-achievement-library) |
| 10 (N-alto) | `funcionalidades/gamificacao/componentes/EquipeAvatarSelector.tsx` (linha ~31) | no `onClick` da opção, `setPendingId(item.id)` → `onConfirm(item.path,item.id)` | fluxo C (passo 2: chave deixa de ser `null` antes de confirmar) |
| 11 (N-alto) | `app/hooks/use-app-controller.tsx` (linha ~135) | `if(event.key===PERFIL_ADMINISTRADOR_STORAGE_KEY\|\|event.key===TREINADORES_STORAGE_KEY)emitStoredState(event.key);` → `if(false)emitStoredState(event.key);` | fluxo C (passo 5) |
| 12 (N-alto, dup.) | `app/hooks/use-app-controller.tsx` (linha ~1396) | apagar `    if (completedTreinoSessions.current.has(executionId)) return;` | fluxo D (passo no workout-celebration-flow, área de treinos) |

Risco baixo (nenhum teste deve falhar — prova de que a perda foi aceita):

| # | arquivo | edição | esperado |
|---|---|---|---|
| 13 | `funcionalidades/gamificacao/componentes/GaleriaConquistasAlunos.tsx` | em `GaleriaCardView`, `useState(false)` → `useState(true)` | nada falha (aceito) |
| 14 | `funcionalidades/gamificacao/componentes/AlunoEarnedEmblemas.tsx` | `Nenhum emblema conquistado ainda.` → `Sem emblemas.` | nada falha (aceito) |
| 15 | `funcionalidades/gamificacao/componentes/AvatarBiblioteca.tsx` | trocar de lugar os blocos "Avatares do Mestre" e "Avatares dos Conselheiros" | nada falha (avatar-floating-preview procura por `aria-label`, não por ordem) |

### Observações

- Fluxo B passo 4 depende de haver praticante vinculado à `counselor-initial` nos dados iniciais do modo local; se não houver, semear em `localStorage` dentro do teste (é teste, não `src/`).
- A guarda interna do render (`adminAba === "achievements" && currentRole === "guild-master" && treinadorAuthorized && …`, PainelTreinador ~98/~109) é redundante com `safeAbaTreinador` (executado); uma mutação só nela provavelmente não é vista pelo fluxo B, porque a aba cai em Treinos antes. Aceito como defesa em profundidade.
- `allowCompletedCycleRepeat:isAuthorizedTestPerfilConquista(perfilConquista)` (controlador ~1434): trocar por `true` deixaria perfil real passar do total do ciclo; o módulo é E (repeated-test-workout-completion › "perfil real continua impedido de ultrapassar o total canônico do ciclo"), mas a fiação no controlador só é afirmada por texto. Fica para a área de treinos decidir junto com o fluxo D.

### Alunos, treinadores, acesso/PIN/permissões e acompanhamento (G5)

Arquivos: assisted-practitioner-access, demo-practitioner, practitioner-dashboard, practitioner-experience-clarity, practitioner-management-clarity, practitioner-registration, practitioner-stage-1-2, profile-pin, counselor-responsibility, hall-stage-1-2, hall-ranking-source, master-calendar-consultation, master-panel-visual, annual-frequency, tracking-alerts. Nomes copiados da saída TAP de `node --test` (247 pass, 0 fail). "F1…F5" = fluxos de navegador NOVOS propostos na lista 1.

| arquivo | teste | cat | ação | motivo | cobre (arquivo › teste) |
|---|---|---|---|---|---|
| assisted-practitioner-access | reutiliza o único PIN oficial e o validador canônico | E | fica | importa e executa o módulo; não lê texto do código | — |
| assisted-practitioner-access | normaliza exatamente quatro números | E | fica | importa e executa o módulo; não lê texto do código | — |
| assisted-practitioner-access | contexto exige Mestre oficial validado e alvo autorizado ativo | E | fica | importa e executa o módulo; não lê texto do código | — |
| assisted-practitioner-access | perfil inexistente, inativo, em quarentena, Mestre ou papel desconhecido não pode ser alvo | E | fica | importa e executa o módulo; não lê texto do código | — |
| assisted-practitioner-access | Conselheiro ativo é alvo válido e o contexto fica preso ao papel e identificador | E | fica | importa e executa o módulo; não lê texto do código | — |
| assisted-practitioner-access | contexto fica vinculado ao praticante correto | E | fica | importa e executa o módulo; não lê texto do código | — |
| assisted-practitioner-access | troca ou perda do Mestre invalida o contexto | E | fica | importa e executa o módulo; não lê texto do código | — |
| assisted-practitioner-access | falhas são limitadas temporariamente e sobrevivem à remontagem | E | fica | importa e executa o módulo; não lê texto do código | — |
| assisted-practitioner-access | bloqueio expira e sucesso limpa somente o contador assistido | E | fica | importa e executa o módulo; não lê texto do código | — |
| assisted-practitioner-access | estado inválido falha fechado sem expor credencial | E | fica | importa e executa o módulo; não lê texto do código | — |
| assisted-practitioner-access | interface preserva acesso individual e cria entrada compacta separada | N-alto | apagar → F2 (parte do teclado: B) | entrada "Acesso do Mestre" só existe na tela; o teclado/"Digite seu PIN" do praticante já é usado pelo fluxo de celebração | teclado: workout-celebration-flow › fluxo real: XP, celebração, Hall e notificações do perfil; entrada do Mestre: F2 (novo) |
| assisted-practitioner-access | quatro campos reutilizáveis atendem Mestre, Conselheiro e Praticante | N-alto | apagar → F1/F2 | PIN mascarado (type=password, 4 campos) para perfil e Mestre; só na tela | F1, F2 (novos) |
| assisted-practitioner-access | digitação avança pelo estado canônico e aceita sobrescrita direta | E | fica | importa e executa o módulo; não lê texto do código | — |
| assisted-practitioner-access | Backspace apaga atual ou retorna ao anterior | E | fica | importa e executa o módulo; não lê texto do código | — |
| assisted-practitioner-access | colagem aceita exatamente quatro números e rejeita conteúdo inválido | E | fica | importa e executa o módulo; não lê texto do código | — |
| assisted-practitioner-access | componente implementa setas, Enter completo, foco automático e clique | N-alto | apagar → F2 (setas/foco: N-baixo aceito) | 4º dígito digitado envia o PIN: a entrada do Mestre não tem teclado, então F2 digita nos campos e prova o envio; setas/foco ficam sem cobertura | F2 (novo) |
| assisted-practitioner-access | campos e botões compartilham o mesmo estado e um único guard de envio | N-baixo | apagar | guarda contra envio duplo e estado compartilhado teclado/campos; efeito no máximo navegação dupla | sem cobertura, risco baixo, aceito |
| assisted-practitioner-access | foco começa no PIN principal, respeita o clique e volta ao campo correto após erro | N-baixo | apagar | ordem de foco (acessibilidade) | sem cobertura, risco baixo, aceito |
| assisted-practitioner-access | campo mascara e anuncia erros genéricos | N-alto | apagar → F2 | mensagem genérica sem revelar parte do PIN + campo mascarado | F2 (novo) |
| assisted-practitioner-access | autorização é somente estado efêmero e URL copiada volta ao PIN | N-alto | apagar → F2 | autorização assistida só em memória: recarregar volta ao PIN; nada gravado em storage | F2 (novo) |
| assisted-practitioner-access | saída limpa o modo e exige nova validação | N-alto | apagar → F2 | "Sair do modo Mestre" limpa o modo | F2 (novo) |
| assisted-practitioner-access | troca manual de perfil bloqueia telas e mutações até novo PIN | N-alto | apagar → F2 | troca de perfil (popstate) com modo ativo bloqueia telas até novo PIN | F2 (novo) |
| assisted-practitioner-access | modo completo reutiliza perfil e operações normais sem permissão administrativa | N-alto | apagar → F2 + P | praticante assistido não ganha painel administrativo; a matriz de permissões (controle-acesso.mjs) vira teste de módulo | F2 (novo); P: ROLE_PERMISSIONS exata |
| assisted-practitioner-access | treino, carga, bloco e conclusão continuam no fluxo canônico | B | apagar (parte carga → F1) | só confere nomes de funções; a conclusão do treino é executada de verdade no fluxo de celebração. Carga não estava coberta: vai para F1 | workout-celebration-flow › fluxo real: XP, celebração, Hall e notificações do perfil |
| assisted-practitioner-access | frequência, XP, ABC, conquistas, ranking e congelamento continuam canônicos | B | apagar | só confere nomes; XP, conquistas e histórico são conferidos no navegador | workout-celebration-flow › fluxo real: XP, celebração, Hall e notificações do perfil |
| assisted-practitioner-access | não cria autoria persistida nem altera contratos de backup | N-alto | apagar → F2 + P | registro salvo em modo assistido não ganha autoria (performedBy/completedBy); o módulo assistido só grava a própria chave de tentativas | F2 (novo); P: acesso-assistido-perfil.mjs |
| assisted-practitioner-access | Conselheiro recebe a chave sem sessão persistida e mantém apenas suas permissões | N-alto | apagar → F3 + P | Mestre no PIN do Conselheiro abre o painel como Conselheiro, sem gravar sessão; matriz do counselor vira P | F3 (novo); P: ROLE_PERMISSIONS exata |
| assisted-practitioner-access | Calendário permanece autorização distinta e somente leitura | N-alto | apagar → F5 | consulta do calendário não é liberada por modo assistido nem por URL; módulo já testado em master-calendar-consultation | F5 (novo) |
| assisted-practitioner-access | layout tem foco, desktop e celular | N-baixo | apagar | CSS de foco e celular | sem cobertura, risco baixo, aceito |
| assisted-practitioner-access | domínio é determinístico e não muta perfis antigos | E | fica | importa e executa o módulo; não lê texto do código | — |
| demo-practitioner | datas são determinísticas, civis, sem futuro e alternam duas e três sessões com pausas | E | fica | importa e executa o módulo; não lê texto do código | — |
| demo-practitioner | constrói identidade reservada ativa sem inventar nível nem excluir do ranking | E | fica | importa e executa o módulo; não lê texto do código | — |
| demo-practitioner | recusa colisão por ID ou nome | E | fica | importa e executa o módulo; não lê texto do código | — |
| demo-practitioner | histórico usa ABC, snapshots congelados e cinco ciclos por prescrição completa | E | fica | importa e executa o módulo; não lê texto do código | — |
| demo-practitioner | cargas são plausíveis, determinísticas e não perfeitamente lineares | E | fica | importa e executa o módulo; não lê texto do código | — |
| demo-practitioner | XP soma somente treinos e conquistas automáticas oficiais | E | fica | importa e executa o módulo; não lê texto do código | — |
| demo-practitioner | instala em estado vazio e segunda instalação não duplica | E | fica | importa e executa o módulo; não lê texto do código | — |
| demo-practitioner | instalação preserva praticante real e documentos alheios | E | fica | importa e executa o módulo; não lê texto do código | — |
| demo-practitioner | falha parcial restaura integralmente o estado anterior | E | fica | importa e executa o módulo; não lê texto do código | — |
| demo-practitioner | remoção exige confirmação, elimina somente o demo e preserva dados reais | E | fica | importa e executa o módulo; não lê texto do código | — |
| demo-practitioner | controle é exclusivo do Mestre local, cria backup antes de instalar e não integra produção | N-alto | apagar → F4 (+ dúvida produção) | controle do demo só para Mestre em dev e backup ANTES de instalar (ordem é o contrato: dado); a exclusão em produção só se prova contra o build (TERRA_E2E_URL) | F4 (novo) |
| practitioner-dashboard | Acompanhamento é exclusivo do Mestre | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | seleciona somente treinos efetivamente concluídos | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | frequência compara mês atual, anterior e diferenças | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | frequência trata virada de ano, bissexto e fronteiras | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | frequência vazia não é erro e data inválida é explícita | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | prescrição ativa centraliza total, concluídos, restantes e percentual | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | prescrição encerrada preserva excedente e nunca fica negativa | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | prescrição ausente, vazia ou inválida é diferenciada | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | próximo treino usa sequência canônica no início e no meio | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | próximo treino trata encerramento, ausência e referência removida | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | último treino usa conclusão real, instante e desempate estável | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | registro congelado mantém identidade rastreável | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | semanas consecutivas reutilizam avaliador oficial e detectam quebra | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | semanas respeitam segunda-domingo, dezembro e ausência de ativação | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | XP cobre nível inicial, intermediário, máximo e excedente sem mutação | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | conquistas automáticas mantêm concessões reais para consolidação posterior | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | consolida automáticas e especiais e decide a primeira pela data civil | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | limite de três é aplicado somente depois da consolidação | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | grantedCivilDate alimenta a data e a chave qualificada evita colisão | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | empate usa origem e chave como desempate determinístico documentado | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | praticante sem especiais e praticante somente com especiais são preservados | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | revogada, inválida, sem definição ou com definição arquivada não entra | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | reconcessão segue contrato oficial, atualiza data e preserva everGranted | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | coordenador publica loading e erro explícito sem converter falha em sucesso vazio | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | resultado incompatível do repositório também permanece erro explícito | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | coordenador preserva automáticas durante loading e falha | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | troca rápida descarta resposta atrasada do praticante anterior | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | consulta oficial é somente leitura e não toca XP, ranking ou frequência | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | busca ignora acentos e ordena sem alterar entrada | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | modelo agrega professor responsável e estados vazios | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | construção é determinística e não altera frequência, XP, conquistas ou snapshots | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-dashboard | integração é somente leitura, responsiva e reage ao evento oficial | N-alto | apagar → F3/F4 (parte domínio: B) | Acompanhamento só do Mestre e sem gravar nada; listener de evento e CSS = baixo. Domínio sem storage: coberto por execução | F3, F4 (novos); domínio: practitioner-dashboard › construção é determinística e não altera frequência, XP, conquistas ou snapshots |
| practitioner-experience-clarity | progresso da prescrição descreve zero, parcial, completo e singular | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-experience-clarity | densidade semanal é determinística para zero, poucos e muitos treinos | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-experience-clarity | últimos treinos distinguem parcial sem poluir o completo | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-experience-clarity | execução mantém progresso acessível, ação fixa e estados da 1.8.2B | N-baixo | apagar | marcadores de barra de progresso, aria e CSS da execução; bloco/finalizar já são clicados no fluxo de celebração | sem cobertura, risco baixo, aceito |
| practitioner-experience-clarity | perfil oferece próximo treino canônico, matriz, registros e Galeria | N-baixo | apagar | textos do perfil (próximo treino, galeria) | sem cobertura, risco baixo, aceito |
| practitioner-experience-clarity | Editar exercício continua sendo substituição protegida da prescrição atual | N-alto | apagar → F2 | "Editar exercício" pede PIN do Mestre e não altera registros | F2 (novo) |
| practitioner-experience-clarity | praticante sozinho não vê 'Editar exercício'; só o Mestre no acesso assistido | N-alto | apagar → F1/F2 | praticante sozinho não vê "Editar exercício"; Mestre assistido vê (quem vê o quê) | F1, F2 (novos) |
| practitioner-experience-clarity | cargas, observações e gráfico preservam confirmação e estados vazios | N-alto | apagar → F1 (resto N-baixo) | "Registrar carga" grava carga (dado); textos de gráfico/estado vazio são baixo | F1 (novo) |
| practitioner-experience-clarity | perfil não renderiza resíduo literal entre próximo treino e ciclo | N-baixo | apagar | resíduo literal "`n" na tela (aparência); F1 pode conferir de graça | sem cobertura, risco baixo, aceito |
| practitioner-experience-clarity | emblemas recentes limitam três sem alterar interação | N-baixo | apagar | emblemas recentes: limite 3, Escape, CSS | sem cobertura, risco baixo, aceito |
| practitioner-experience-clarity | submissão de carga aceita válida e decimal, rejeita inválida e bloqueia repetição | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-experience-clarity | editor de carga usa formulário semântico, botão compartilhado e cancelamento isolado | N-alto | apagar → F1 | formulário de carga: inválida não envia, envio duplo não duplica (dado gravado) | F1 (novo) |
| practitioner-management-clarity | PIN accepts four digits and leading zeros while changing only the selected field | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-management-clarity | PIN rejects letters, short and long input, and mismatched confirmation | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-management-clarity | PIN editing requires master authorization and an active practitioner | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-management-clarity | search preserves order, ignores case and accents, and excludes quarantine via current list | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-management-clarity | card contains every action and no nested interactive button | N-baixo | apagar | estrutura do cartão (AST) e botões não aninhados; o handler já recusa PIN de inativo | sem cobertura, risco baixo, aceito (regra: practitioner-management-clarity › PIN editing requires master authorization and an active practitioner) |
| practitioner-management-clarity | PIN dialog has isolated fields, confirmation, cancel, keyboard control and focus return | N-alto | apagar → F4 | troca de PIN pelo Mestre: confirmação divergente/cancelar não gravam; só o perfil escolhido muda | F4 (novo) |
| practitioner-management-clarity | shared registration modal retains fields in balanced desktop columns and mobile stack | N-baixo | apagar | rótulos e CSS do formulário de cadastro | sem cobertura, risco baixo, aceito |
| practitioner-management-clarity | card and search layout wrap inside the card without absolute positioning or horizontal sc… | N-baixo | apagar | CSS e rótulos da busca | sem cobertura, risco baixo, aceito |
| practitioner-registration | somente Mestre com sessão, painel e permissão simultâneos administra cadastro | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | papel textual ou URL forjada isoladamente não autoriza | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | nome normaliza somente espaços e preserva grafia | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | Hall projeta somente o primeiro nome | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | data civil aceita bissexto e não passa por UTC | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | datas impossíveis e futuras são rejeitadas | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | idade considera se o aniversário civil ocorreu | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | PIN exige quatro dígitos e preserva zeros | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | cadastro cria exatamente um perfil real no estado inicial oficial | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | ID é injetado e não deriva de dados pessoais | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | mesmo primeiro nome é permitido | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | mesmo nome sem caixa ou acentos e mesma data é bloqueado inclusive na quarentena | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | mesmo nome com nascimento diferente é permitido | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | Conselheiro ativo é vinculado pelo ID e vínculo pode ser removido | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | Conselheiro inativo ou em quarentena não pode ser vinculado | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | edição preserva campos protegidos e corrige avatar pelo gênero | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | edição idêntica não solicita escrita | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | perfil antigo sem nascimento permanece representável sem data inventada | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | cadastro não cria histórico, conquistas, inventário ou notificações | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | interface protege abertura, edição e dados completos com a autorização composta | N-alto | apagar → F3/F4 | "Novo praticante" só com autorização composta; PIN aparece como •••• até pedir | F3, F4 (novos) |
| practitioner-registration | novas rotas de praticante usam somente o ID estável | N-alto | apagar → F1 | cartão do Hall abre o praticante pelo ID estável, não pelo nome | F1 (novo) |
| practitioner-registration | modal oferece cancelamento, Escape, foco e bloqueio reentrante | N-alto | apagar → F4 (Escape/foco: baixo) | guarda reentrante: salvar duas vezes não cria dois perfis | F4 (novo) |
| practitioner-registration | ordenação central ignora caixa e acentos, preserva grafia e desempata por ID | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | classes oficiais são centralizadas e Aprendiz é o padrão | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | outra classe cria perfil no nível 1 e 0 XP | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | editar classe preserva identidade, progressão e dados externos do perfil | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | classe idêntica não solicita escrita | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-registration | calendário nativo serve cadastro e edição com máximo civil | B (misto) | apagar só as asserções de texto | max={civilToday()} é conforto; a recusa de data futura mora no módulo e é executada. A asserção de cadastroAlunoDraft fica | practitioner-registration › datas impossíveis e futuras são rejeitadas |
| practitioner-registration | seletor e áreas administrativas usam a mesma ordenação visual sem mutar perfis | N-baixo | apagar | ordem visual das listas; sortPerfisAluno já executado | sem cobertura na tela, risco baixo, aceito (regra: practitioner-registration › ordenação central ignora caixa e acentos, preserva grafia e desempata por ID) |
| practitioner-stage-1-2 | categorias possuem uma fonte única e Escudeiro não reutiliza o laranja institucional | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-stage-1-2 | categoria histórica preservada vence mudanças posteriores da Biblioteca e legado tem fall… | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-stage-1-2 | calendário trata viradas de ano, ano bissexto e quantidade por dia | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-stage-1-2 | calendário conta snapshots únicos e usa singular e plural corretos | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-stage-1-2 | data completa preserva preposições minúsculas em português | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-stage-1-2 | anos do calendário começam no primeiro registro e terminam no atual | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-stage-1-2 | personalização fica vinculada à prescrição atual e não passa à seguinte | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-stage-1-2 | exclusão permanente exige excluir e edição exige PIN correto do Mestre | E | fica | importa e executa o módulo; não lê texto do código | — |
| practitioner-stage-1-2 | interface mantém fundos, aplica categorias e oferece proteções e calendário acessível | N-alto | apagar → F1/F2 (resto N-baixo) | dentro da lista de CSS há 3 regras de dado: exclusão de histórico em duas etapas com "excluir", PIN do Mestre na edição e gravação de carga; o resto é CSS | F1, F2 (novos) |
| profile-pin | keeps the canonical initial profile PIN as four digits with leading zeros | E | fica | importa e executa o módulo; não lê texto do código | — |
| profile-pin | assigns the canonical PIN to a new PIN-based profile | E | fica | importa e executa o módulo; não lê texto do código | — |
| profile-pin | accepts the canonical PIN and rejects a different PIN | E | fica | importa e executa o módulo; não lê texto do código | — |
| profile-pin | migrates demo PINs without changing other profiles or profile data | E | fica | importa e executa o módulo; não lê texto do código | — |
| counselor-responsibility | responsabilidade operacional, transferencia e desvinculacao preservam dados externos | E | fica | importa e executa o módulo; não lê texto do código | — |
| counselor-responsibility | cadastro transfere atomicamente; cancelar o rascunho nao altera a lista | E | fica | importa e executa o módulo; não lê texto do código | — |
| counselor-responsibility | quarentena devolve ao Mestre e restauracao nao retoma alunos | E | fica | importa e executa o módulo; não lê texto do código | — |
| counselor-responsibility | duplicidade legada fica visivel e suspende novas prescricoes sem destruir vinculos | E | fica | importa e executa o módulo; não lê texto do código | — |
| counselor-responsibility | interface usa NOVO, cartoes inteiros, foco e rolagem da pagina | N-alto | apagar → F4 (CSS/foco: baixo) | cadastro de professor com praticante já vinculado pede confirmação e transfere (addPerfilTreinador), sem duplicar vínculo | F4 (novo) |
| hall-stage-1-2 | prioriza Mestre, Conselheiro e depois praticantes por nível e nome | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | Mestre mantém administração integral e Conselheiro recebe somente competências comprovadas | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | frequência mensal deduplica dias, respeita ano/mês e exclui papéis administrativos | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | Conselheiro e Conselheira compartilham o papel counselor e diferem somente na apresentação | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | somente Mestre cria e remove vínculos; remoção preserva dados históricos externos | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | permite professor sem vínculo e múltiplos Conselheiros no mesmo praticante | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | sessão valida papel e identificador e bloqueia reutilização como Mestre | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | fases administrativas são exclusivas e painel não monta antes da autenticação | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | PIN administrativo aceita 0000, rejeita incorreto e logout remove sessão | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | sessão válida abre somente o perfil correto e parâmetros manipulados retornam ao PIN | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | estado legado arquivado é interpretado como quarentena de forma idempotente | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | quarentena preserva perfil, encerra vínculos, remove acesso e invalida sua sessão | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | restauração recupera o mesmo professor sem recuperar vínculos | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | exclusão definitiva exige Mestre, quarentena e a palavra excluir | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | tela de professores expõe quarentena, duas etapas e mantém apresentação humana | N-baixo | apagar | rótulos da quarentena de professores; a regra de exclusão (Mestre + quarentena + "excluir") é executada no módulo | sem cobertura na tela, aceito (regra: hall-stage-1-2 › exclusão definitiva exige Mestre, quarentena e a palavra excluir) |
| hall-stage-1-2 | escopo administrativo único entrega todos ao Mestre e somente vínculos ao Conselheiro | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | alerta Ciclos concluídos usa o escopo autorizado e não revela Davi sem vínculo | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | remoção de vínculo elimina ciclos, contadores derivados e indicadores de prescrição | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | pluralização de vínculos cobre zero, singular e plural | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | estado sem vínculos oculta controles individuais e mantém Biblioteca geral | N-alto | apagar → F3 | alerta de ciclos concluídos usa só os praticantes do Conselheiro (accessibleAdminAlunos) | F3 (novo) |
| hall-stage-1-2 | ordena vários professores alfabeticamente antes dos praticantes e busca ambas apresentaçõ… | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-stage-1-2 | Tank permanece classe válida e a tradução vive na origem do cartão | N-alto | apagar → F3 (textos: baixo) | painel só monta depois do PIN (mountAdministrativePainel); resto são textos | F3 (novo) |
| hall-stage-1-2 | cartões administrativos usam o botão inteiro, RR e avatar no padrão do Hall | O | apagar (abertura em nova aba → F1) | fatia por indexOf + contagem de botões + CSS; a parte que importa (cartão abre a rota certa) vai para F1 | F1 (novo) |
| hall-ranking-source | ranking do Hall conta os mesmos dias que o calendário do Perfil, a partir do histórico de… | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-ranking-source | o registro antigo (trainingLog) não influencia mais o ranking | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-ranking-source | histórico ausente ou ilegível dá zero, sem erro e sem alterar o objeto recebido | E | fica | importa e executa o módulo; não lê texto do código | — |
| hall-ranking-source | o Hall usa o histórico de treinos e espera ele carregar antes de mostrar números | N-baixo | apagar (opcional em F1) | ranking do Hall lê o histórico e espera carregar: número exibido, nada é gravado; T1–T3 executam o cálculo | sem cobertura na tela, aceito; F1 pode conferir o número no cartão |
| master-calendar-consultation | Mestre autenticado abre perfil por capacidade do calendário | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | Mestre autenticado abre registro congelado existente | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | identidade permanece Mestre e não vira sessão de praticante | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | Conselheiro e Praticante não recebem a capacidade | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | sessão ausente ou encerrada invalida consulta | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | troca de papel invalida uma concessão anterior | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | permissão canônica de acompanhamento é obrigatória | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | acesso direto sem concessão efêmera é negado | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | nonce copiado ou destino alterado é negado | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | praticante inexistente é negado | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | registro inexistente ou de outro praticante é negado | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | parser aceita apenas destino com perfil e nonce | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | tipos do handshake são distintos e estáveis | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | autorizador é puro, determinístico e não altera dados | E | fica | importa e executa o módulo; não lê texto do código | — |
| master-calendar-consultation | tela de perfil é somente leitura e não monta ações mutáveis | N-alto | apagar → F5 (caminho positivo: dúvida) | tela da consulta sem ações que gravam; só se vê pelo caminho positivo (aba nova) | F5 (novo) + extensão do helper |
| master-calendar-consultation | registro congelado é uma projeção sem callbacks de alteração | N-alto | apagar → F5 (caminho positivo: dúvida) | registro congelado sem inputs/callbacks | F5 (novo) + extensão do helper |
| master-calendar-consultation | fluxo não lê, preenche ou transporta PIN | O | apagar → F5 + P | fatia por indexOf; o que importa: a URL aberta não leva PIN (F5) e consultaRequest ignora parâmetros extras (P) | F5 (novo); P: consulta-calendario-administrador.mjs |
| master-calendar-consultation | handshake exige mesma origem, opener e uso único | N-alto | apagar → F5 | mensagem forjada pela própria aba (sem opener) não concede | F5 (novo) |
| master-calendar-consultation | reload ou URL copiada não persiste autorização | N-alto | apagar → F5 | URL copiada/recarregada mostra "Abra novamente pelo Calendário do Mestre" | F5 (novo) |
| master-calendar-consultation | retorno preserva mês e dia na aba original | N-baixo | apagar | "Voltar ao Calendário" fecha a aba | sem cobertura, risco baixo, aceito |
| master-calendar-consultation | consulta é acessível por teclado e responsiva | N-alto | apagar → F5 (a11y/CSS: baixo) | linha do calendário abre a CONSULTA (não a rota de PIN do aluno) | F5 (novo) |
| master-calendar-consultation | consulta não monta painel administrativo nem sessão de treino | N-alto | apagar → F5 | consulta não monta painel nem sessão de treino | F5 (novo) |
| master-panel-visual | oito abas do Mestre ficam no menu lateral em três grupos, com contadores, estado ativo e … | O | apagar → P + F3/F4 | split/contagem de JSX; a regra real (abas por papel) vira P e é vista no navegador | P: controle-acesso.mjs; F3, F4 (novos) |
| master-panel-visual | menu lateral de 256 px ao lado do conteúdo e foco visível | N-baixo | apagar | CSS 256 px e foco | sem cobertura, risco baixo, aceito |
| master-panel-visual | Acompanhamento conserva a estrutura funcional e amplia textos auxiliares | N-baixo | apagar | props e CSS da aba Acompanhamento | sem cobertura, risco baixo, aceito |
| annual-frequency | somente conclusões válidas entram na fonte anual | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | data civil válida não sofre deslocamento de fuso | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | datas civis impossíveis são recusadas | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | ano comum representa 365 dias uma vez | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | ano bissexto representa 366 dias e 29 de fevereiro | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | primeiro e último dia pertencem ao ano | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | quatro trimestres cobrem o ano sem duplicação | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | dia vazio e dia treinado têm estados explícitos | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | múltiplos treinos no dia mantêm um dia e contam todos | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | agrupamento remove duplicação pelo identificador estável | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | cores percorrem a paleta temporal e retornam ao vermelho | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | dia e semana compartilham a cor temporal | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | semanas são segunda a domingo e preservam fronteiras | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | semana parcial não duplica treino do ano vizinho | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | quantidades semanais zero, um, cinco e seis são reais | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | linha principal permanece em cinco | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | escala não reduz valores de um a cinco quando máximo é cinco | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | posição adicional anual não é descartada | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | anos disponíveis iniciam no atual, descem e nunca incluem futuro | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | ano atual aparece mesmo sem dados | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | troca de ano não mistura totais | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | detalhe diário inclui nomes e horários | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | horário inválido fica ausente sem inventar valor | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | mês usa segunda como primeira coluna | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | mês conta conclusões automaticamente | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | linhas do Mestre ordenam horário, nome e id | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | Mestre preserva professor existente e ausência explícita | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | praticante histórico removido e registro indisponível são explícitos | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | nome de PNG é legível, seguro e sem id interno | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | domínio é determinístico e não altera histórico | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | integração mantém calendário fora do perfil e exportação só no Mestre | N-baixo | apagar | exportação: o perfil do aluno nem usa o componente; Acompanhamento já é só do Mestre (F3); resto é CSS | sem cobertura própria, aceito (permissão: F3) |
| annual-frequency | exportação não usa rede, persistência ou biblioteca de screenshot | N-alto | apagar → F4 | exportar PNG não faz rede nem grava (dado pessoal saindo) | F4 (novo) |
| annual-frequency | calendário do Mestre não possui lançamento manual | N-baixo | apagar | ausência de lançamento manual (seria decisão de produto) | sem cobertura, risco baixo, aceito |
| annual-frequency | acessibilidade evita centenas de pontos focáveis | N-baixo | apagar | acessibilidade | sem cobertura, risco baixo, aceito |
| annual-frequency | integração não altera XP, conquistas, ranking, ABC ou snapshots | B | apagar | lê o módulo procurando xp/setItem; a não-alteração é executada | annual-frequency › domínio é determinístico e não altera histórico |
| annual-frequency | meses seguem datas gregorianas reais em todos os trimestres | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | transições mensais preservam coluna e semana reais | E | fica | importa e executa o módulo; não lê texto do código | — |
| annual-frequency | marcação mensal aparece no calendário e na exportação sem mudar os totais | N-baixo (misto) | apagar só as asserções de texto | rótulos de mês/canvas; as 3 asserções de buildFrequenciaAnual ficam | sem cobertura, risco baixo, aceito |
| annual-frequency | colunas do calendário apresentam nomes completos acessíveis | N-baixo | apagar | aria-label dos dias da semana | sem cobertura, risco baixo, aceito |
| tracking-alerts | semana anterior usa somente segunda a domingo completos | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | semana anterior atravessa mês e ano civil corretamente | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | prescrição saudável com treino na semana anterior não alerta | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | prescrição ausente gera motivo único e objetivo | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | prescrição concluída alerta sem classificar zero como próximo do fim | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | somente um ou dois treinos restantes geram proximidade do fim | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | sem conclusão na semana anterior alerta quando vigência é comprovada | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | conclusões na segunda e no domingo pertencem à semana anterior | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | não infere ausência semanal antes da atribuição comprovada | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | inatividade ou quarentena exclui o perfil | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | área permanece exclusiva do Mestre | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | inconsistência tem precedência sobre todos os motivos derivados | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | consolida múltiplos motivos em uma entrada por praticante | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | ordena por prioridade, nome sem acento e ID estável | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | projeção é determinística, reativa por entrada e não altera os dados | E | fica | importa e executa o módulo; não lê texto do código | — |
| tracking-alerts | integração é exclusiva, acessível, responsiva e reutiliza a seleção existente | C + N-alto (misto) | manter só package.json/validate.mjs (C); resto apagar → F3 | C: test:all e validate usam tests/*.test.mjs. Permissão Mestre → F3; domínio sem storage → B; textos/CSS → baixo | C fica; F3 (novo); domínio: tracking-alerts › projeção é determinística, reativa por entrada e não altera os dados |

Contagem (247 `test()`, todos rodam hoje: 247 pass): **E 186** · **N-alto 32** + 1 misto C/N-alto (tracking-alerts T16) · **N-baixo 20** + 1 misto (annual T38) · **B 3** + 1 misto (registration T28) · **O 3** · **P 0 testes inteiros** (4 partes de testes de texto viram casos P novos, abaixo) · **C 0 testes inteiros** (só as 2 asserções de package.json/validate.mjs no tracking-alerts T16).

Cobertura de navegador que JÁ existe e foi conferida (executa, não lê texto):
- `tests/workout-celebration-flow.test.mjs` › `fluxo real: XP, celebração, Hall e notificações do perfil`: PIN 0000 do praticante pelo `.keypad`, aba Treino, `.block-complete-button`, "Finalizar treino", confere XP total, histórico gravado UMA vez (`terra-historico-treinos`), conquistas/notificações e volta ao Hall. **Não** cobre: PIN errado, modo Mestre, Conselheiro, carga (`exercises:[]`), exclusão de histórico.
- `tests/rotas-navegador.test.mjs` › `rotas novas abrem direto (F5) e links antigos viram o endereço novo`: rotas, tela de PIN do Mestre, abas do painel COM sessão do Mestre. **Não** cobre: o que o Conselheiro vê, painel sem sessão.
- Nenhum teste renderiza componente `.tsx` fora do navegador (o Node não importa `.tsx`), então regra só de tela = N.

#### 1. N-alto — cenários de navegador propostos (5 `test()`; podem ficar num só arquivo com UM `startViteApp()` e um Chrome por teste)

Semente comum (`Page.addScriptToEvaluateOnNewDocument`, como no fluxo de celebração): `localStorage.clear()`; `terra-alunos` com p1 "Ana Teste" (PIN 0000, ativo) e p2 "Bia Teste" (PIN 0000, ativo); `terra-biblioteca-treinos` com 1 treino de 1 bloco com 1 exercício (com `repetitions`, sem carga); `terra-planos-ciclo` de p1 e de p2 (p2 com ciclo COMPLETO); `terra-historico-treinos` de p1 com 2 registros concluídos no mês atual (ids h1, h2) e `terra-registro-frequencia` de p1 com 7 datas (lixo antigo); `terra-treinadores-v1` com c1 "Conselheira Teste" (PIN 0000) vinculada só a p1; as marcas `terra-demo-*`/`terra-pin-padrao-v1` = "1" (para a demonstração não sobrescrever). Espião instalado antes da página: `window.__log=[]`; `window.open=(u)=>{__log.push(["open",String(u)]);return null}`; `window.close=()=>__log.push(["close"])`; `window.confirm=(m)=>{__log.push(["confirm",m]);return true}`; embrulhar `Storage.prototype.setItem`, `URL.createObjectURL`, `fetch` e `XMLHttpRequest.prototype.open` para registrar em `__log`.

**F1 — Hall e praticante sozinho** (cobre: assisted T12; experience T7, T8, T12; registration T21; stage T9 (carga); hall T23 (abertura); opcional hall-ranking T4 e experience T9)
1. Abrir `/`. Cartão de p1: 1 único `<button>`; clicar → `__log` tem `open` com `/aluno/<id de p1>` (não o nome). (Opcional: cartão de p1 mostra 2 dias no mês, não 7.)
2. Abrir `/aluno/<p1>`: `.pin-screen`; o grupo "PIN do perfil" tem 4 `input[type=password]`.
3. Teclado `1`,`1`,`1`,`1` → "PIN incorreto. Tente novamente.", `.profile-tabs` ausente. Depois `0000` → `.profile-tabs`.
4. Aba Treino: nenhum botão "Editar exercício". Aba Histórico: nenhum botão de excluir registro.
5. "Registrar carga" no exercício: digitar `abc` → botão de envio `disabled`; digitar `80` e chamar `form.requestSubmit()` DUAS vezes no mesmo tique → `terra-exercicios-cargas` ganhou exatamente 1 registro novo com `80`.
6. (Opcional, grátis) `document.body.innerText` não contém "`n".

**F2 — Modo Mestre assistido no praticante** (cobre: assisted T11, T12, T16, T19, T20, T21, T22, T23, T26; experience T6, T7; stage T9 (exclusão em 2 etapas, PIN do Mestre))
1. `/aluno/<p1>`: existe `.assisted-master-entry` com grupo "PIN do Mestre" de 4 `input[type=password]`, sem teclado.
2. Digitar `1234` campo a campo (evento `input`) → sem clicar em nada aparece "Não foi possível autorizar o acesso."; `body` não contém /parte do PIN|dígito correto/i; `sessionStorage` só tem `terra:tentativas-acesso-assistido-v1` e nenhum valor contém `1234`.
3. Digitar `0000` → envio automático no 4º dígito; aparece "Modo Mestre no perfil de Ana Teste"; `.admin-tabs` ausente.
4. Aba Treino: "Editar exercício" visível; clicar → janela com "ALTERAÇÃO DE PRESCRIÇÃO" e "PIN do Mestre"; Cancelar → `terra-planos-ciclo` e `terra-exercicios-substituicoes` iguais aos de antes.
5. Aba Histórico: excluir h1 → 1ª etapa → continuar → digitar `errado`: botão de confirmar `disabled`, h1 continua no `terra-historico-treinos`; digitar `excluir` e confirmar → h1 sai, h2 fica. (Ver dúvida sobre `/api/workout-history` no Vite.)
6. Concluir um treino no modo assistido (bloco + Finalizar + confirmar) → o registro novo em `terra-historico-treinos` não tem chave `performedBy`/`completedBy` e o texto da tela não tem "Realizado pelo Mestre".
7. `history.pushState({}, "", "/aluno/<p2>")` + `dispatchEvent(new PopStateEvent("popstate"))` → `.pin-screen` volta e `.profile-tabs` some.
8. Voltar a p1 e recarregar a página (`Page.reload`) → `.pin-screen` (nada da autorização sobreviveu).
9. Entrar de novo com o PIN do Mestre; clicar "Sair do modo Mestre" → `__log` tem `close` e a faixa "Modo Mestre" sumiu (e "Editar exercício" sumiu).

**F3 — Conselheiro: o que vê** (cobre: assisted T27; dashboard T32 (permissão); registration T20 (sem "Novo praticante"); hall T20, T22; master-panel T1 (abas); tracking-alerts T16 (permissão))
1. Sem sessão: `/treinador/treinos?perfil=administrador` → `.pin-screen` e `.admin-tabs` ausente (painel não monta antes do PIN).
2. `/entrar/treinador/c1`, PIN `0000` → painel; abas visíveis = exatamente ["Treinos"]; sem "Acompanhamento", "Praticantes", "Professores", "Segurança"; sem botão "Novo praticante"; `sessionStorage['terra-sessao-acesso-v1']` tem `role:"counselor"`.
3. Abrir `/treinador/acompanhamento` com essa sessão → cai em Treinos (sem "Precisam de atenção").
4. Na lista de prescrição só aparece Ana Teste; o aviso de ciclos concluídos não cita Bia Teste.
5. Acesso assistido no Conselheiro: limpar `sessionStorage`, `/entrar/treinador/c1`, digitar o PIN do Mestre nos campos do Mestre → painel abre com as MESMAS abas do item 2, e `sessionStorage['terra-sessao-acesso-v1']` continua ausente.

**F4 — Mestre: gestão e Acompanhamento** (cobre: management T6; registration T20 (PIN ••••), T22; counselor T5; dashboard T32 (somente leitura); annual T32; demo T11; master-panel T1 (8 abas))
Sessão do Mestre semeada como no teste de rotas.
1. `/treinador?perfil=administrador`: 8 abas na ordem Acompanhamento, Treinos, Exercícios, Conquistas, Avatares, Praticantes, Professores, Segurança.
2. Acompanhamento: guardar cópia do `localStorage`; buscar "Ana", abrir o painel dela → `localStorage` idêntico. "Exportar" (PNG) → `__log` tem `createObjectURL` e nenhum `fetch`/`xhr`; `localStorage` idêntico.
3. Praticantes: PIN da Ana aparece "••••" até clicar em mostrar. "Editar PIN": `0042`/`0043` → erro e `terra-alunos` igual; Cancelar → igual; `0042`/`0042` → só o `pin` da Ana muda (Bia igual).
4. "Novo praticante": preencher, `requestSubmit()` duas vezes no mesmo tique → `terra-alunos` cresce exatamente 1.
5. Professores: "+ Novo professor" ligando Ana (já da c1) → `__log` tem `confirm` "Confirmar transferencia exclusiva…"; depois de salvar, `terra-treinadores-v1`: c1 sem Ana, o novo com Ana (sem duplicar).
6. Segurança (dev): o controle do Aluno de demonstração existe; instalar com senha → em `__log` o `createObjectURL` (backup) vem ANTES do `setItem("terra-alunos", …)` que traz o demo.
7. (Opcional, contra o build com `TERRA_E2E_URL`) o controle do demo não existe.

**F5 — Consulta do calendário do Mestre (caminho negativo, uma aba)** (cobre: assisted T28; master-calendar T17, T18, T19, T21, T22; T15/T16 só com o caminho positivo)
1. Sessão do Mestre; Acompanhamento → Calendário de conclusões → botão "Perfil" da linha de h2 → `__log.open` com `consulta-perfil=<p1>` e `consulta-chave=` e sem `pin`.
2. Abrir na mesma aba a URL capturada (= URL copiada, sem `opener`) → "Abra novamente pelo Calendário do Mestre"; sem `.admin-tabs`, sem `.profile-tabs`, sem `.master-readonly-consultation`.
3. Na mesma página, `window.postMessage({type:"terra:consulta-administrador-permissao",nonce:<chave da URL>,profileId:<p1>,recordId:null}, location.origin)` → continua negado.
4. Caminho positivo (abre aba nova; tela somente leitura sem "Editar/Excluir/Iniciar treino", sem `input`/`textarea`): precisa que `tests/helpers/browser.mjs` siga a aba filha (`Target.setDiscoverTargets` + `Target.attachToTarget {flatten:true}`); hoje o helper só controla uma página. Ver dúvidas.

#### 2. P — casos novos de módulo (tirados das partes de texto)

- `src/app/controle-acesso.mjs` (`ROLE_PERMISSIONS`, `allowedAbaTreinador`) — de assisted T23/T27 e master-panel T1:
  - `[...ROLE_PERMISSIONS.practitioner]` ordenado = `["profile:view","workout:complete"]`; `[...ROLE_PERMISSIONS.counselor]` ordenado = `["attendance:manage","history:view","loads:view","trainer:open","workouts:manage"]`; Mestre tem as 10 de hoje.
  - abas: para as 8 (`tracking, workouts, exercises, achievements, avatars, practitioners, teachers, security`), `allowedAbaTreinador("guild-master",aba)` sempre true; counselor só `workouts`; practitioner nenhuma; papel desconhecido (`"x"`, `undefined`) nenhuma.
- `src/funcionalidades/alunos/acesso-assistido-perfil.mjs` — de assisted T26: storage de memória; 5× `assistidoRegistroFailure`, `readAssistidoAttemptState`, `clearAssistidoAttempts` → as chaves escritas são só `terra:tentativas-acesso-assistido-v1` (nada de `terra-historico-treinos`, backup etc.), e nenhum valor gravado contém o PIN.
- `src/funcionalidades/acompanhamento/consulta-calendario-administrador.mjs` — de master-calendar T17: `consultaRequest(new URLSearchParams("consulta-perfil=p1&consulta-chave=n&pin=0000&papel=guild-master"))` devolve exatamente `{profileId:"p1",recordId:null,nonce:"n",mode:"profile"}` (sem `pin`); com `consulta-registro=r1` → `mode:"record"`.

#### 3. Mutações para prova (aplicar uma por vez; reverter depois)

| # | arquivo de `src/` | edição (antes → depois) | deve falhar |
|---|---|---|---|
| 1 | app/hooks/use-app-controller.tsx (enterAssistidoMode) | `if(isPerfilPinValid(candidate,guildMasterProfile.pin)){` → `if(true){` | F2 passo 2 |
| 2 | compartilhado/ui/PinFields.tsx | `type="password" inputMode="numeric"` → `type="text" inputMode="numeric"` | F1 passo 2, F2 passo 1 |
| 3 | app/telas/PinTela.tsx | `{assistidoTargetPerfil&&currentRole!=="guild-master"&&<section className="assisted-master-entry"` → `{false&&<section className="assisted-master-entry"` | F2 passo 1, F3 passo 5 |
| 4 | compartilhado/ui/PinFields.tsx (setDigit) | `if(next.length===4)onSubmit(next);` → `if(false)onSubmit(next);` | F2 passo 3 |
| 5 | app/hooks/use-app-controller.tsx | `"Não foi possível autorizar o acesso."` → `"PIN incorreto: o primeiro dígito correto é 0."` | F2 passo 2 |
| 6 | app/hooks/use-app-controller.tsx (l. 96) | `route.practitioner \|\| route.accessRole ? "pin" : "select"` → `route.practitioner \|\| route.accessRole ? "workout" : "select"` | F1 passo 2, F2 passo 8 |
| 7 | app/hooks/use-app-controller.tsx (exitSession) | apagar a linha `setAssistidoAccess(null);` | F2 passo 9 |
| 8 | app/page.tsx | `{tela === "workout" && !assistidoAccessInvalid && <TelaAluno` → `{tela === "workout" && <TelaAluno` e `(tela === "pin"\|\|assistidoAccessInvalid) &&` → `tela === "pin" &&` | F2 passo 7 |
| 9 | app/controle-acesso.mjs | `practitioner: new Set(["profile:view", "workout:complete"])` → `practitioner: new Set(["profile:view", "workout:complete", "trainer:open"])` | P (matriz exata) |
| 10 | funcionalidades/treinos/operacoes-treino.mjs (l. 298) | `prescriptionAssignedAt: plan.assignedAt,` → `prescriptionAssignedAt: plan.assignedAt, completedBy: "guild-master",` | F2 passo 6 |
| 11 | funcionalidades/alunos/acesso-assistido-perfil.mjs (assistidoRegistroFailure) | `storage?.setItem?.(ADMINISTRADOR_ASSISTIDO_ATTEMPT_KEY,JSON.stringify(next));` → acrescentar `storage?.setItem?.("terra-historico-treinos","{}");` | P (só a própria chave) |
| 12 | app/hooks/use-app-controller.tsx (enterAssistidoMode, sucesso) | `clearAssistidoAttempts(window.sessionStorage);` → `clearAssistidoAttempts(window.sessionStorage);writeAccessSession(window.sessionStorage,assistidoTargetPerfil);` | F3 passo 5 |
| 13 | app/hooks/use-app-controller.tsx (useMemo da consulta) | `grant: concessaoConsultaAdministrador,` → `grant: route.masterConsultation,` | F5 passo 2 |
| 14 | app/hooks/use-app-controller.tsx (l. 575–576) | `if(!request\|\|!window.opener)return;` → `if(!request)return;` e `\|\|event.source!==window.opener)return;` → `)return;` | F5 passo 3 |
| 15 | app/hooks/use-app-controller.tsx (openConsultaCalendarioAdministrador) | `"consulta-chave":nonce})` → `"consulta-chave":nonce,pin:guildMasterProfile.pin})` | F5 passo 1 |
| 16 | funcionalidades/acompanhamento/consulta-calendario-administrador.mjs (consultaRequest) | `mode:registroId?"record":"profile"}` → `mode:registroId?"record":"profile",pin:params.get("pin")}` | P (consultaRequest) |
| 17 | funcionalidades/acompanhamento/componentes/CalendarioConclusaoAdministrador.tsx | `onOpenPerfil(row.profile,"master-calendar")` → `onOpenPerfil(row.profile)` | F5 passo 1 |
| 18 | app/page.tsx (l. 121) | `{!route.masterConsultation && !criadorTreinoStandalone && mountAdministrativePainel &&` → `{!criadorTreinoStandalone && mountAdministrativePainel &&` | F5 passo 2 |
| 19 | app/page.tsx (l. 121) | `&& mountAdministrativePainel && <PainelTreinador` → `&& <PainelTreinador` | F3 passo 1 |
| 20 | funcionalidades/treinadores/componentes/PainelTreinador.tsx (l. 74) | `{allowedAbaTreinador(currentRole,"tracking") && <button` → `{true && <button` | F3 passo 2 |
| 21 | app/controle-acesso.mjs | `security: "data-security:export",` → `security: "trainer:open",` | P (abas por papel), F3 passo 2 |
| 22 | app/hooks/use-app-controller.tsx (l. 525) | `completedCiclosForAlunos(planosCiclo, accessibleAdminAlunos` → `completedCiclosForAlunos(planosCiclo, adminAlunos` | F3 passo 4 |
| 23 | funcionalidades/alunos/componentes/AbaTreinoAluno.tsx (l. 95) | `{assistidoAccessActive && <button type="button" className="exercise-edit-button"` → `{true && <button type="button" className="exercise-edit-button"` | F1 passo 4 |
| 24 | funcionalidades/alunos/componentes/TelaAluno.tsx | `onDelete={assistidoAccessActive ? (` → `onDelete={true ? (` | F1 passo 4 |
| 25 | treinos/componentes/HistoricoDeleteModal.tsx + use-app-controller.tsx l. 1532 | `disabled={historicoDeleteBusy \|\| !matchesPermanentDeleteConfirmation(historicoDeleteConfirmation)}` → `disabled={historicoDeleteBusy}` e apagar `\|\| !matchesPermanentDeleteConfirmation(historicoDeleteConfirmation)` em deleteHistoricoTreinosEntry | F2 passo 5 |
| 26 | app/hooks/use-app-controller.tsx (saveCargaExercicio) | apagar a 1ª linha `if (!executionCargaSubmissionAllowed(cargaDraft, validateCargaExercicioNumber(cargaDraft), cargaSubmissionRef.current)) return;` | F1 passo 5 (envio duplo) |
| 27 | app/hooks/use-app-controller.tsx (saveCargaExercicio) | apagar `appStorage.setItem("terra-exercicios-cargas", JSON.stringify(nextHistoricoCargas));` | F1 passo 5 |
| 28 | funcionalidades/treinadores/componentes/AbaAlunosTreinador.tsx | `{shownPins.has(item.id) ? item.pin : "••••"}` → `{item.pin}` | F4 passo 3 |
| 29 | app/hooks/use-app-controller.tsx (l. 1193 e 1200, as duas) | `confirmation: pinDraft.confirmation` → `confirmation: pinDraft.pin` | F4 passo 3 |
| 30 | app/hooks/use-app-controller.tsx (addAluno, l. 1208) | apagar `if (alunoSavingRef.current) return;` | F4 passo 4 |
| 31 | app/hooks/use-app-controller.tsx (l. 1030) | `new URLSearchParams({ perfil: item.id })` → `new URLSearchParams({ perfil: item.name })` | F1 passo 1 |
| 32 | funcionalidades/treinadores/use-gestao-treinadores.tsx | `if (unresolved.length && !window.confirm(` → `if (false && !window.confirm(` ; e (separado) `setTreinadores(addPerfilTreinador(treinadores, created));` → `setTreinadores([...treinadores, created]);` | F4 passo 5 |
| 33 | funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx | no início de `download()`, acrescentar `fetch("/api/log",{method:"POST"});` | F4 passo 2 |
| 34 | funcionalidades/alunos/componentes/DemoAlunoControl.tsx | `download(backup.blob,backup.fileName);const result=installDemoAluno(` → `const result=installDemoAluno(` (sem baixar o backup antes) | F4 passo 6 |
| 35 | funcionalidades/acompanhamento/componentes/AcompanhamentoAluno.tsx | `onClick={()=>setSelectedId(alert.practitionerId)}` → `onClick={()=>{setSelectedId(alert.practitionerId);appStorage.setItem("terra-alunos","[]")}}` | F4 passo 2 |
| B1 | app/hooks/use-app-controller.tsx (l. 1461) | apagar `commitConclusaoTreino(appStorage, result, nextHistoricoCargas);` | workout-celebration-flow › fluxo real: XP, celebração, Hall e notificações do perfil ("conclusão deve ser persistida uma única vez") |
| B2 | app/hooks/use-app-controller.tsx (l. 1476) | `}):isEligibleRealPerfilConquista(perfilConquista)?processRealConclusaoConquista({` → `}):false?processRealConclusaoConquista({` | workout-celebration-flow › fluxo real… (cenários com conquista: diálogo/XP) |
| B3 | funcionalidades/acompanhamento/frequencia-anual.mjs | `export function buildFrequenciaAnual(registros=[],year=new Date().getFullYear()){` → mesmo + `registros.push?.({id:"x"});` | annual-frequency › domínio é determinístico e não altera histórico |
| B4 | funcionalidades/alunos/cadastro-aluno.mjs (l. 113) | `else if (nascimentoDate > today) errors.birthDate =` → `else if (false) errors.birthDate =` | practitioner-registration › datas impossíveis e futuras são rejeitadas |
| B5 | funcionalidades/alunos/painel-aluno.mjs (buildAlunoDashboard) | 1ª linha do corpo: acrescentar `if(profile)profile.xpTotal=0;` | practitioner-dashboard › construção é determinística e não altera frequência, XP, conquistas ou snapshots |
| B6 | funcionalidades/acompanhamento/alertas-acompanhamento.mjs (buildAcompanhamentoAlerts) | início do corpo: acrescentar `items.forEach?.(i=>{i.records=[]});` | tracking-alerts › projeção é determinística, reativa por entrada e não altera os dados |
| L1 (baixo) | compartilhado/ui/PinFields.tsx | `if(event.key==="ArrowLeft"){event.preventDefault();focus(index-1);return;}` → apagar | nenhum (aceito: setas sem cobertura) |
| L2 (baixo) | app/globals.css | `.workout-action-bar{position:sticky` → `.workout-action-bar{position:static` | nenhum (aceito) |
| L3 (baixo) | funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx | texto `Linha de referência: 5` → `Referência 5` | nenhum (aceito) |

Observação: a mutação 26 também derruba a regra "submissão bloqueia repetição", que o módulo já executa (practitioner-experience-clarity › submissão de carga aceita válida e decimal, rejeita inválida e bloqueia repetição) — mas o módulo sozinho não pega a fiação; por isso F1 passo 5.

### Dúvidas para o coordenador
1. **Exclusão de histórico no Vite (F2 passo 5):** `deleteHistoricoTreinosEntry` chama `fetch("/api/workout-history?id=…",{method:"DELETE"})` no modo local. Conferir se o servidor do teste responde 200 (o fluxo de celebração grava histórico, então o POST parece funcionar); se não, o passo vira "com `errado` nada é apagado" + "com `excluir` aparece aviso", e a exclusão real fica sem prova.
2. **Caminho positivo da consulta (master-calendar T15/T16):** exige o helper seguir a aba filha (handshake `opener`/`postMessage`). Sem isso, a tela somente leitura e a ausência de botões que gravam ficam SEM cobertura. Proposta: estender `connectBrowser` com `Target.setDiscoverTargets`/`attachToTarget {flatten:true}` (pequeno) ou aceitar o risco (a tela só abre com concessão válida, e o autorizador é testado em módulo).
3. **Demo fora da produção (demo T11):** `process.env.NODE_ENV!=="development"` só se prova contra o build. Sugestão: rodar F4 passo 7 com `TERRA_E2E_URL` no build do Pages, ou checar no `scripts/validate.mjs` que o texto do controle do demo não aparece em `dist/client/` (isso seria C).
4. **Envio duplo (F1 passo 5, F4 passo 4):** `requestSubmit()` duas vezes no mesmo tique é o que separa a guarda por `ref` do botão desabilitado; confirmar no primeiro rodar que, sem a guarda (mutações 26 e 30), o teste realmente falha.
5. **Custo:** 5 fluxos novos ≈ 3–5 min com um único Vite; F4 é o maior e pode ser dividido (gestão × Acompanhamento/demo).
6. tracking-alerts T16: as duas asserções C (`test:all` e `validate.mjs` usam `tests/*.test.mjs`) só existem neste teste (conferido por grep); ao apagar o resto, mantê-las (no próprio arquivo ou num teste de contrato de scripts).

### Treinos, prescrição, exercícios e cargas

21 arquivos, **258 `test(...)`**. 211 são E (executam módulo `.mjs`): ficam. 1 é C (`menstrual`). **46 leem o texto do código**
(2 deles mistos: fica a parte E, sai só o texto). Nenhum dos 46 é apagado sem uma das saídas abaixo: B (nomeado), P (vira teste de
módulo), N-alto (fluxo de navegador F1–F6) ou N-baixo (aceito sem cobertura).

Navegadores que já existem e servem de cobertura (conferido que executam o app): `tests/rotas-navegador.test.mjs` › "rotas novas abrem
direto (F5) e links antigos viram o endereço novo" e `tests/workout-celebration-flow.test.mjs` › "fluxo real: XP, celebração, Hall e
notificações do perfil" (conclui um treino de 1 bloco e confere que `terra-historico-treinos` ganhou exatamente 1 registro).

| arquivo | teste | cat | ação | motivo | cobre (arquivo › teste) |
|---|---|---|---|---|---|
| exercise-library-core | nome é obrigatório | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | lateralidade é obrigatória | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | tipo de medida é obrigatório | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | classificações são opcionais | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | instrução é opcional | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | instrução respeita 300 caracteres | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | instrução permanece texto simples | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | novo catálogo não exige prescrição padrão | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | exercício antigo continua legível | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | rep deriva repetições | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | s deriva tempo | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | m deriva distância | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | legado sem unidade usa fallback seguro | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | nome idêntico é bloqueado | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | nome ignora caixa | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | nome ignora acentos | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | nome ignora espaços extras | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | edição mantém o próprio nome | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | conflito com quarentena é bloqueado | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | duplicidades legadas são apenas relatadas | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | opções iniciais são idempotentes | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | exercício aceita uma opção por tipo | E | mantém (vazio: ver dúvidas) | não chama função do módulo; só confere `typeof` da própria fixture | — |
| exercise-library-core | adiciona opção | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | impede opção equivalente | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | renomear preserva ID | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | arquivar preserva opção | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | restaura opção | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | opção em uso não pode ser excluída | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | opção sem uso pode ser excluída | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | busca ignora acentos e caixa | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | OU dentro do mesmo filtro | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | E entre filtros | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | limpar filtros mostra todos | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | sem classificação permanece visível | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | duplicação é imediata | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | primeira cópia usa sufixo | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | cópias são numeradas | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | cópia recebe ID novo | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | cópia preserva campos aprovados | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | cópia não recebe memória ou histórico | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | original permanece intacto | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | filtros são estado externo à duplicação | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | remover envia à quarentena | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | quarentena remove das novas seleções | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | quarentena preserva referências externas | E | mantém (vazio: ver dúvidas) | chama exercicioQuarentena, mas confere um objeto `refs` que a função nunca recebe | — |
| exercise-library-core | restaurar preserva ID | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | restauração bloqueia conflito de nome | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | exclusão exige excluir | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | exclusão vinculada é bloqueada | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | exclusão segura remove nunca utilizado | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | classificações e instrução sobrevivem restauração | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | referências encontram treino canônico | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | memória usa ID e não é copiada | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | treino antigo não é reescrito pela normalização | E | mantém (vazio: ver dúvidas) | o `workout` conferido nunca é passado à função | — |
| exercise-library-core | prescrição antiga não é reescrita | E | mantém (vazio: ver dúvidas) | o `plan` conferido nunca é passado à função | — |
| exercise-library-core | campos de observações não pertencem ao catálogo | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-library-core | domínio não altera permissões | E | mantém | executa biblioteca-exercicios.mjs com entradas reais, sem ler código | — |
| exercise-notes | observação começa vazia, salva, edita, apaga e sobrevive à reidratação | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | limite de 300 caracteres e texto simples são preservados como dados | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | chave mantém nota no espaço substituído e isola espaço, praticante e prescrição | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | nota não entra em Biblioteca nem snapshot e memória de carga segue isolada | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | interface limita controles ao Treino de hoje, usa texto React e protege rascunho | N-alto (parte) + N-baixo | apagar; cobrir no fluxo F1 | lê JSX/CSS. Risco alto: chave da nota (notaKeyFor = aluno+prescrição+treino+bloco+espaço) e aviso antes de sair com texto não salvo. Risco baixo: maxLength, `<p>` de texto, CSS da grade | — |
| exercise-notes | mesma chave recupera a observação quando o treino retorna na prescrição | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | mudança de ciclo não altera o escopo da observação | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | valor vazio equivale a apagar e recolher | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | valor somente com espaços equivale a apagar | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | texto acima do limite é truncado em 300 caracteres | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | HTML não é interpretado pelo domínio | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | substituição canônica não altera a chave do espaço | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | observação não migra para outro espaço do mesmo bloco | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | nova prescrição possui escopo vazio | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | mesma rotina novamente prescrita não reutiliza nota anterior | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | serialização de snapshot não contém armazenamento de observações | E | mantém | executa notas-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| exercise-notes | histórico não recebe campos de observação | P | reescrever com createConclusaoTreino | fatia o corpo de completeTreino. A regra mora no módulo: createConclusaoTreino só aceita uma lista fixa de campos de entrada | — |
| exercise-notes | catálogo de exercícios não recebe notas | N-baixo | apagar (sem cobertura, risco baixo, aceito) | normalizeAdminExercicios mora em normalizadores.ts, que importa sem extensão e o Node não carrega; campo a mais no catálogo não perde dado (notas têm chave própria) | — |
| exercise-notes | Biblioteca de Treinos não recebe notas | E | mantém (vazio: ver dúvidas) | saveNotaExercicio nunca recebe o `workout` conferido | — |
| exercise-notes | áreas administrativas não recebem controles de observação | N-alto | apagar; cobrir no fluxo F1 (passo do treinador) | O (fatia antes de `gr-training`): controle de observação não aparece nas telas do treinador (quem edita o quê) | — |
| exercise-prescription | bilateral e número exato são padrões compatíveis com dados antigos | E | mantém | executa prescricao-exercicio.mjs / personalizacao-prescricao.mjs / operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| exercise-prescription | lateralidade acrescenta cada lado somente ao unilateral | E | mantém | executa prescricao-exercicio.mjs / personalizacao-prescricao.mjs / operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| exercise-prescription | faixa válida formata bilateral e unilateral | E | mantém | executa prescricao-exercicio.mjs / personalizacao-prescricao.mjs / operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| exercise-prescription | faixa rejeita limites incompletos, iguais, invertidos e não positivos | E | mantém | executa prescricao-exercicio.mjs / personalizacao-prescricao.mjs / operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| exercise-prescription | tempo e distância permanecem exatos e bloqueiam faixa | E | mantém | executa prescricao-exercicio.mjs / personalizacao-prescricao.mjs / operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| exercise-prescription | catálogo fornece ID canônico e lateralidade sem inferir pelo nome | E | mantém | executa prescricao-exercicio.mjs / personalizacao-prescricao.mjs / operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| exercise-prescription | duplicação e snapshot preservam a estrutura e são independentes | E | mantém | executa prescricao-exercicio.mjs / personalizacao-prescricao.mjs / operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| exercise-prescription | substituição preserva escopo da prescrição e todos os campos | E | mantém | executa prescricao-exercicio.mjs / personalizacao-prescricao.mjs / operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| exercise-prescription | memória acompanha ID canônico após renomeação e não é transferida na substituição | E | mantém | executa prescricao-exercicio.mjs / personalizacao-prescricao.mjs / operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| exercise-prescription | interface expõe lateralidade, modos, prévia e histórico ancorado à direita | N-baixo | apagar (sem cobertura, risco baixo, aceito) | rótulos (`Exercício unilateral`, `Faixa de repetições`), chamada de formatPrescricaoExercicio na tela e CSS da faixa de cargas; a formatação já é testada (E) neste arquivo | — |
| final-modal-corrections | backdrop do calendário fecha somente na interação direta e preserva snapshots | E | mantém | executa interacoes-modal.mjs / prescricao-exercicio.mjs / pin-perfil.mjs com entradas reais, sem ler código | — |
| final-modal-corrections | X e Escape compartilham fechamento e devolvem foco ao dia disparador | E + N-baixo | apagar só as 3 asserções de texto do CalendarioTreinos.tsx | parte E roda closeDialogAndRestoreFocus; parte de texto confere Escape/X/openerRef do calendário (só fechar janela) | — |
| final-modal-corrections | modal de substituição usa duas áreas horizontais e empilha sem overflow horizontal | N-baixo | apagar (sem cobertura, risco baixo, aceito) | só CSS do modal de substituição | — |
| final-modal-corrections | prescrição mantém regras funcionais e PIN durante a mudança visual | E | mantém | executa interacoes-modal.mjs / prescricao-exercicio.mjs / pin-perfil.mjs com entradas reais, sem ler código | — |
| free-workout-selection | projeção inicial recomenda A, B, C sem alterar a prescrição | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | conclusão normal A, B, C segue a ordem estável dos workoutIds | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | A escolhido depois de A corre para a segunda posição e futuros viram B, C, A, B | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | B ou C podem ser escolhidos fora da ordem e substituem a escolha sem confirmação | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | qualquer combinação é aceita até o total, inclusive somente A, sem cota por workoutId | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | escolha persiste na serialização, troca de aba e abandono não criam progresso | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | seleção é limpa no resultado somente após conclusão válida | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | falha do commit restaura dados e preserva a seleção anterior | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | sessões repetidas usam IDs, históricos, cargas e XP independentes; reentrada é idempotente | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | cartões concluídos mantêm cada historyEntryId e ordenam por conclusão real com desempate … | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | workoutId fora da prescrição, nome parecido e letra forjada são bloqueados | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | nova prescrição e perfil diferente invalidam seleção antiga sem escrever | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | versão futura é preservada e não pode ser sobrescrita | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | somente o próprio praticante autenticado pode escolher | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | prescrição permanece imutável e abertura da projeção não produz escrita | E | mantém | executa selecao-treino-livre.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| free-workout-selection | integração visual é acessível, responsiva, sem modal e isolada das conquistas | N-alto (parte) + N-baixo | apagar; cobrir escolha no fluxo F2 | alto: clicar no cartão futuro grava `nextWorkoutSelection` em terra-planos-ciclo (chooseProjectedTreino). Baixo: aria-current, CSS, ausência de modal, e regex que proíbe palavras (achievement/XP/Supabase) no texto do .mjs (regra de arquitetura, sem efeito para o usuário) | — |
| free-workout-selection | integração conclui antes de avaliar conquistas e seleção livre permanece isolada | O (ordem é contrato) | apagar; cobrir no fluxo F3 (passo com falha nas conquistas) | indexOf: commitConclusaoTreino antes de processTest/RealConclusaoConquista. Contrato: a conclusão grava mesmo se a avaliação de conquistas falhar. O fluxo de celebração NÃO pega a troca (as conquistas usam result.workoutHistory em memória) | — |
| functional-adjustments | separa o número e preserva referências de carga, duração e distância | E | mantém | executa carga-exercicio.mjs / nivel-aluno.mjs / migracoes-privacidade.mjs com entradas reais, sem ler código | — |
| functional-adjustments | mantém dados antigos legíveis e rejeita alterações inseguras | E | mantém | executa carga-exercicio.mjs / nivel-aluno.mjs / migracoes-privacidade.mjs com entradas reais, sem ler código | — |
| functional-adjustments | interpreta cargas inteiras, decimais e milhares no parser compartilhado | E | mantém | executa carga-exercicio.mjs / nivel-aluno.mjs / migracoes-privacidade.mjs com entradas reais, sem ler código | — |
| functional-adjustments | aceita nível inicial positivo e rejeita zero, negativo e decimal | E | mantém | executa carga-exercicio.mjs / nivel-aluno.mjs / migracoes-privacidade.mjs com entradas reais, sem ler código | — |
| functional-adjustments | novo praticante começa no nível 1 sem modificar perfis existentes | E | mantém | executa carga-exercicio.mjs / nivel-aluno.mjs / migracoes-privacidade.mjs com entradas reais, sem ler código | — |
| functional-adjustments | migração remove somente o armazenamento menstrual e é idempotente | C (+E) | mantém | contrato `menstrual`: migração apaga só o dado menstrual antigo, idempotente; executa migracoes-privacidade.mjs | — |
| horizontal-load-history | somente a carga atual não produz cartão histórico | E | mantém | executa clareza-experiencia-aluno.mjs com entradas reais, sem ler código | — |
| horizontal-load-history | carga atual mais uma ou várias anteriores projeta somente as anteriores | E | mantém | executa clareza-experiencia-aluno.mjs com entradas reais, sem ler código | — |
| horizontal-load-history | identidade preserva execuções do mesmo dia e cargas iguais | E | mantém | executa clareza-experiencia-aluno.mjs com entradas reais, sem ler código | — |
| horizontal-load-history | alterações da carga atual são excluídas por identidade sem remover anteriores legítimas | E | mantém | executa clareza-experiencia-aluno.mjs com entradas reais, sem ler código | — |
| horizontal-load-history | carga corrente passa a anterior quando uma nova execução começa | E | mantém | executa clareza-experiencia-aluno.mjs com entradas reais, sem ler código | — |
| horizontal-load-history | registros legados sem identidade permanecem visíveis e não são filtrados por data ou valor | E | mantém | executa clareza-experiencia-aluno.mjs com entradas reais, sem ler código | — |
| horizontal-load-history | sem faixa ou sem transbordamento não produz movimentação | E | mantém | executa clareza-experiencia-aluno.mjs com entradas reais, sem ler código | — |
| horizontal-load-history | vários registros abrem à direita em 390 px e faixas permanecem independentes | E | mantém | executa clareza-experiencia-aluno.mjs com entradas reais, sem ler código | — |
| horizontal-load-history | integração filtra somente a execução ativa e preserva snapshots congelados | N-alto | apagar; cobrir no fluxo F2 | includes + contagem de `previousExecutionCargas(`. Alto: carga confirmada grava em terra-exercicios-cargas (registroExecutedCarga) e a faixa esconde só a execução atual | — |
| horizontal-load-history | faixa usa lista filtrada, ordem cronológica, acessibilidade e atualização controlada | N-baixo | apagar (sem cobertura, risco baixo, aceito) | ordem de exibição da faixa, aria-label, `tabIndex`, texto `execução anterior mais recente`; a projeção é testada (E) neste arquivo | — |
| horizontal-load-history | Enter, clique, foco, duplicação e persistência permanecem no fluxo canônico | N-alto | apagar; cobrir no fluxo F2 | Enter/botão confirma a carga e grava via appStorage.setItem("terra-exercicios-cargas") | — |
| horizontal-load-history | cartões exibem rótulo completo em até duas linhas sem cortar data ou carga | N-baixo | apagar (sem cobertura, risco baixo, aceito) | CSS e aria-label dos cartões | — |
| latest-executed-load | recupera a carga concluída mais recente, não a maior, e ignora rascunho posterior | E | mantém | executa memoria-exercicio.mjs com entradas reais, sem ler código | — |
| latest-executed-load | ordena por completedAt, aceita decimal e ignora cargas vazias, zero ou inválidas | E | mantém | executa memoria-exercicio.mjs com entradas reais, sem ler código | — |
| latest-executed-load | identidade canônica atravessa treino, bloco, prescrição e ID de ocorrência sem colisão | E | mantém | executa memoria-exercicio.mjs com entradas reais, sem ler código | — |
| latest-executed-load | fallback legado usa somente nome normalizado exato quando o registro não possui ID canôni… | E | mantém | executa memoria-exercicio.mjs com entradas reais, sem ler código | — |
| latest-executed-load | históricos de praticantes permanecem isolados e ausência de histórico começa vazia | E | mantém | executa memoria-exercicio.mjs com entradas reais, sem ler código | — |
| latest-executed-load | cada confirmação cria memória imediata, cronológica e reidratável | E | mantém | executa memoria-exercicio.mjs com entradas reais, sem ler código | — |
| latest-executed-load | confirmações validam unidades e permanecem isoladas por praticante e exercício | E | mantém | executa memoria-exercicio.mjs com entradas reais, sem ler código | — |
| latest-executed-load | compatibilidade incorpora 83 kg do snapshot antes de 85 e 87 sem duplicar releituras | E | mantém | executa memoria-exercicio.mjs com entradas reais, sem ler código | — |
| latest-executed-load | mesma carga em execuções temporais distintas permanece duas vezes | E | mantém | executa memoria-exercicio.mjs com entradas reais, sem ler código | — |
| library-manual-corrections | Criador standalone exclui estruturalmente o Painel do Treinador | B (+N-baixo) | apagar | standalone sem painel: coberto. `Fechar criador` é rótulo (baixo) | rotas-navegador.test.mjs › rotas novas abrem direto (F5) e links antigos viram o endereço novo |
| library-manual-corrections | validação de prescrição espera blur ou tentativa de salvar | N-baixo | apagar (sem cobertura, risco baixo, aceito) | quando a mensagem de validação aparece (blur/salvar) | — |
| library-manual-corrections | visualização traduz a configuração sem enumerar chaves internas | O + N-baixo | apagar (sem cobertura, risco baixo, aceito) | fatia entre `workout-preview-blocks` e `editingAdminExercicio &&`; só texto da prévia | — |
| library-manual-corrections | duplicação das três categorias preserva estrutura sem alterar filtros da interface | E + N-baixo | apagar só a fatia de duplicateTreino (setNivelTreinoFilter) | parte E roda duplicateModeloTreino nos 3 níveis; parte de texto: duplicar não mexe no filtro da tela | — |
| library-manual-corrections | edição preserva ID e snapshots anteriores enquanto atualiza a Biblioteca | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| load-history | interpreta carga objetiva sem converter unidades | E | mantém | executa historico-cargas.mjs com entradas reais, sem ler código | — |
| load-history | seleciona somente conclusões e sinaliza inconsistências | E | mantém | executa historico-cargas.mjs com entradas reais, sem ler código | — |
| load-history | data civil impossível é sinalizada sem fallback pelo horário | E | mantém | executa historico-cargas.mjs com entradas reais, sem ler código | — |
| load-history | preserva identidade, renomeio, remoção e fallback histórico | E | mantém | executa historico-cargas.mjs com entradas reais, sem ler código | — |
| load-history | ordena exercícios e pontos, preserva repetidos e usa máximo repetido mais recente | E | mantém | executa historico-cargas.mjs com entradas reais, sem ler código | — |
| load-history | separa unidades e carga sem unidade | E | mantém | executa historico-cargas.mjs com entradas reais, sem ler código | — |
| load-history | projeta somente prescrição e lateralidade genérica sem duplicar lado | E | mantém | executa historico-cargas.mjs com entradas reais, sem ler código | — |
| load-history | um ponto, múltiplos pontos e origem indisponível são determinísticos | E | mantém | executa historico-cargas.mjs com entradas reais, sem ler código | — |
| load-history | integrações reutilizam domínio e componente sem persistência, score ou tendência | N-alto (parte) + N-baixo | apagar; cobrir Conselheiro no fluxo F4 | alto: `currentRole!=="counselor"&&<HistoricoCargas` (Conselheiro não vê o histórico de cargas na ficha do aluno; Mestre vê). Baixo: textos, CSS, contagem de buildHistoricoCargas, regex de palavras proibidas no .mjs/.tsx | — |
| load-history | mantém detalhes recolhidos, acessíveis e sem diagnóstico visual | O + N-baixo | apagar (sem cobertura, risco baixo, aceito) | ordem resumo→gráfico→botão, aria-expanded, rótulos e contagem de `setExpansion` | — |
| partial-workout-completion | classifica todos, primeiro, intermediário, múltiplos e zero por ID estável | E | mantém | executa conclusao-parcial-treino.mjs / operacoes-treino.mjs / avaliador-conquistas-continuas.mjs com entradas reais, sem ler código | — |
| partial-workout-completion | treino de um bloco é completo quando seu bloco é concluído | E | mantém | executa conclusao-parcial-treino.mjs / operacoes-treino.mjs / avaliador-conquistas-continuas.mjs com entradas reais, sem ler código | — |
| partial-workout-completion | parcial concede 900 XP, frequência e avanço uma única vez | E | mantém | executa conclusao-parcial-treino.mjs / operacoes-treino.mjs / avaliador-conquistas-continuas.mjs com entradas reais, sem ler código | — |
| partial-workout-completion | completo preserva fluxo e não polui registro com marcador parcial | E | mantém | executa conclusao-parcial-treino.mjs / operacoes-treino.mjs / avaliador-conquistas-continuas.mjs com entradas reais, sem ler código | — |
| partial-workout-completion | zero blocos não grava XP, frequência, ciclo, histórico, café ou chá | E | mantém | executa conclusao-parcial-treino.mjs / operacoes-treino.mjs / avaliador-conquistas-continuas.mjs com entradas reais, sem ler código | — |
| partial-workout-completion | somente famílias e métricas dos blocos concluídos avançam | E | mantém | executa conclusao-parcial-treino.mjs / operacoes-treino.mjs / avaliador-conquistas-continuas.mjs com entradas reais, sem ler código | — |
| partial-workout-completion | valores digitados em bloco incompleto não entram no retrato final | E | mantém | executa conclusao-parcial-treino.mjs / operacoes-treino.mjs / avaliador-conquistas-continuas.mjs com entradas reais, sem ler código | — |
| partial-workout-completion | registro antigo sem campos parciais continua completo | E | mantém | executa conclusao-parcial-treino.mjs / operacoes-treino.mjs / avaliador-conquistas-continuas.mjs com entradas reais, sem ler código | — |
| partial-workout-completion | metadados parciais sobrevivem à serialização sem nova chave | E | mantém | executa conclusao-parcial-treino.mjs / operacoes-treino.mjs / avaliador-conquistas-continuas.mjs com entradas reais, sem ler código | — |
| partial-workout-completion | interface oferece parcial, abandono, teclado, foco e filtra cargas | N-alto | apagar; cobrir no fluxo F3 | alto: tela passa completedBlockIds e filtra cargas pendentes aos blocos concluídos (sem isso um parcial vira completo com cargas de bloco não feito). `if (kind === "empty") return` é redundante: o módulo já recusa (partial-workout-completion › zero blocos não grava XP, frequência, ciclo, histórico, café ou chá). Textos/CSS: baixo | — |
| prescription-agility | busca ignora caixa e acentos sem alterar nomes | E | mantém | executa seletor-prescricao.mjs com entradas reais, sem ler código | — |
| prescription-agility | Mestre e Conselheiro usam o mesmo fluxo com responsabilidade revalidada | N-alto | apagar; cobrir no fluxo F4 | permissão: lista de prescrição usa prescriptionPractitioners e o confirmar revalida canAccessAluno. As funções são testadas (counselor-responsibility, prescription-confirmation), a ligação na tela não | — |
| prescription-agility | alerta seleciona o praticante e leva foco ao construtor | N-baixo | apagar (sem cobertura, risco baixo, aceito) | foco/rolagem ao clicar no alerta | — |
| prescription-agility | busca, nível, ordem, nomes longos e estados dos cartões | N-baixo | apagar (sem cobertura, risco baixo, aceito) | rótulos e ligação do seletor; prescricaoPickerGroups é testado (E) neste arquivo | — |
| prescription-agility | rascunhos locais separados e confirmação de saída | N-alto | apagar; cobrir no fluxo F4 | rascunho separado por aluno e limpeza ao confirmar (perda do que o treinador montou) | — |
| prescription-agility | substituição, progresso e resumo final | N-baixo | apagar (sem cobertura, risco baixo, aceito) | textos do resumo final do modal | — |
| prescription-agility | foco e layout adaptado | N-baixo | apagar (sem cobertura, risco baixo, aceito) | só CSS | — |
| prescription-agility | agrupador preserva A–D, exclui duplicados e combina filtros | E | mantém | executa seletor-prescricao.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | primeiro clique prepara retrato sem persistir prescrição | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | sequência válida abre dados de confirmação | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | nome correto do praticante é preservado | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | quantidade correta usa plural | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | nomes preservam a ordem definida | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | um treino também exige confirmação | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | nomes repetidos permanecem em posições distintas | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | quantidade de ciclos é preservada | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | cancelamento não transforma o retrato em plano | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | clique direto no backdrop fecha | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | clique dentro não fecha | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | sequência confirmada é congelada contra mudanças posteriores | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | IDs prescritos são exatamente os IDs exibidos | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | sequência inválida sem praticante não abre confirmação | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | sequência inválida sem treino não abre confirmação | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | treino inexistente torna o retrato inválido | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | ciclos inválidos não abrem confirmação | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | permissão atual do Conselheiro vinculado permanece válida | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | Conselheiro sem vínculo continua bloqueado | E | mantém | executa confirmacao-prescricao.mjs / perfis-treinador.mjs / interacoes-modal.mjs com entradas reais, sem ler código | — |
| prescription-confirmation | interface oferece fechamento, bloqueio, responsividade e mantém observações isoladas | N-alto (parte) + N-baixo | apagar; cobrir no fluxo F4 | alto: trava contra duplo clique e Escape. Baixo: `Prescrevendo…`, CSS, presença de NOTAS_EXERCICIO_STORAGE_KEY | — |
| prescription-confirmation | Cancelar e X usam fechamento sem prescrever | N-alto | apagar; cobrir no fluxo F4 | Cancelar e X fecham sem gravar terra-planos-ciclo | — |
| prescription-confirmation | Escape fecha pelo mesmo estado sem persistir | O / N-alto | apagar; cobrir no fluxo F4 | fatia do efeito de Escape: fecha sem gravar | — |
| prescription-confirmation | confirmação persiste o retrato e mantém trava contra duplo clique | O / N-alto | apagar; cobrir no fluxo F4 | fatia de confirmPrescricaoCiclo: grava retrato (snapshot) e trava duplo clique | — |
| prescription-confirmation | falha restaura controles e não apresenta sucesso | O / N-alto | apagar; cobrir no fluxo F4 (passo de falha) | falha ao gravar restaura terra-planos-ciclo anterior e não mostra sucesso | — |
| prescription-draft-guard | PIN correto do Mestre redireciona sem proteção de prescrição | E | mantém | executa protecao-rascunho-prescricao.mjs / pin-perfil.mjs com entradas reais, sem ler código | — |
| prescription-draft-guard | PIN correto do Conselheiro redireciona sem proteção de prescrição | E | mantém | executa protecao-rascunho-prescricao.mjs / pin-perfil.mjs com entradas reais, sem ler código | — |
| prescription-draft-guard | Praticante não recebe proteção administrativa | E | mantém | executa protecao-rascunho-prescricao.mjs / pin-perfil.mjs com entradas reais, sem ler código | — |
| prescription-draft-guard | abrir Treinos, selecionar pelo alerta e carregar plano salvo não sujam rascunho | E | mantém | executa protecao-rascunho-prescricao.mjs / pin-perfil.mjs com entradas reais, sem ler código | — |
| prescription-draft-guard | adicionar, remover e reordenar treinos por ação manual ativam proteção | E | mantém | executa protecao-rascunho-prescricao.mjs / pin-perfil.mjs com entradas reais, sem ler código | — |
| prescription-draft-guard | alterar ciclos manualmente ativa proteção | E | mantém | executa protecao-rascunho-prescricao.mjs / pin-perfil.mjs com entradas reais, sem ler código | — |
| prescription-draft-guard | cancelar saída preserva rascunho e guard | E | mantém | executa protecao-rascunho-prescricao.mjs / pin-perfil.mjs com entradas reais, sem ler código | — |
| prescription-draft-guard | reverter, limpar até a base ou salvar remove proteção | E | mantém | executa protecao-rascunho-prescricao.mjs / pin-perfil.mjs com entradas reais, sem ler código | — |
| prescription-draft-guard | rascunhos de praticantes são independentes e só os realmente editados contam | E | mantém | executa protecao-rascunho-prescricao.mjs / pin-perfil.mjs com entradas reais, sem ler código | — |
| prescription-draft-guard | sair da área ou não montar o componente desliga proteção da prescrição | E | mantém | executa protecao-rascunho-prescricao.mjs / pin-perfil.mjs com entradas reais, sem ler código | — |
| prescription-draft-guard | interface marca apenas edições manuais e condiciona beforeunload à área | O / N-alto | apagar; cobrir no fluxo F4 | includes + contagem de `markPrescricaoEdited();` + fatia do login: beforeunload só com edição manual na aba Treinos; PIN não marca edição | — |
| source-load-removal | normalização remove somente cargas estruturadas de origem e preserva estrutura válida | E | mantém | executa operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| source-load-removal | salvar e duplicar um modelo legado não reintroduz nem propaga carga de origem | E | mantém | executa operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| source-load-removal | nova prescrição recebe snapshot sem carga de origem e mantém IDs e observações | E | mantém | executa operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| source-load-removal | carga executada continua individual, persistente e independente do modelo | E | mantém | executa operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| source-load-removal | interface não cria, propaga ou visualiza carga estruturada no modelo | N-baixo | apagar (sem cobertura de tela, risco baixo, aceito) | texto da tela/catálogo inicial (dados-iniciais.ts não carrega no Node). O que é dado já está protegido: salvar/duplicar/snapshot tiram a carga de origem (source-load-removal › salvar e duplicar um modelo legado não reintroduz nem propaga carga de origem; › nova prescrição recebe snapshot sem carga de origem e mantém IDs e observações) | — |
| workout-creator-route | novo treino abre nova aba | E | mantém | executa rota-criador-treino.mjs / rotas.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-creator-route | editar navega na mesma aba com o ID correto e nunca chama window.open | E | mantém | executa rota-criador-treino.mjs / rotas.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-creator-route | parser reconhece editor standalone e parâmetros de retorno | E | mantém | executa rota-criador-treino.mjs / rotas.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-creator-route | rota de retorno preserva Treinos, papel, perfil e categoria | E | mantém | executa rota-criador-treino.mjs / rotas.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-creator-route | edição carrega e salva o treino selecionado sem criar cópia; cancelar não persiste | E | mantém | executa rota-criador-treino.mjs / rotas.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-creator-route | edição gera rota correta para as três categorias | E | mantém | executa rota-criador-treino.mjs / rotas.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-creator-route | cartão real conecta Editar ao fluxo e standalone exclui painéis administrativos | B (parte) + N-alto (parte) + N-baixo | apagar; cobrir Editar no fluxo F5 | standalone sem painel: coberto. Alto: botão Editar abre /treinador/treinos/<id>/editar com o ID certo (senão salva cópia ou outro treino). Baixo: `Carregando treino selecionado`, ausência de noopener | rotas-navegador.test.mjs › rotas novas abrem direto (F5) e links antigos viram o endereço novo (só a parte standalone) |
| workout-history-clarity | busca ignora caixa e acentos | E | mantém | executa visao-historico-treinos.mjs com entradas reais, sem ler código | — |
| workout-history-clarity | datas aceitam início, fim e intervalo inclusivo | E | mantém | executa visao-historico-treinos.mjs com entradas reais, sem ler código | — |
| workout-history-clarity | intervalo invertido é validado | E | mantém | executa visao-historico-treinos.mjs com entradas reais, sem ler código | — |
| workout-history-clarity | filtra completos, parciais e legado | E | mantém | executa visao-historico-treinos.mjs com entradas reais, sem ler código | — |
| workout-history-clarity | ordena nos dois sentidos | E | mantém | executa visao-historico-treinos.mjs com entradas reais, sem ler código | — |
| workout-history-clarity | atalhos são determinísticos | E | mantém | executa visao-historico-treinos.mjs com entradas reais, sem ler código | — |
| workout-history-clarity | indicadores não inventam ausências | E | mantém | executa visao-historico-treinos.mjs com entradas reais, sem ler código | — |
| workout-history-clarity | componente cobre recolhimento, acessibilidade e vazios | N-baixo | apagar (sem cobertura, risco baixo, aceito) | textos e aria do componente HistoricoTreinosAlunos.tsx (o botão excluir só é procurado por texto) | — |
| workout-history-clarity | cabeçalho expõe estados e indicadores | N-baixo | apagar (sem cobertura, risco baixo, aceito) | rótulos do cabeçalho | — |
| workout-history-clarity | projeção não persiste nem altera progressão | P | reescrever chamando as funções com entrada congelada | regex no texto do .mjs (sem localStorage/setItem); a regra real é 'filtrar não altera nem grava' | — |
| workout-history-clarity | layout 390 px não cria rolagem interna | N-baixo | apagar (sem cobertura, risco baixo, aceito) | só CSS | — |
| workout-history-clarity | integração compartilha a aba normal e assistida | N-baixo | apagar (sem cobertura, risco baixo, aceito) | presença de nomes no texto | — |
| workout-library-edit-preview | fluxo canônico edita nome, bloco, exercício e parâmetros sem trocar ID ou duplicar | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-library-edit-preview | falha de persistência propaga erro e mantém o modelo canônico anterior | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-library-edit-preview | edição de ID ausente é recusada sem criar uma cópia | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-library-edit-preview | interface retorna à Biblioteca somente após confirmação e preserva formulário na falha | O + B (parte) + N-alto (parte) | apagar; cobrir no fluxo F5 | indexOf save→assign→catch. B: rota /treinador/treinos abre Treinos e /treinador abre Acompanhamento. Alto: só volta à Biblioteca depois de gravar; falha mantém o formulário | rotas-navegador.test.mjs › rotas novas abrem direto (F5) e links antigos viram o endereço novo (só a parte da rota/aba) |
| workout-library-edit-preview | Visualizar abre o treino escolhido em diálogo somente leitura e fecha pelas três formas | N-baixo | apagar (sem cobertura, risco baixo, aceito) | diálogo Visualizar (somente leitura), rótulos e CSS | — |
| workout-operations | duplicação canônica preserva original, cria IDs novos e persiste na Biblioteca | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-operations | falha ao persistir duplicação não exige alterar a coleção exibida | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-operations | conclusão coordenada gera snapshot, 900 XP, contador e avanço AB | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-operations | repetição do mesmo evento não duplica histórico, XP, contador ou ciclo | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-operations | execuções seguintes avançam AB/ABC e sobrevivem à serialização | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-operations | diário recupera uma conclusão interrompida sem apagar dados | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-operations | a interface usa as operações canônicas de duplicação e conclusão | B (parte) + N-alto (parte) + N-baixo | apagar; cobrir Duplicar no fluxo F5 | B: conclusão chama createConclusaoTreino + commitConclusaoTreino(appStorage). Alto: Duplicar grava a cópia (persistBibliotecaTreinos). Baixo: prescricaoPickerGroups na tela | workout-celebration-flow.test.mjs › fluxo real: XP, celebração, Hall e notificações do perfil (só a parte da conclusão) |
| workout-operations | criação universal remove vínculos legados e persiste antes de integrar à Biblioteca | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-operations | quarentena preserva identidade, referências existentes e restauração integral | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-operations | restauração bloqueia conflito e arquivamento repetido não duplica | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-operations | exclusão permanente exige excluir e protege treino essencial no domínio | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| workout-operations | interface expõe rota real, proteção de saída, quarentena e confirmação excluir | N-alto (parte) + N-baixo | apagar; cobrir exclusão de aluno no fluxo F6 | alto: `matchesPermanentDeleteConfirmation(alunoDeleteConfirmation)` é a única trava da exclusão definitiva de aluno (para treino o domínio já confere: workout-operations › exclusão permanente exige excluir e protege treino essencial no domínio). Baixo: rótulos `Confirmar remoção`, `Quarentena (n)`, beforeunload do criador | — |
| workout-operations | confirmação permanente compartilhada mantém exatamente a regra da quarentena de treinos | E | mantém | executa operacoes-treino.mjs com entradas reais, sem ler código | — |
| corrections-10-12 | memória de carga começa vazia, é individual e acompanha o exercício canônico entre treinos | E | mantém | executa memoria-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| corrections-10-12 | carga prescrita não cria memória executada e campo vazio não vira zero | E | mantém | executa memoria-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| corrections-10-12 | migração legada é estável, usa IDs disponíveis e mantém praticantes isolados | E | mantém | executa memoria-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| corrections-10-12 | memória só entra no mesmo commit coordenado de uma conclusão válida | E | mantém | executa memoria-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| corrections-10-12 | edição atualiza o modelo original por ID, preserva metadados e não aumenta a contagem | E | mantém | executa memoria-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| corrections-10-12 | snapshot de prescrição mantém versão A enquanto novas prescrições recebem versão B | E | mantém | executa memoria-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| corrections-10-12 | ordenação pt-BR é imutável, determinística e preserva nomes repetidos | E | mantém | executa memoria-exercicio.mjs / operacoes-treino.mjs com entradas reais, sem ler código | — |
| corrections-10-12 | interface conecta edição em nova aba, snapshots, memória pendente e lista ordenada | B (parte) + N-alto (parte) + N-baixo | apagar; partes altas nos fluxos F2/F4/F5 | B: commitConclusaoTreino(appStorage, result, nextHistoricoCargas). Alto: `workoutId: workout?.id` (F5), snapshot na confirmação (F4), stageExecutedCarga ao digitar (F2). Baixo: `CARGA PRESCRITA` ausente, span current-load | workout-celebration-flow.test.mjs › fluxo real: XP, celebração, Hall e notificações do perfil (só a conclusão) |
| corrections-13-15 | Treino de hoje oculta a apresentação prescrita sem apagar o dado do modelo e criador | N-baixo | apagar (sem cobertura, risco baixo, aceito) | ausência de `CARGA PRESCRITA`/classe/CSS; a última asserção confere a própria fixture | — |
| corrections-13-15 | carga executada fica vazia sem histórico e recupera somente a memória do praticante | E | mantém | executa operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| corrections-13-15 | edição persiste por ID na fonte canônica e sobrevive a uma store totalmente nova | E | mantém | executa operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| corrections-13-15 | persistência só confirma sucesso quando a leitura canônica devolve a gravação | E | mantém | executa operacoes-treino.mjs / memoria-exercicio.mjs com entradas reais, sem ler código | — |
| corrections-13-15 | interface protege duplo clique e mantém confirmação aberta em falha relacionada | N-alto | apagar; cobrir no fluxo F6 | remoção de aluno: trava contra duplo clique e, se apagar o histórico remoto falhar, nada local é apagado | — |

#### 1. N-alto: cenários de navegador propostos

Sugestão: **um arquivo novo** (`tests/treinos-navegador.test.mjs`) que sobe **um** Vite (`startViteApp()`) e roda F1–F6 como
`t.test(...)` em sequência, cada um com `connectBrowser()` próprio e `localStorage` semeado por `Page.addScriptToEvaluateOnNewDocument`
(modelo: `enterTreino` de `workout-celebration-flow`). Para simular falha de gravação, o script de semente embrulha
`Storage.prototype.setItem` e lança erro para uma chave quando `window.__falhar === "<chave>"` (o app grava pelo `appStorage`, que chama o
`localStorage` de verdade). Para o histórico remoto (F6), embrulhar `window.fetch` para `/api/workout-history`. Se o custo de 6 fluxos
pesar, F1+F2+F3 cabem num só (mesmo aluno, mesma semente).

- **F1 Observação do aluno** (exercise-notes: "interface limita controles ao Treino de hoje…", "áreas administrativas não recebem…").
  Semente: aluno `p-f1` (PIN 0000), 1 treino com 1 bloco/1 exercício, plano em `terra-planos-ciclo`. Passos: PIN → aba Treino →
  "+ Observação" → digitar "faixa azul" **sem salvar** → `dispatchEvent(new Event("beforeunload",{cancelable:true}))` deve voltar
  `defaultPrevented===true` → salvar → conferir `terra-exercicios-notas` tem exatamente a chave
  `[id, prescricaoTreinoSignature(id, plano), treinoId, blocoId, exercicioId].map(encodeURIComponent).join("|")` (importar
  `prescricaoTreinoSignature` de `selecao-treino-livre.mjs`) com "faixa azul" → recarregar → nota visível → beforeunload sem
  `defaultPrevented`. Passo do treinador: sessão de administrador, abrir `/treinador/<cada aba>` e conferir
  `document.querySelector(".exercise-note-add")===null`.
- **F2 Escolha do treino e carga confirmada** (free-workout-selection: "integração visual…" parte alta; horizontal-load-history:
  "integração filtra somente a execução ativa…", "Enter, clique, foco…"; corrections-10-12: parte `stageExecutedCarga`).
  Semente: aluno `p-f2`, plano com treinos A/B/C (cada um 1 exercício com `catalogExerciseId`), `terra-exercicios-cargas` com 1 carga
  antiga do exercício de B. Passos: PIN → ficha → clicar no cartão futuro de B → `terra-planos-ciclo[nome].nextWorkoutSelection.workoutId
  === "workout-b"`, cartão com `aria-current="step"`, nenhum `[role=dialog]` aberto → aba Treino mostra B → editar carga, digitar 25,
  **Enter** → `terra-exercicios-cargas[id][catálogo][0].load === "25 kg"` e a faixa mostra **1** `.previous-load` (a antiga; a atual não) →
  confirmar de novo com 27 pelo botão → ainda 1 cartão, 3 registros gravados.
- **F3 Conclusão parcial e ordem gravar→conquistas** (partial-workout-completion: "interface oferece parcial…";
  free-workout-selection: "integração conclui antes de avaliar conquistas…"; corrections-10-12: parte da carga no retrato).
  Semente: aluno `p-f3`, treino com blocos b1 (agachamento) e b2 (remada). Passos: confirmar carga 40 em b1 e 30 em b2 → marcar só b2
  (`.block-complete-button` de b2) → "Finalizar treino" → aparece "Encerrar treino parcial?" → "Encerrar treino mesmo assim" →
  confirmar → registro novo em `terra-historico-treinos` com `completionStatus:"partial"`, `completedBlockIds:["b2"]`, `blocks` só b2
  com `load:"30 kg"`, e o JSON do registro não contém "40 kg"; `terra-registro-frequencia` +1. Passo extra (ordem): semear um segundo
  aluno e, antes de confirmar, fazer a leitura de uma chave usada **só depois** do commit (avaliação de conquistas) lançar erro →
  o registro do treino precisa estar gravado mesmo assim (ver dúvida 2).
- **F4 Prescrição pelo Mestre e pelo Conselheiro** (prescription-agility: "Mestre e Conselheiro…", "rascunhos locais…";
  prescription-confirmation: "interface oferece fechamento…", "Cancelar e X…", "Escape fecha…", "confirmação persiste…", "falha
  restaura…"; prescription-draft-guard: "interface marca apenas edições manuais…"; load-history: "integrações reutilizam…" parte do
  Conselheiro; corrections-10-12: parte do snapshot). Semente: alunos Ana e Bia, 3 treinos, `terra-treinadores-v1` com Conselheiro
  `prof-1` vinculado só a Ana; spy que conta `setItem("terra-planos-ciclo")`. Mestre: entrar pelo PIN em `/entrar/administrador` →
  beforeunload **não** prevenido → aba Treinos → escolher Ana pelo alerta → ainda não prevenido → adicionar A e B e mudar ciclos →
  prevenido → trocar para Bia e voltar a Ana → A,B e ciclos continuam → "Prescrever" abre modal → Escape fecha, contador 0 → abrir, X,
  contador 0 → abrir, Cancelar, contador 0 → abrir, `__falhar="terra-exercicios-substituicoes"`, confirmar → mensagem "Não foi
  possível concluir a prescrição", `terra-planos-ciclo` igual ao de antes, modal aberto → desligar falha, dar **dois** cliques no
  confirmar no mesmo `evaluate` → `terra-planos-ciclo.Ana` com `workoutIds` [A,B], `workoutSnapshots` com os 2 IDs, `completed:[]`;
  contador de gravações com sucesso = 1 → beforeunload não prevenido. Conselheiro (`sessionStorage` com `role:"counselor",
  profileId:"prof-1"`): lista de prescrição tem só Ana; abrir o modal para Ana, gravar `terra-treinadores-v1` sem o vínculo (evento
  `storage`) e confirmar → mensagem "A responsabilidade por este praticante mudou", plano de Ana não gravado. Na ficha de Ana, o
  Conselheiro não vê `.load-history`; o Mestre vê (conferir a rota da ficha assistida, dúvida 3).
- **F5 Biblioteca: duplicar, editar, salvar e falha** (workout-operations: "a interface usa as operações canônicas…" parte Duplicar;
  workout-creator-route: "cartão real conecta Editar…"; workout-library-edit-preview: "interface retorna à Biblioteca somente após
  confirmação…"; corrections-10-12: parte `workoutId`). Semente: 2 treinos. Passos: `/treinador/treinos?perfil=administrador` →
  "Duplicar" no treino 1 → `terra-biblioteca-treinos` com 3, a cópia com ID novo, o original igual → "Editar" no treino 1 → endereço
  `/treinador/treinos/<id1>/editar` (mesma aba), campo nome = nome do treino 1 → mudar nome, salvar → volta a `/treinador/treinos…`,
  biblioteca continua com 3 e `<id1>` tem o nome novo → editar de novo, `__falhar="terra-biblioteca-treinos"`, salvar → continua em
  `/editar`, aparece "O formulário foi preservado", o campo mantém o texto, a biblioteca gravada não mudou.
- **F6 Remoção definitiva de aluno** (workout-operations: "interface expõe rota real…" parte aluno; corrections-13-15: "interface
  protege duplo clique…"). Semente: Ana em quarentena com 1 registro de histórico, Bia e Caio ativos; `fetch` de
  `/api/workout-history` responde 500 e conta chamadas. Passos: Mestre → Alunos → quarentena → Ana → "Remover definitivamente" →
  com "Excluir" o botão final fica `disabled`; tirar o `disabled` à força e clicar → Ana continua → digitar "excluir" → clicar →
  mensagem "Nenhum dado local foi alterado", `terra-alunos` e `terra-historico-treinos` iguais → `fetch` passa a 200 → dois cliques no
  mesmo `evaluate` → só Ana sai (Bia e Caio ficam), 1 DELETE por registro.

#### 2. P: reescrever como teste de módulo

- **exercise-notes › "histórico não recebe campos de observação"** → `createConclusaoTreino` de
  `src/funcionalidades/treinos/operacoes-treino.mjs`. Casos: entrada válida + `notasExercicio:{k:"nota secreta"}` e
  `exerciseNotes:{…}` → `applied:true` e `JSON.stringify(result.entry)` sem "nota secreta"; chaves do registro só da lista esperada
  (id, executionId, studentId, studentName, date, completedAt, workoutId, workoutName, workoutTier, letter, sequence, cycleNumber,
  cyclePosition, prescriptionAssignedAt, xpGranted, hadCoffee, hadTea, blocks [+ campos de parcial]). Conferido rodando: hoje passa.
  (Resta sem cobertura a tela pôr nota dentro de `blocks`; risco baixo.)
- **workout-history-clarity › "projeção não persiste nem altera progressão"** → `filterHistoricoTreinos`, `historicoEntryIndicators`,
  `historicoPeriod`, `historicoDateRangeError` de `src/funcionalidades/treinos/visao-historico-treinos.mjs`. Casos: entradas e filtros
  com `Object.freeze` profundo (não lança, devolve array novo, `!==` entrada); ordem `newest`/`oldest` com entrada congelada; lista
  vazia; `globalThis.localStorage` trocado por objeto cujo `setItem`/`getItem` lança → nenhuma chamada. Conferido rodando: hoje passa.

#### 3. Mutações para prova

Todas em `src/`; aplicar uma por vez, rodar só o teste indicado, desfazer.

| # | arquivo | antes → depois | deve falhar |
|---|---|---|---|
| 1 | `src/app/hooks/use-app-controller.tsx` (~l.1461) | `commitConclusaoTreino(appStorage, result, nextHistoricoCargas);` → `// commitConclusaoTreino(appStorage, result, nextHistoricoCargas);` | workout-celebration-flow › fluxo real: XP, celebração, Hall e notificações do perfil ("conclusão deve ser persistida uma única vez") — prova os B de workout-operations:158 e corrections-10-12:128 |
| 2 | `src/app/page.tsx` (l.121) | `!criadorTreinoStandalone && mountAdministrativePainel &&` → `mountAdministrativePainel &&` | rotas-navegador › rotas novas abrem direto (F5)… (espera `.admin-tabs===null` no criador) — prova library-manual-corrections:13 e workout-creator-route:86 |
| 3 | `src/app/hooks/use-app-controller.tsx` (l.125) | `adminAbaOverride ?? route.trainerTab ?? (route.trainerWorkoutLibrary ? "workouts" : "tracking")` → `adminAbaOverride ?? (route.trainerWorkoutLibrary ? "workouts" : "tracking")` | rotas-navegador (aba Avatares/Exercícios pelo endereço) — prova a parte B de workout-library-edit-preview:82 (risco baixo) |
| 4 | `src/funcionalidades/treinos/operacoes-treino.mjs` | `completedBlockIds: completedBlocoIds,\n}) {` → `completedBlockIds: completedBlocoIds, ...extra\n}) {` e `blocks: clone(recordedBlocos),` → `blocks: clone(recordedBlocos), ...extra,` | P novo de exercise-notes ("histórico não recebe campos de observação") |
| 5 | `src/funcionalidades/treinos/visao-historico-treinos.mjs` | `return[...entries].filter(` → `return entries.sort(()=>0).filter(` | P novo de workout-history-clarity (com 2+ entradas congeladas, `sort` lança) |
| 6 | `src/app/hooks/use-app-controller.tsx` `notaKeyFor` | `prescriptionId: prescricaoAlunoSignature,` → `prescriptionId: "",` | F1 (chave gravada) |
| 7 | `src/app/hooks/use-app-controller.tsx` (l.979) | `if (!hasUnsavedNotaExercicio && !hasUnsavedPrescricao) return;` → `if (!hasUnsavedPrescricao) return;` | F1 (beforeunload com nota não salva) |
| 8 | `src/funcionalidades/treinadores/componentes/PainelTreinador.tsx` | acrescentar `<button className="exercise-note-add" />` no topo do painel | F1 (passo do treinador) |
| 9 | `src/app/hooks/use-app-controller.tsx` `chooseProjectedTreino` | `if (!canChooseOwnTreino(access)) return;` → `return;` | F2 (`nextWorkoutSelection`) |
| 10 | `src/app/hooks/use-app-controller.tsx` `saveCargaExercicio` (l.1594) | apagar `appStorage.setItem("terra-exercicios-cargas", JSON.stringify(nextHistoricoCargas));` | F2 (carga gravada) |
| 11 | idem (l.1592) | apagar a linha `currentExecutionRegistrosCarga.current[currentTreinoSession.executionId] = { ...executionRegistros, … };` | F2 (faixa mostra 2 cartões em vez de 1) |
| 12 | `src/app/hooks/use-app-controller.tsx` `completeTreino` (l.1439) | apagar `completedBlockIds: conclusaoBloco.completedBlockIds,` | F3 (registro sai completo, com "40 kg") |
| 13 | idem `saveCargaExercicio` | apagar `setPendingCargas(current => stageExecutedCarga(current, exercicio, value));` | F3 (registro sem `load:"30 kg"`; conferir na fase 2) |
| 14 | idem (l.1461 + bloco `try` seguinte) | mover `commitConclusaoTreino(…);` para dentro do `try`, logo antes de `const after=readAutomaticInventarioConquistas(` | F3 passo de ordem (só se a falha induzida existir, dúvida 2) |
| 15 | idem, efeito de Escape (l.993) | `closeDialogAndRestoreFocus(() => setPendingPrescricaoConfirmation(null), prescricaoSubmitRef.current);` → `confirmPrescricaoCiclo();` | F4 (Escape grava) |
| 16 | idem `confirmPrescricaoCiclo` | `if (!confirmation \|\| prescricaoConfirmationLock.current) return;` → `if (!confirmation) return;` | F4 (contador de gravações = 2) |
| 17 | idem | apagar `workoutSnapshots: snapshotTreinosPrescricao(confirmation.workouts, treinoIds) as Record<string, ModeloTreino>,` | F4 (sem snapshots) |
| 18 | idem, `catch` | apagar `else appStorage.setItem("terra-planos-ciclo", previousPlans);` | F4 (passo de falha: plano mudou) |
| 19 | idem, `finally` | `if (!completed) prescricaoConfirmationLock.current = false;` → apagar | F4 (segunda tentativa não grava) |
| 20 | idem `selectAlunoPrescricao` (l.1814) | `if (prescricaoDirty(prescricaoCiclo)) prescricaoDrafts.current[…] = {…};` → `if (false) prescricaoDrafts.current[…] = {…};` | F4 (rascunho perdido ao trocar de aluno) |
| 21 | `src/funcionalidades/treinadores/componentes/AbaTreinosTreinador.tsx` | `markPrescricaoEdited();setPrescricaoCiclo({...prescricaoCiclo,totalCycles:` → `setPrescricaoCiclo({...prescricaoCiclo,totalCycles:` | F4 (beforeunload depois de mudar ciclos) |
| 22 | idem `confirmPrescricaoCiclo` | `if (!prescriptionStudents.some(item => item.name === confirmation.studentName && canAccessAluno(…)))` → `if (false)` | F4 (Conselheiro desvinculado grava) |
| 23 | idem (l.352) | `prescriptionPractitioners(adminAlunos, currentRole, route.accessProfileId, treinadores)` → `adminAlunos` | F4 (Conselheiro vê Bia) |
| 24 | `src/funcionalidades/alunos/componentes/AbaPerfilAluno.tsx` (l.125) | `currentRole!=="counselor"&&<HistoricoCargas` → `<HistoricoCargas` | F4 (Conselheiro vê `.load-history`) |
| 25 | `src/app/hooks/use-app-controller.tsx` `openWorkoutBuilder` | `workoutId: workout?.id \|\| null,` → `workoutId: null,` | F5 (Editar abre endereço errado) |
| 26 | idem `duplicateTreino` | apagar `persistBibliotecaTreinos(appStorage, result.library);` | F5 (biblioteca gravada fica com 2) — `bibliotecaTreinos` é `useState` simples, não grava sozinho |
| 27 | idem salvar treino (l.~2066) | mover `window.location.assign(treinadorReturnRoute(…));` para antes de `const result = saveTreinoToStorage(` | F5 (volta sem gravar / falha não preserva formulário) |
| 28 | idem `confirmRemocaoAluno` | `if (remoteDeletes.some(result => result.status === "rejected")) {` → `if (false) {` | F6 (dado local apagado apesar da falha) |
| 29 | idem | apagar `if (!matchesPermanentDeleteConfirmation(alunoDeleteConfirmation)) return;` | F6 (clique forçado com "Excluir" remove Ana) |
| 30 | `src/funcionalidades/alunos/componentes/RemocaoAlunoModal.tsx` | `\|\| (pendingRemocaoAluno.action === "permanent" && !matchesPermanentDeleteConfirmation(alunoDeleteConfirmation))` → apagar | F6 (botão habilitado com "Excluir") |
| 31 (baixo) | `src/app/globals.css` | `.load-history-strip{` … `overflow-x:auto` → `overflow-x:hidden` | nenhum (aceito: N-baixo exercise-prescription:83 / horizontal-load-history:94) |
| 32 (baixo) | `src/funcionalidades/treinos/componentes/HistoricoTreinosAlunos.tsx` | `Nenhum treino concluído ainda` → `Sem treinos` | nenhum (aceito: workout-history-clarity:11) |
| 33 (baixo) | `src/funcionalidades/acompanhamento/componentes/CalendarioTreinos.tsx` | `event.key === "Escape") closeSelectedDay()` → `event.key === "Esc") closeSelectedDay()` | nenhum (aceito: parte de texto de final-modal-corrections:25; o fechamento compartilhado continua testado pelo E) |

### Dúvidas

1. **Testes E vazios** (passam sem testar nada): exercise-library-core "exercício aceita uma opção por tipo", "quarentena preserva
   referências externas", "treino antigo não é reescrito pela normalização", "prescrição antiga não é reescrita"; exercise-notes
   "Biblioteca de Treinos não recebe notas". Não leem código (não são do escopo), mas não protegem nada. Apagar ou consertar?
2. **Ordem gravar→conquistas** (free-workout-selection:102): é contrato (a conclusão tem de gravar mesmo se as conquistas falharem),
   mas o fluxo de celebração não pega a troca, porque as conquistas usam `result.workoutHistory` em memória. Para F3 provar, é
   preciso uma chave lida **só depois** do commit (candidata: a de `readCatalogoConquistasForBiblioteca`) para fazer lançar erro.
   `readAutomaticInventarioConquistas` também é lida **antes** do commit, então não serve. Se não houver chave assim: aceitar sem
   cobertura, ou na fase 2 extrair "gravar e depois avaliar" para um `.mjs` testável.
3. **Ficha do aluno vista pelo Conselheiro** (load-history:17): falta conferir por qual rota/estado o Conselheiro abre a
   `AbaPerfilAluno` (acesso assistido) para montar o passo de F4.
4. **Trava de duplo clique na remoção de aluno** (corrections-13-15:86) e filtro `completedPendingCargas` (partial:79): talvez não dê
   para ver de fora. O botão fica `disabled` depois do 1º clique e `commitExecutedCargas` não duplica. Se a mutação 13 (ou a de
   `removingAluno`) não derrubar o fluxo, aceitar como risco baixo.
5. `normalizadores.ts`/`dados-iniciais.ts` não carregam no Node (importam sem extensão). Por isso exercise-notes:126 e
   source-load-removal:104 ficaram N-baixo. Com um hook de resolução (`module.register`) que acrescente `.ts`, virariam P.

## Correções durante a execução

O que mudou de categoria ou de ação ao executar, por área (as tabelas acima são as da classificação).
Além disso, o coordenador recolocou no navegador os botões de voltar (ver `PROVAS.md`, seção final).

### Backup, nuvem, contratos


- **cloud-sync-review** › "o cliente do navegador liga a fila de envio mesmo quando a primeira hidratação falha": P5 cancelado por decisão do coordenador (nada se extrai de `src`). O teste fica como está (O-contrato mantido).
- **rotas** › "depois de restaurar um backup o app volta ao endereço do site…": era "misto, trocar o texto por F4"; agora o teste fica INTEIRO. O coordenador quis que a M18 fosse provada por esse teste, e no Vite local a raiz do site é "/", então o F4 sozinho não pega a M18. O F4 existe mesmo assim e confere o fim da restauração pela tela.
- **rotas** › "botões de voltar não montam o endereço…": como planejado, saíram só os regex; o resto fica.
- **cloud-auth** › "portão de login usa só classes…": virou "portão de login e painel da nuvem não citam a chave secreta" (só a asserção C). A ordem é conferida pelo F1.
- **cloud-upload** › "botão de envio…": virou "painel de envio: frase de confirmação e nenhuma chave secreta" (só C + a constante).
- **backup-restoration** › "fases e pontos de falha…": virou "fases da restauração são explícitas e estáveis" (só o deepEqual). Os pontos de falha viraram 10 testes de módulo (P1): 1 de ordem, 1 de "antes do journal", 6 casos de ida e 2 de rollback.
- **backup-export** › "exportador é somente leitura" (B): reescrito como "exportador é somente leitura e não toca o navegador global", com a armadilha (pedido do coordenador). A negação de `localStorage.clear` na tela fica coberta pelo C de cloud-sync ("o app só grava no localStorage pela porta única"), não como B.
- **backup-verification** › "verificador permanece puro…", **migracao-navegador** › "abertura do app…" e **backup-restoration** › "gate antecede…": a parte de pureza do domínio virou teste com a armadilha ("verificador permanece puro: não toca o navegador global", "migração do navegador não toca o navegador global", "restauração não toca o navegador global nem a rede").
- **data-security-clarity** (10 testes) e **grimorio-d06-registro** (3 testes): arquivos apagados. Os P (senha curta, confirmações) estão em backup-export e backup-restoration; os N-alto estão em `tests/navegador-dados-locais.test.mjs` (F2 e F5).
- **F1, passo 2**: a asserção "só o aluno legado em terra-alunos" virou "o aluno legado está em terra-alunos". O app semeia perfis de teste (`practitioner-test-*`) por conta própria. A prova de que a migração terminou antes de o app ler é a seleção de perfil já mostrar "Aluno Legado E2E" na primeira abertura.
- **F3**: o caso "marca presente, sem journal" saiu. Sem journal a recuperação não abre o IndexedDB, então a tela de espera nunca aparece. Ficam 2 casos: journal novo (restauração pela metade) e journal antigo sem a marca (migração pela metade).
- **F5, consulta**: a aba que abre a consulta é a própria janela (`window.opener = window`). Ela responde à mensagem de pronta com a permissão, como o Calendário faria.
- **Ordem migração → recuperação**: cobertura parcial aceita (decisão 2). O F1 prova que as duas acontecem antes de o app montar. A ordem entre elas fica coberta só no módulo: migracao-navegador › "restauração interrompida no app antigo: o registro é convertido, ganha id novo e a recuperação termina com os nomes novos".
- **F1 (mutação M14)**: a mutação planejada (`gate==="checking"&&false`) derrubava o servidor (500 no SSR). Troquei por "o app monta antes da migração e da recuperação". Na 1ª prova o F1 não pegou, porque o app relê o storage quando a migração grava. Acrescentei ao F1 "com restauração pela metade nada é gravado" (só a marca e o journal no localStorage) e a mutação passou a falhar.
- **F2 (mutação M16c)**: a foto das chaves do navegador era tirada depois da tentativa com 11 caracteres, que já podia gravar, então uma chave nova passava despercebida. A foto foi para antes da 1ª tentativa e a mutação passou a falhar.
- **F3 e F5 (consulta)**: a semente fica valendo nas recargas (`manter`). Sob carga, o servidor de desenvolvimento às vezes devolve "Network connection lost"; o teste recarrega a página até 3 vezes, e sem a semente a recarga perdia o IndexedDB travado ou a aba que abriu a consulta.

### Motor e avaliadores de conquistas

- `achievement-catalog-stage-1-4-1.test.mjs`, os 22 `import` de outros arquivos: **20 removidos e 2 mantidos**. `./xp-progression.cases.mjs` (11 testes) e `./xp-rewards.cases.mjs` (16 testes) não terminam em `.test.mjs`, e o `test:all` (`tests/*.test.mjs`) não os encontra. Só rodam por esse `import`; tirá-los apagaria 27 testes. Os outros 20 são `.test.mjs` e continuam rodando uma vez cada no `test:all`. Nenhum teste do arquivo dependia deles (o arquivo passa sozinho: 62 = 35 próprios + 27 dos `.cases`).
- Guardas de pureza dos módulos (`achievement-engine` › módulos permanecem puros…; `achievement-inventory` › módulo técnico declara chave…; `consecutive-weeks-evaluator` › núcleo não persiste…; `continuous-achievement-evaluator` › núcleo não persiste…; `seasonal-achievement-evaluator` › avaliador não persiste…): **de B para P**. Em Node 26, `localStorage` é `undefined`, não ReferenceError, e `globalThis.localStorage?.…` passaria calado. Para cada um dos 5 módulos, entrou 1 teste que roda o módulo sob `armarNavegador()` (nenhum acesso a localStorage/window/document/fetch) e com dois relógios falsos (2020 e 2035): os resultados têm de ser iguais. Os testes novos estão no fim de cada arquivo: "motor executado…", "inventário executado…", "avaliador semanal executado…", "avaliador contínuo executado…" e "avaliador sazonal executado… não toca o navegador e não depende da data de hoje".
- `achievement-notifications` › integração especial estabelece linha de base antes da mutação e reconcilia depois: **F3 delegado ao G3**. Ele cobre com `tests/navegador-conquistas-reais.test.mjs` › "concessão especial pelo painel dá +3000 XP e notifica só o alvo". A prova por mutação (mutação 13) fica com o G3.
- F1-b, F1-c e F2: não estendi `workout-celebration-flow`. Estão no arquivo novo `tests/navegador-conquistas-mestre.test.mjs`, com 1 Vite e 3 subtestes.
- F1-b: o botão de cancelar da confirmação de treino completo chama-se "Cancelar" (e não "Voltar"). O teste usa `.workout-completion-confirmation button.secondary`.
- `achievement-notifications` › integração preserva ordem: commit, inventário, reconciliação e apresentação: **de O → B para O (ordem não observável)**. A mutação `inventory:after → before` não derrubou nenhum teste. A reconciliação seguinte do controlador cria o mesmo evento pendente; o que o usuário vê e o que fica gravado não mudam. A parte observável ficou coberta pelo subteste novo `navegador-conquistas-mestre` › conquista da conclusão vira aviso pendente gravado, aparece no perfil e é reconhecida uma vez. Esse subteste também cobre "celebração exige confirmação…" (mutações `exitSession` e `eventIds` derrubaram).
- Cobertura citada: troquei `workout-celebration-flow` por `navegador-conquistas-mestre` › conquista da conclusão vira aviso pendente…. O fluxo antigo continua valendo, mas nesta máquina carregada ele falha até sem mutação (espera o teclado do PIN só por 15 s). O subteste novo espera até 120 s e serviu de prova.

### Conquistas especiais, reais e de teste

- **Fluxo C (Mestre olhando a tela do aluno não consome notificação): N-alto → N-baixo / inalcançável.** Na rota `/aluno/...` o papel é sempre `practitioner` (`currentRole = route.accessRole || "practitioner"`), e `/aluno/<id>?papel=guild-master` com sessão de Mestre redireciona para `/entrar/administrador?perfil=...` (sondagem `g3/probe-b1.mjs`). A checagem "só o próprio praticante consome" não tem caminho na interface; não foi escrito teste de navegador.
- **Ordem "notificação depois do inventário" (parte de real › "integração mantém commit…"): B → redundante.** A mutação 1 (`before.inventory`) não derrubou o workout-celebration-flow: o refresh seguinte repara as notificações. A ordem que importa, "inventário lido depois da ativação", é provada por `M1b` (`const after=before;` derruba "uma/duas/três conquistas").
- **Trava de duplo clique:** a guarda `completedTreinoSessions` é uma de quatro camadas (`disabled` do botão, guarda da sessão, idempotência por executionId no módulo, `expectedCompletedCount`). Tirar uma, duas ou três não muda o resultado; só as quatro juntas duplicam (Mdbl-a/c/d passam, Mdbl-e falha). O subteste de navegador prova o resultado; `M2` prova a idempotência no módulo.
- **Sub-teste D concede a um perfil REAL**, não ao Teste Inicial: perfis de teste semeados não têm `role` e `reconcileXpRecompensas` devolve `profile-missing` ("o XP do perfil ainda não pôde ser reconciliado"). Bug registrado como `todo` em test-scenarios-stage-1-4-1 › "perfil de teste semeado recebe o XP de uma conquista especial".
- **Mutação 10 (quarentena):** sozinha em `concessoes-conquistas-especiais.mjs` não derruba nada (redundante com `isEligiblePerfilConquista`); a prova usa também `acesso-perfil-conquistas.mjs`.
- **B1 conta o ciclo (`terra-planos-ciclo`), não o histórico:** o D1 local (`/api/workout-history`) guarda o histórico entre execuções e polui perfis de ID fixo (Teste Inicial). A asserção usa `plan.completed` (2) + "existe entrada nova com data diferente".
- **Mutação 14 no nível do repositório é redundante:** a etapa `prepare` também bloqueia sem confirmação; a prova tira as 3 checagens `confirmed`.
- **Notas de execução:** as rodadas com mutação de navegador usaram Vite novo (`FRESH=1`), porque o HMR depois de editar `src/` devolvia 500/página vazia. `M26` precisou de `null` no lugar do vazio (JSX inválido).

### Telas de conquistas e avatares


- **Contagem**: o total real é **97** `test(...)`, não 98. `master-achievement-library` tem 16 testes (13 E, não 14) e `practitioner-achievement-gallery` tem 9 testes de texto (não 10; são 25 E). Totais corrigidos: E 66, C 2, B 2, N-alto 5, N-baixo 22.
- **team-avatars › "biblioteca e seletores confirmam escolha sem tocar dados antes de confirmar"**, parte `currentRole!=="counselor"&&<HistoricoCargas`: de **N-alto para N-baixo**. Com o papel `counselor`, `student` é `activeAluno = routedAdministrativePerfil`, ou seja o PRÓPRIO perfil da Conselheira (use-app-controller ~141 e ~328). Esconder o histórico de cargas dela mesma não esconde dado de outra pessoa. O fluxo B não confere isso (passo 4 do plano retirado). O que sobrou do teste (só as linhas executadas `can`/`allowedAbaTreinador`) ficou com o nome "acompanhamento continua do Mestre e fechado ao Conselheiro".
- **Dúvida 1** (praticante da counselor-initial): não foi preciso, porque o passo 4 saiu (ver acima). O fluxo B usa a `counselor-initial` dos dados iniciais (`initialPerfisTreinador`) com a sessão semeada.
- **Dúvida 2** (abertura grava o catálogo?): conferido no código. Só `persistCatalogoConquistasChange` (Biblioteca do Mestre, ação explícita) grava `terra-conquistas-catalogo-v1`. `ensureCatalogoConquistas` nem é importado pelo app. A conferência ficou no fluxo A (e a mutação 5 prova que ela pega).
- **Fluxo C, passo 5**: em vez de abrir a aba Professores depois da mudança (trocar de aba re-renderiza e releria o storage de qualquer jeito, o que mascararia a mutação), o teste já abre na aba Professores, grava em outra "aba" (setItem + StorageEvent) e espera o nome novo aparecer sem clicar em nada.
- **Fluxo D e `allowCompletedCycleRepeat`**: ficaram com o G3, por decisão do coordenador (não feito aqui).
- **team-avatars › "biblioteca e seletores…"**, parte do ouvinte `storage` (`event.key===PERFIL_ADMINISTRADOR_STORAGE_KEY||event.key===TREINADORES_STORAGE_KEY`): de **N-alto para N-baixo (redundante)**. A mutação `if(false)` não derrubou o fluxo C, porque os outros 4 ouvintes de `storage` do controlador re-renderizam e `useSyncExternalStore` relê a chave. Além disso, `setValue` de `useStoredJsonState` sempre lê o valor atual do storage antes de gravar, então não há sobrescrita com estado velho. O passo 5 do fluxo C continua (é o comportamento real). Ver provas-G4.md.
- **Robustez do arquivo de navegador**: aquecimento das duas telas em `before`, até 3 tentativas de `startViteApp({ readyTimeoutMs: 150000 })` e reabertura (até 3 vezes) quando o servidor de desenvolvimento devolve a página de erro de SSR ("Error: internal error" ou "Network connection lost"), visto com a máquina sobrecarregada pelos outros grupos.

### Alunos, treinadores, acesso


- **annual-frequency T31** continua N-baixo (apagado); **T38** reduzido à parte executável e renomeado "virada de mês (31/01 → 01/02) não muda os totais do ano".
- **practitioner-registration T28** reduzido à asserção executável e renomeado "rascunho de edição entrega o nascimento no formato do calendário (AAAA-MM-DD)".
- **tracking-alerts T16**: as duas asserções C sobreviveram num teste novo, "test:all e a validação rodam todos os tests/*.test.mjs (o alerta não depende de lista de arquivos)".
- **master-panel-visual.test.mjs** removido inteiro; a parte P (matriz de abas/permissões) foi para o arquivo novo **tests/matriz-permissoes.test.mjs** (matriz completa papel × permissão, abas por papel, recuos de `safeAbaTreinador`, papéis desconhecidos, pureza com a armadilha).
- **P novos:** assisted-practitioner-access "módulo assistido grava só a própria chave de tentativas, sem PIN e sem tocar o navegador"; master-calendar-consultation "parser ignora PIN e papel na URL e só devolve destino e chave".
- **Bug real (todo, não corrigido em src):** `can("constructor", …)` (e outros nomes do `Object.prototype`, ex. `?papel=constructor`) lança TypeError em `controle-acesso.mjs` porque a busca em `ROLE_PERMISSIONS` acha a propriedade herdada. Teste `{ todo }` em matriz-permissoes: "papel com nome de propriedade do Object (?papel=constructor) é recusado sem quebrar".
- **Exclusão do histórico:** o botão só existe no cartão expandido (o primeiro); F1/F2 foram ajustados para isso.
- **F2 troca de perfil:** a rota é lida de `location.search`; a troca usa `/?perfil=<id>` + `popstate` (um pushState só de caminho não é percebido pelo app).
- **Demonstração:** a instalação exige ≥ 3 treinos reais (`demo-workouts-insufficient`); a semente de F4 tem 3.
- **Lacuna DELETE /api/workout-history (decisão 1):** no Vite de teste o DELETE responde ok (D1 local do Worker). F2 prova o visível: o registro some da tela e do `localStorage`, e a chamada DELETE é feita. Que a linha some do D1 não é inspecionado.
- **Demo nunca em produção (decisão 3):** sem cobertura aceita. Só se prova lendo `dist/client`, que exige `build:pages`/`build` (fora do que este grupo pode rodar), e um teste C que dependa de um build pronto falharia em quem não buildou.
- **Mutação 30 (guarda `alunoSavingRef` do cadastro):** equivalente. O ref é ligado e desligado dentro do mesmo `try/finally` síncrono, então um segundo `requestSubmit` no mesmo tique já o encontra livre; com ou sem a guarda o comportamento é o mesmo (um perfil novo, pelo estado da closure). Reclassificada como sem cobertura aceita (código defensivo sem efeito observável).
- **Mutação 26 (guarda da carga):** a carga final no `localStorage` é a mesma com ou sem a guarda (closure antiga); F1 passou a contar as gravações de `terra-exercicios-cargas` no espião (1 com a guarda; 2 sem ela).
- **Mutação B5** na primeira tentativa (`xpTotal=0`) era nula, porque o perfil do teste já tem `xpTotal:0`; refeita com `12345`, e então falhou.
- **Mutação 8 (tela do praticante com autorização inválida):** a primeira rodada não falhou (sem saída guardada para explicar); as duas seguintes falharam no passo da troca de perfil do F2. Acrescentado ao F2 um passo que chega ao estado inválido por outro caminho: o perfil é desativado no meio do modo Mestre e a tela tem que voltar ao PIN.
- **Mutação 22 (ciclos concluídos com `adminAlunos` no lugar de `accessibleAdminAlunos`):** não falhou, porque a tela filtra de novo (`AbaTreinosTreinador` cruza com `prescriptionStudents`). Defesa em dobro, sem efeito visível; aceita sem cobertura.
- **Mutação 1:** o F2 ganhou uma asserção explícita ("PIN errado do Mestre não autoriza o modo assistido"); antes a falha aparecia como TypeError.
- **Tempo do navegador:** tests/navegador-acesso-alunos.test.mjs levou 55 s, 55 s e 55 s em 3 rodadas seguidas (5/5 em cada); não foi preciso dividir.

### Treinos, exercícios, cargas


| arquivo | teste | de → para | por quê |
|---|---|---|---|
| load-history | "Conselheiro não vê histórico de cargas" (l.17), parte do Conselheiro | N-alto → N-baixo | A regra só vale para o perfil assistido do próprio Conselheiro, e quem esconde o bloco é a `section.gr-loads` de fora (AbaPerfilAluno l.117). O `currentRole!=="counselor"` de dentro (l.125) é redundante: a mutação 24 não muda nada que se veja. |
| free-workout-selection | l.102 (ordem gravar → conquistas) | F3 → coberto pelo G3 | Decisão do coordenador: navegador-conquistas-reais › "conclusão com falha de gravação não concede conquista (perfil real e de teste)". A mutação 14 fica com o G3. |
| prescription-draft-guard | l.76, parte "entrar não marca edição" | N-alto → N-baixo | Marcar edição ao entrar é inofensivo: a proteção também exige rascunho diferente do salvo. O F4 confere só que entrar pelo PIN não protege a saída. |
| corrections-13-15 | l.86 (trava de duplo clique na remoção) | N-alto → N-baixo | Em uso real, o botão já fica `disabled` depois do 1º clique. A trava `removingAluno` (mutação 34) só pesaria em 2 cliques no mesmo tique, o que um usuário não faz. O F6 usa 2 cliques em eventos separados. |
| corrections-10-12 / partial-workout-completion | filtro `completedPendingCargas` / l.79 (mutação 13) | N-alto → N-baixo | Apagar `setPendingCargas` não muda o registro: a carga entra pelo `commitExecutedCargas`/memória. Risco baixo aceito (decisão 4). |
| exercise-notes / source-load-removal | l.126 / l.104 | ficam N-baixo | Sem carregador `.ts` (decisão 5). |
| (F2) | escolha do próximo treino | detalhe | Clicar no cartão do ciclo também troca para "Treino de hoje"; o `aria-current` é conferido depois, na aba do perfil. |
| (F4) | mutação 21 (só ciclos) | passo novo | O F4 ganhou "mudar só os ciclos protege a saída", antes de "Limpar sequência". Com o rascunho sujo, "Limpar sequência" chama `window.confirm`, e o teste aceita e confere a pergunta. |
| (F4) | mutação 17 (sem `workoutSnapshots` ao confirmar) | equivalente | O efeito de migração (use-app-controller l.678–680) acrescenta o retrato a todo plano sem `workoutSnapshots`, com a mesma biblioteca. A mutação não muda o que fica gravado. |
| (F6) | mutação 29 (guarda da palavra no handler) | equivalente pela interface | Com "Excluir", o botão está `disabled` (mutação 30, que derruba o F6), e `click()` em botão desabilitado não chama o handler. A guarda do handler é a 2ª barreira. |
| (F1) | mutação 8 | refeita (8b) | A 1ª versão pôs o botão dentro do painel de avatar (só abre ao clicar no avatar). A 8b põe no cabeçalho do painel. |

> **Nota (2026-12-14, lote limpeza-testes):** os arquivos de teste citados aqui foram renomeados para nomes em português. O texto acima ficou como estava na época; o de/para está em `docs/limpeza-testes/MAPA-NOMES-TESTES.md`.
