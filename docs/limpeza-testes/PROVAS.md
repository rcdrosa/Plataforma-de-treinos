# Provas por mutação — limpeza dos testes (14/12/2026)

Para cada teste apagado ou reescrito de risco alto (e alguns de risco baixo), o comportamento foi quebrado de
propósito numa cópia descartável do repositório (`git worktree` por área), o teste que passou a cobrir foi rodado e a
falha real está copiada abaixo. Toda mutação foi desfeita (`git checkout -- src/`) e `git diff --stat -- src` conferido
vazio; nenhum commit desta branch altera `src/`.

Quando uma mutação NÃO derrubou o teste nomeado, a seção diz o que foi feito: ou o teste foi reforçado até pegar
(e a falha nova está registrada), ou a classificação foi revista com o motivo (defesa redundante, ordem não
observável) e o caso entrou na lista "sem cobertura aceita" do relatório.

| Área | Provas | Falharam como esperado | Não falharam (explicadas) |
|---|---|---|---|
| Backup, nuvem, contratos | 33 | 31 + L1 | L2, L3 (risco baixo) |
| Motor e avaliadores de conquistas | 16 | 12 | 1 alto (ordem não observável) + 3 baixo |
| Conquistas especiais, reais e de teste | 30 | 29 (ver seção final da área) | redundantes e baixo risco, listados |
| Telas de conquistas e avatares | 13 + 3 baixo | 12 | 1 alto (ouvinte redundante) + 3 baixo |
| Alunos, treinadores, acesso | 46 | 41 | 5 (equivalentes, redundante, baixo) |
| Treinos, exercícios, cargas | 33 | 25 | 8 (equivalentes, redundantes, baixo) |

As saídas abaixo foram coladas pelas áreas; caminhos de máquina foram trocados por `<cópia>`.


## Provas por mutação — G1 (backup, nuvem, contratos)

Cada mutação foi aplicada na cópia `wt-G1`, o teste nomeado rodou, e `src/` foi desfeito (`git checkout -- src/`; `git diff --stat -- src` vazio depois de cada uma — o script `mutar.cjs` confere). Saída real recortada (sem as linhas de pilha). Os fluxos de navegador rodaram sozinhos com `TERRA_E2E_FLUXO=<F>`.

### backup-export › exportador é somente leitura (B; reescrito com a armadilha)
- **src:** `src/funcionalidades/backup/exportacao-backup.mjs`
- **mutação:** `captureLocalStorage(storage,cryptoApi=globalThis.crypto){auditLocalStorage(storage);` → `…auditLocalStorage(storage);storage.setItem("terra-x","1");`
- **teste que falhou:** backup-export › "captura preserva bytes e não escreve" e › "exportador é somente leitura e não toca o navegador global"

```
status=1
test at tests\backup-export.test.mjs:14:1
✖ captura preserva bytes e não escreve (3.3161ms)
  Error: write forbidden
test at tests\backup-export.test.mjs:35:1
✖ exportador é somente leitura e não toca o navegador global (10.7342ms)
  Error: write forbidden
```

### backup-export › exportador é somente leitura (parte "não toca o navegador")
- **src:** `src/funcionalidades/backup/exportacao-backup.mjs`
- **mutação:** `…auditLocalStorage(storage);` → `…auditLocalStorage(storage);globalThis.localStorage?.getItem("x");`
- **teste que falhou:** backup-export › "exportador é somente leitura e não toca o navegador global"

```
status=1
test at tests\backup-export.test.mjs:35:1
✖ exportador é somente leitura e não toca o navegador global (6.0616ms)
  Error: regra de negócio acessou localStorage
```

### backup-restoration › gate antecede aplicação… (pureza do domínio: localStorage.clear)
- **src:** `src/funcionalidades/backup/restauracao-backup.mjs`
- **mutação:** `export function replaceIncludedLocalStorage(storage,candidate){` → `…{globalThis.localStorage?.clear();`
- **teste que falhou:** backup-restoration › "restauração não toca o navegador global nem a rede"

```
status=1
test at tests\backup-restoration.test.mjs:42:1
✖ restauração não toca o navegador global nem a rede (557.6912ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  + [
  +   'localStorage',
  +   'localStorage'
```

### backup-restoration › gate antecede aplicação… (apagar tudo do storage recebido)
- **src:** `src/funcionalidades/backup/restauracao-backup.mjs`
- **mutação:** `export function replaceIncludedLocalStorage(storage,candidate){` → `…{for(let i=storage.length-1;i>=0;i--)storage.removeItem(storage.key(i));`
- **teste que falhou:** backup-restoration › "substituição integral aplica presentes, remove ausentes e preserva dado externo"

```
status=1
test at tests\backup-restoration.test.mjs:18:1
✖ substituição integral aplica presentes, remove ausentes e preserva dado externo (1.3675ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  null !== 'fora'
    actual: null,
    expected: 'fora',
```

### backup-restoration › gate antecede aplicação… (domínio sem fetch)
- **src:** `src/funcionalidades/backup/restauracao-backup.mjs`
- **mutação:** `export async function executeBackupRestoration(prepared,confirmations,options={}){` → `…{await globalThis.fetch?.("https://exemplo.invalid/").catch(()=>{});`
- **teste que falhou:** backup-restoration › "restauração não toca o navegador global nem a rede"

```
status=1
test at tests\backup-restoration.test.mjs:42:1
✖ restauração não toca o navegador global nem a rede (419.8223ms)
  Error: regra de negócio acessou fetch
```

### backup-verification › verificador permanece puro e interface não verifica na seleção (pureza)
- **src:** `src/funcionalidades/backup/verificacao-backup.mjs`
- **mutação:** `export async function verifyBackupFile(options={}){return(` → `…{try{globalThis.window?.localStorage?.setItem("x","1")}catch{}return(`
- **teste que falhou:** backup-verification › "verificador permanece puro: não toca o navegador global"
- **nota:** o try/catch engole o erro; a armadilha registra o acesso mesmo assim

```
status=1
test at tests\backup-verification.test.mjs:28:1
✖ verificador permanece puro: não toca o navegador global (209.767ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  + [
  +   'window'
  + ]
```

### migracao-navegador › abertura do app… (parte "módulo não usa removeItem")
- **src:** `src/compartilhado/armazenamento/migracao-navegador.mjs`
- **mutação:** `  const antes = lerTudo(storage);` → `  const antes = lerTudo(storage);for (const k of Object.keys(antes)) if (k.startsWith("rpg-terra-")) storage.removeItem(k);`
- **teste que falhou:** migracao-navegador › "migração do navegador: copia cada chave antiga para a nova, não apaga nada e grava a marca por último"

```
status=1
test at tests\migracao-navegador.test.mjs:43:1
✖ migração do navegador: copia cada chave antiga para a nova, não apaga nada e grava a marca por último (119.0788ms)
  Error: migracao-verificacao-falhou:terra-alunos
```

### migracao-navegador › abertura do app… (parte "módulo não usa window.localStorage")
- **src:** `src/compartilhado/armazenamento/migracao-navegador.mjs`
- **mutação:** `  const antes = lerTudo(storage);` → `  const antes = lerTudo(storage);try { globalThis.window?.localStorage; } catch {}`
- **teste que falhou:** migracao-navegador › "migração do navegador não toca o navegador global"

```
status=1
test at tests\migracao-navegador.test.mjs:161:1
✖ migração do navegador não toca o navegador global (207.6409ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  + [
  +   'window'
  + ]
```

### cloud-upload › botão de envio… (parte "confirmação obrigatória")
- **src:** `src/funcionalidades/nuvem/envio-nuvem.mjs`
- **mutação:** `  if (confirmed !== true) return { applied: false, reason: "confirmation-required" };` → `(linha apagada)`
- **teste que falhou:** cloud-upload › "sem a confirmação explícita nada é enviado"

```
status=1
test at tests\cloud-upload.test.mjs:54:1
✖ sem a confirmação explícita nada é enviado (19.3276ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
    {
  +   applied: true,
  +   check: {
```

### data-security-clarity › somente restaurar fica bloqueado… (parte "matchesLive"/estado atual)
- **src:** `src/funcionalidades/backup/restauracao-backup.mjs`
- **mutação:** `if(await stateIdentityHash(current,cryptoApi)!==prepared.currentIdentityHash)failure("current-state-changed");` → `(apagado)`
- **teste que falhou:** backup-restoration › "estado atual alterado invalida preparação antes do journal"

```
status=1
test at tests\backup-restoration.test.mjs:22:1
✖ estado atual alterado invalida preparação antes do journal (662.9708ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
    actual: undefined,
  }
```

### data-security-clarity › somente restaurar fica bloqueado… (parte "rolling-back")
- **src:** `src/funcionalidades/backup/restauracao-backup.mjs`
- **mutação:** `}catch(error){return rollback(registro,context);}}` → `}catch(error){return{status:"rolled-back"};}}`
- **teste que falhou:** backup-restoration › "falha após escrita ativa executa rollback exato sem nova tentativa" e os 6 "falha em … desfaz tudo e volta ao estado exato de antes"

```
status=1
test at tests\backup-restoration.test.mjs:20:1
✖ falha após escrita ativa executa rollback exato sem nova tentativa (521.3821ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
    {
      'foreign-app': 'preservar',
  +   'terra-alunos': '[{"id":"practitioner-test","role":"practitioner","name":"Depois"}]',
```

### cloud-load-guard › withTimeout não chama o temporizador como método… (só a asserção de texto)
- **src:** `src/funcionalidades/nuvem/limite-carga-nuvem.mjs`
- **mutação:** `  const { set, clear } = timers;` → `  const set = (...a) => timers.set(...a), clear = (...a) => timers.clear(...a);`
- **teste que falhou:** cloud-load-guard › mesmo teste (parte que executa)

```
status=1
test at tests\cloud-load-guard.test.mjs:41:1
✖ withTimeout não chama o temporizador como método (no navegador isso dá "Illegal invocation") (1.5826ms)
  TypeError [Error]: Illegal invocation
```

### backup-restoration › fases e pontos de falha são explícitos e estáveis (regex dos pontos → P1)
- **src:** `src/funcionalidades/backup/restauracao-backup.mjs`
- **mutação:** `await inject(options.fault,"after-localstorage");` → `(apagado)`
- **teste que falhou:** backup-restoration › "a restauração passa por todos os pontos de falha, na ordem, e a recuperação pela limpeza final"

```
status=1
test at tests\backup-restoration.test.mjs:34:1
✖ a restauração passa por todos os pontos de falha, na ordem, e a recuperação pela limpeza final (1322.8343ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
    [
      'after-journal',
      'write-indexeddb',
```

### backup-restoration › fases e pontos de falha… (ponto de rollback)
- **src:** `src/funcionalidades/backup/restauracao-backup.mjs`
- **mutação:** `await inject(options.fault,"rollback-localstorage");` → `(apagado)`
- **teste que falhou:** backup-restoration › "falha em rollback-localstorage durante o rollback bloqueia o app e guarda o journal"

```
status=1
test at tests\backup-restoration.test.mjs:37:67
✖ falha em rollback-localstorage durante o rollback bloqueia o app e guarda o journal (444.2536ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  + 'rolled-back'
  - 'blocked'
    actual: 'rolled-back',
```

### data-security-clarity › somente restaurar fica bloqueado… (restorationConfirmationsValid → P2)
- **src:** `src/funcionalidades/backup/restauracao-backup.mjs`
- **mutação:** `if(!prepared||!restorationConfirmationsValid(confirmations))failure("confirmation-required")` → `if(!prepared)failure("confirmation-required")`
- **teste que falhou:** backup-restoration › "executar sem as confirmações completas é recusado e não grava nada"

```
status=1
test at tests\backup-restoration.test.mjs:39:1
✖ executar sem as confirmações completas é recusado e não grava nada (762.0942ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
    actual: undefined,
  }
```

### data-security-clarity › verificação permanece somente leitura… (password-too-short → P3)
- **src:** `src/funcionalidades/backup/exportacao-backup.mjs`
- **mutação:** `password.length<12)throw` → `password.length<8)throw`
- **teste que falhou:** backup-export › "senha do backup: menos de 12 caracteres é recusada; 12 passam; espaços e zeros são preservados"

```
status=1
test at tests\backup-export.test.mjs:37:1
✖ senha do backup: menos de 12 caracteres é recusada; 12 passam; espaços e zeros são preservados (191.8834ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
    actual: undefined,
  }
```

### cloud-load-guard › toda conexão IndexedDB do app fecha quando outra aba pede versão nova (contagem → P4)
- **src:** `src/funcionalidades/backup/restauracao-backup.mjs (createIndexedDbRecoveryStore)`
- **mutação:** `…createObjectStore(RECOVERY_STORE_NAME,{keyPath:"operationId"});};req.onsuccess=()=>resolve(closeOnVersionChange(req.result));` → `…req.onsuccess=()=>resolve(req.result);`
- **teste que falhou:** cloud-load-guard › "toda conexão IndexedDB do app fecha quando outra aba pede versão nova"

```
status=1
test at tests\cloud-load-guard.test.mjs:142:1
✖ toda conexão IndexedDB do app fecha quando outra aba pede versão nova (39.3197ms)
  AssertionError [ERR_ASSERTION]: restauração: banco de recuperação: onversionchange
  + actual - expected
  + 'undefined'
  - 'function'
    actual: 'undefined',
```

### cloud-load-guard › toda conexão IndexedDB… (contagem de onblocked → P4)
- **src:** `src/funcionalidades/backup/exportacao-backup.mjs`
- **mutação:** `onblocked=()=>reject(new BackupExportError("indexeddb-blocked"));` → `(apagado)`
- **teste que falhou:** cloud-load-guard › "toda abertura de IndexedDB do app trata \"blocked\" como erro em vez de esperar para sempre"

```
status=1
test at tests\cloud-load-guard.test.mjs:161:1
✖ toda abertura de IndexedDB do app trata "blocked" como erro em vez de esperar para sempre (4.5932ms)
  AssertionError [ERR_ASSERTION]: backup: coleta de conquistas especiais
    actual: "Cannot set properties of undefined (setting 'onupgradeneeded')",
    expected: /blocked/i,
  }
```

### backup-restoration › gate antecede aplicação… (gate==="blocked") e cloud-auth › portão de login… (ordem)
- **src:** `src/app/page.tsx`
- **mutação:** `if(gate==="blocked")return <main className="restoration-maintenance critical"` → `if(gate==="blocked"&&false)return <main className="restoration-maintenance critical"`
- **teste que falhou:** navegador-dados-locais › F1

```
status=1
test at tests\navegador-dados-locais.test.mjs:74:13
✖ F1: restauração pela metade bloqueia antes de o app montar; chaves antigas são migradas antes de o app ler (90594.9035ms)
  Error: Timed out waiting for (document.body?.innerText||"").includes("RPG TERRA bloqueado")
  em http://127.0.0.1:54771/: Quem está cruzando os Portões da Força?
  Escolha seu perfil para entrar.
  Buscar perfil por nome
  RR
```

### backup-restoration › gate antecede aplicação… (ordem) e migracao-navegador › abertura do app: migração antes…
- **src:** `src/app/page.tsx`
- **mutação:** `void migrarNavegador({storage:appStorage,indexedDB:window.indexedDB}).then(` → `void (setGate("ready"),migrarNavegador({storage:appStorage,indexedDB:window.indexedDB})).then(`
- **teste que falhou:** navegador-dados-locais › F1
- **nota:** a mutação planejada (`if(gate==="checking"&&false)`) derrubava o próprio servidor (o SSR do app sem `window` dá 500 e o Vite nunca fica pronto). Troquei por "o app monta antes da migração/recuperação". Na 1ª tentativa o F1 NÃO pegou: o app relê o storage quando a migração grava. Acrescentei ao F1 "com restauração pela metade nada é gravado" (só a marca e o journal no localStorage) e a mutação passou a falhar (saída abaixo).

```
status=1
test at tests\navegador-dados-locais.test.mjs:74:13
✖ F1: restauração pela metade bloqueia antes de o app montar; chaves antigas são migradas antes de o app ler (2365.749ms)
  AssertionError [ERR_ASSERTION]: com a restauração pela metade nada é gravado (o app não chegou a montar)
  + actual - expected
    [
  +   'terra-alunos',
  +   'terra-biblioteca-treinos',
```

### backup-export › interface restringe acesso e preserva exportação (permissão)
- **src:** `src/funcionalidades/treinadores/componentes/PainelTreinador.tsx`
- **mutação:** `{allowedAbaTreinador(currentRole,"security") && <button aria-current={adminAba === "security"` → `{<button aria-current={adminAba === "security"`
- **teste que falhou:** navegador-dados-locais › F2

```
status=1
test at tests\navegador-dados-locais.test.mjs:91:13
✖ F2: só o Mestre vê o backup; gerar não cria chave, limpa a senha e não a escreve no console (1624.8036ms)
  AssertionError [ERR_ASSERTION]: o treinador não tem a aba Segurança dos dados
  true !== false
    actual: true,
    expected: false,
```

### backup-export › interface restringe acesso… (senha limpa) / data-security-clarity › geração explica senha…
- **src:** `src/funcionalidades/backup/componentes/DataSecurityBackup.tsx`
- **mutação:** `setResult(value);download(value);setPassword("");setConfirmation("");` → `setResult(value);download(value);`
- **teste que falhou:** navegador-dados-locais › F2

```
status=1
test at tests\navegador-dados-locais.test.mjs:91:13
✖ F2: só o Mestre vê o backup; gerar não cria chave, limpa a senha e não a escreve no console (2223.6495ms)
  AssertionError [ERR_ASSERTION]: os campos de senha ficam vazios depois de gerar
  + actual - expected
    [
  +   'senha-e2e-segura-42',
  +   'senha-e2e-segura-42'
```

### data-security-clarity › interface não cria chave persistida nem registra senha (console)
- **src:** `src/funcionalidades/backup/componentes/DataSecurityBackup.tsx`
- **mutação:** `const generate=async()=>{if(busy)return;` → `const generate=async()=>{if(busy)return;console.info("senha do backup",password);`
- **teste que falhou:** navegador-dados-locais › F2

```
status=1
test at tests\navegador-dados-locais.test.mjs:91:13
✖ F2: só o Mestre vê o backup; gerar não cria chave, limpa a senha e não a escreve no console (2453.2464ms)
  AssertionError [ERR_ASSERTION]: a senha não vai para o console
  true !== false
    actual: true,
    expected: false,
```

### data-security-clarity › interface não cria chave persistida nem registra senha (chave nova)
- **src:** `src/funcionalidades/backup/componentes/DataSecurityBackup.tsx`
- **mutação:** `const generate=async()=>{if(busy)return;` → `const generate=async()=>{if(busy)return;sessionStorage.setItem("terra-ultimo-backup",String(Date.now()));`
- **teste que falhou:** navegador-dados-locais › F2
- **nota:** na 1ª tentativa o F2 NÃO pegou: a foto das chaves era tirada depois da tentativa com 11 caracteres, que já gravava. Movi a foto para antes da 1ª tentativa; agora falha (saída abaixo).

```
status=1
test at tests\navegador-dados-locais.test.mjs:91:13
✖ F2: só o Mestre vê o backup; gerar não cria chave, limpa a senha e não a escreve no console (2492.6505ms)
  AssertionError [ERR_ASSERTION]: tentar e gerar o backup não cria nem apaga chave no navegador
  + actual - expected
  + '{"local":["terra-alunos","terra-biblioteca-treinos","terra-demo-alunos-v44","terra-demo-atividades-v44","terra-demo-ciclos-v44","terra-demo-sequencias-v22","terra-exercicios-cargas","terra-exerci…
  - '{"local":["terra-alunos","terra-biblioteca-treinos","terra-demo-alunos-v44","terra-demo-atividades-v44","terra-demo-ciclos-v44","terra-demo-sequencias-v22","terra-exercicios-cargas","terra-exerci…
    actual: '{"local":["terra-alunos","terra-biblioteca-treinos","terra-demo-alunos-v44","terra-demo-atividades-v44","terra-demo-ciclos-v44","terra-demo-sequencias-v22","terra-exercicios-cargas","terr…
```

### cloud-load-guard › portão: as três telas de carga oferecem saída depois de 12 s…
- **src:** `src/app/page.tsx`
- **mutação:** `onLocal={pendingRestoration||pendingMigration?undefined:()=>setGate("ready")}` → `onLocal={()=>setGate("ready")}`
- **teste que falhou:** navegador-dados-locais › F3

```
status=1
test at tests\navegador-dados-locais.test.mjs:118:13
✖ F3: com restauração ou migração pela metade, "Está demorando" não oferece abrir com os dados deste computador (12965.5517ms)
  AssertionError [ERR_ASSERTION]: restauração pela metade: não oferece abrir no meio
  true !== false
    actual: true,
    expected: false,
```

### (mantido) rotas › depois de restaurar um backup o app volta ao endereço do site…
- **src:** `src/funcionalidades/backup/componentes/DataSecurityBackup.tsx`
- **mutação:** `if(outcome.status==="committed")location.assign(escreverRota({}, baseDoSite()));` → `if(outcome.status==="committed")location.assign("/");`
- **teste que falhou:** rotas › "depois de restaurar um backup o app volta ao endereço do site, não à raiz do domínio…" (teste mantido inteiro, decisão do coordenador)

```
status=1
test at tests\rotas.test.mjs:96:1
✖ depois de restaurar um backup o app volta ao endereço do site, não à raiz do domínio (no Pages, / fica fora do app) (5.0453ms)
  AssertionError [ERR_ASSERTION]: restauração concluída não pode ir para "/"
    actual: '"use client";\r\n/* eslint-disable @typescript-eslint/no-explicit-any,react-hooks/exhaustive-deps -- candidato opaco e origem de foco estável durante o diálogo */\r\nimport {useEffect,use…
    expected: /location\.assign\(\s*["'`]\/["'`]/,
  }
```

### rotas › depois de restaurar… (o fluxo pela tela)
- **src:** `src/funcionalidades/backup/componentes/DataSecurityBackup.tsx`
- **mutação:** `if(outcome.status==="committed")location.assign(escreverRota({}, baseDoSite()));` → `…location.assign(escreverRota({}, baseDoSite())+"treinador");`
- **teste que falhou:** navegador-dados-locais › F4

```
status=1
test at tests\navegador-dados-locais.test.mjs:136:13
  AssertionError [ERR_ASSERTION]: volta à raiz do site (no Pages, /Plataforma-de-treinos/)
  '/treinador' !== '/'
    actual: '/treinador',
    expected: '/',
```

### grimorio-d06-registro › D-06: o Registro do praticante só recebe a ação de excluir no modo Mestre assistido
- **src:** `src/funcionalidades/alunos/componentes/TelaAluno.tsx`
- **mutação:** `onDelete={assistidoAccessActive ? (entry,button)=>{` → `onDelete={true ? (entry,button)=>{`
- **teste que falhou:** navegador-dados-locais › F5

```
status=1
test at tests\navegador-dados-locais.test.mjs:168:13
✖ F5: D-06 — o aluno não exclui registro; o Mestre assistido exclui; a consulta do Mestre é só leitura (1679.6004ms)
  AssertionError [ERR_ASSERTION]: o aluno não exclui registro
  true !== false
    actual: true,
    expected: false,
```

### grimorio-d06-registro › D-06: a janela de exclusão continua montada…
- **src:** `src/app/page.tsx`
- **mutação:** `<HistoricoDeleteModal ctx={ctx} />` → `(apagado)`
- **teste que falhou:** navegador-dados-locais › F5

```
status=1
test at tests\navegador-dados-locais.test.mjs:168:13
✖ F5: D-06 — o aluno não exclui registro; o Mestre assistido exclui; a consulta do Mestre é só leitura (32806.7307ms)
  Error: Timed out waiting for document.querySelector('.history-delete-modal')!==null
  em http://127.0.0.1:54529/aluno/practitioner-d06-e2e: Encerrar sessão
  Modo Mestre no perfil de Aluno D06 E2E
  As ações seguem as mesmas permissões do perfil acessado.
  Sair do modo Mestre
```

### grimorio-d06-registro › D-06: a consulta somente leitura do Mestre continua igual e sem excluir
- **src:** `src/funcionalidades/acompanhamento/componentes/AdministradorReadOnlyConsulta.tsx`
- **mutação:** `<h2>{registro.letter} · {registro.workoutName}</h2>` → `…</h2><button type="button">Excluir registro</button>`
- **teste que falhou:** navegador-dados-locais › F5

```
status=1
test at tests\navegador-dados-locais.test.mjs:168:13
✖ F5: D-06 — o aluno não exclui registro; o Mestre assistido exclui; a consulta do Mestre é só leitura (3400.1031ms)
  AssertionError [ERR_ASSERTION]: a consulta não exclui
  true !== false
    actual: true,
    expected: false,
FIM
```

### page-title › layout.tsx define o título e a descrição do RPG TERRA (B)
- **src:** `src/app/layout.tsx`
- **mutação:** `title: "RPG TERRA",` → `title: "RPG TERRA X",`
- **teste que falhou:** page-title › "o index.html gerado pelo build tem o título e a descrição certos" (depois de `npm.cmd run build` com a mutação; rebuild sem ela: passa)

```

test at tests\page-title.test.mjs:18:1
✖ o index.html gerado pelo build tem o título e a descrição certos (112.0245ms)
  AssertionError [ERR_ASSERTION]: build do Cloudflare: título da aba deve ser "RPG TERRA"
    actual: false,
    expected: true,
  }
```

### data-security-clarity › tutorial apresenta Gerar, Verificar e Restaurar na ordem operacional (N-baixo)
- **src:** `src/funcionalidades/backup/componentes/DataSecurityBackup.tsx`
- **mutação:** `<li><strong>1. Gerar</strong>` → `<li><strong>2. Gerar</strong>`
- **teste que continua passando (risco baixo aceito):** nenhum (backup-restoration roda e passa)

```
status=0
status=0
ℹ pass 28
ℹ fail 0
```

### data-security-clarity › layout evita estouro e refluí para uma coluna… (N-baixo)
- **src:** `src/app/globals.css`
- **mutação:** `.data-security-card{min-width:0` → `.data-security-card{min-width:auto`
- **teste que continua passando (risco baixo aceito):** nenhum (backup-restoration roda e passa)

```
status=0
status=0
ℹ pass 28
ℹ fail 0
```


## Provas por mutação: G2 (motor e avaliadores de conquistas)

Tudo foi feito na cópia `wt-G2`, com o script `g2/provas.sh` (aplica a mutação, roda o teste, faz `git checkout -- src/`). Depois de cada prova, `git diff --stat -- src` ficou vazio (o script imprime `0`). As saídas completas estão em `lt/g2/provas-log/<id>.txt`.

A máquina estava carregada (outras cópias rodando Chrome e Vite ao mesmo tempo). Por isso algumas rodadas de navegador falharam por tempo de carga (`Timed out waiting for .keypad`, `Vite did not start`). Essas rodadas foram descartadas e repetidas; abaixo só entram falhas na asserção certa. O `workout-celebration-flow` existente falhou até SEM mutação nessa carga (`provas-log/base-celebracao.txt`: pass 1, fail 4, todas por `.keypad`, que espera só 15 s). Por isso as provas m7–m9 foram feitas contra o subteste novo "conquista da conclusão vira aviso pendente gravado…", que espera até 120 s.

### achievement-engine › módulos permanecem puros, sem persistência, concessão real, React ou relógio (apagado; relógio)
- Arquivo: `src/funcionalidades/gamificacao/motor-conquistas.mjs`
- Mutação: `const evaluation = civilDay(evaluationDate);` → `const evaluation = civilDay(evaluationDate ?? new Date().toISOString().slice(0,10));`
- Falhou: `achievement-engine` › data de avaliação inválida não usa relógio nem cria estado técnico (pass 21, fail 1)
```
✖ data de avaliação inválida não usa relógio nem cria estado técnico (8.9762ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + 'evaluated'
  - 'disabled'
```

### achievement-engine › módulos permanecem puros… (apagado; navegador) → P "motor executado não toca o navegador e não depende da data de hoje"
- Arquivo: `src/funcionalidades/gamificacao/motor-conquistas.mjs`
- Mutação: `const evaluation = civilDay(evaluationDate);` → `try{globalThis.localStorage?.getItem?.("x")}catch{/* engolido */}const evaluation = civilDay(evaluationDate);`. Em Node 26 sem a armadilha isso passa calado.
- Falhou: `achievement-engine` › motor executado não toca o navegador e não depende da data de hoje (pass 21, fail 1)
```
✖ motor executado não toca o navegador e não depende da data de hoje (268.3047ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + [
  +   'localStorage',
  +   'localStorage'
```

### consecutive-weeks-evaluator › núcleo não persiste, concede, usa relógio implícito, React ou UI (apagado) → P "avaliador semanal executado…"
- Arquivo: `src/funcionalidades/gamificacao/avaliador-semanas-consecutivas.mjs`
- Mutação: `const evaluation=civilDay(evaluationDate);` → `const evaluation=civilDay(new Date().toISOString().slice(0,10));`
- Falharam 27 de 33, entre eles os testes nomeados: ignora treino anterior à ativação e posterior à avaliação; avaliador semanal executado não toca o navegador e não depende da data de hoje
```
✖ ativação e avaliação inválidas são diagnosticadas (15.754ms)
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
    assert.ok(codes(badEvaluation).includes("evaluation_date_invalid"))
✖ avaliador semanal executado não toca o navegador e não depende da data de hoje (19802.573ms)
ℹ pass 6
ℹ fail 27
```

### seasonal-achievement-evaluator › avaliador não persiste, concede, usa relógio implícito, React ou UI (apagado) → P "avaliador sazonal executado…"
- Arquivo: `src/funcionalidades/gamificacao/avaliador-conquistas-temporada.mjs`
- Mutação: `const evaluation=civilDay(evaluationDate);` → `const evaluation=civilDay(new Date().toISOString().slice(0,10));`
- Falharam 9 de 40, entre eles: ignora conclusões anteriores à ativação e posteriores à avaliação; avaliador sazonal executado não toca o navegador e não depende da data de hoje
```
✖ datas de ativação e avaliação inválidas são diagnosticadas (7.6642ms)
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
    assert.ok(codes(evaluate([],"x")).includes("evaluation_date_invalid"))
✖ avaliador sazonal executado não toca o navegador e não depende da data de hoje (526.773ms)
ℹ pass 31
ℹ fail 9
```

### continuous-achievement-evaluator › núcleo não persiste, concede, importa React ou altera interface (apagado) → P "avaliador contínuo executado…"
- Arquivo: `src/funcionalidades/gamificacao/avaliador-conquistas-continuas.mjs`
- Mutação: `if(!catalogo?.evaluatorActivationDate)return{state:CONTINUOUS` → `try{globalThis.localStorage?.getItem?.("x")}catch{/* engolido */}if(!catalogo?.evaluatorActivationDate)return{state:CONTINUOUS`
- Falhou: `continuous-achievement-evaluator` › avaliador contínuo executado não toca o navegador e não depende da data de hoje (pass 43, fail 1)
```
✖ avaliador contínuo executado não toca o navegador e não depende da data de hoje (1.8826ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + [
  +   'localStorage',
  +   'localStorage',
```

### achievement-inventory › módulo técnico declara chave mas não acessa armazenamento ou relógio (apagado) → P "inventário executado…"
- Arquivo: `src/funcionalidades/gamificacao/inventario-conquistas.mjs`
- Mutação (em `createEmptyInventarioConquistas`): `schemaVersion: INVENTARIO_CONQUISTAS_SCHEMA_VERSION,` → `schemaVersion: INVENTARIO_CONQUISTAS_SCHEMA_VERSION, updatedAt: new Date().toISOString(),`
- Falharam 3 de 14: documento vazio possui schema explícito e nenhum instante implícito; incorporação é idempotente e não duplica o mesmo candidato; inventário executado não toca o navegador e não depende da data de hoje
```
✖ documento vazio possui schema explícito e nenhum instante implícito (6.968ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    {
      firstEarnedAt: null,
      items: [],
✖ inventário executado não toca o navegador e não depende da data de hoje (1.5389ms)
```

### consecutive-weeks › sistema antigo, catálogo e telas permanecem isolados; continuous › sistema legado e ativação oficial permanecem isolados (apagados; ativação nula)
- Arquivo: `src/funcionalidades/gamificacao/catalogo-conquistas.mjs`
- Mutação: `  evaluatorActivationDate: null,` → `  evaluatorActivationDate: "2026-01-01",`
- Falharam: `achievement-emblems` › catálogo conserva ativação nula e Treinos Concluídos 250/500 sem duplicação; `achievement-engine` › ativação nula desabilita motor, candidatos e inventários (pass 32, fail 2)
```
✖ catálogo conserva ativação nula e Treinos Concluídos 250/500 sem duplicação (1.3749ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + '2026-01-01'
  - null
✖ ativação nula desabilita motor, candidatos e inventários (23.0246ms)
```

### coffee-tea-achievements › confirmacao final oferece cancelamento, checkboxes e retorno atual (apagado) → navegador F1-b
- Arquivo: `src/funcionalidades/alunos/componentes/AbaTreinoAluno.tsx`
- Mutação: `setHadCafe(false); setHadCha(false); setShowConclusaoTreinoConfirmation(true);` → `setShowConclusaoTreinoConfirmation(true);`
- Falhou: `navegador-conquistas-mestre` › Café e Chá marcados e cancelados não entram no treino concluído
```
✖ Café e Chá marcados e cancelados não entram no treino concluído (7723.7527ms)
  AssertionError [ERR_ASSERTION]: ao reabrir, Café e Chá voltam desmarcados
    actual: [ true, true ],
    expected: [ false, false ],
```

### achievement-catalog-stage-1-4-1 › persistência nova permanece isolada e usa somente o catálogo atual (regex apagada, chave mantida) → navegador F1-c
- Arquivo: `src/app/hooks/use-app-controller.tsx` (conclusão do treino)
- Mutação: `const catalogo=(()=>{const read=readCatalogoConquistasForBiblioteca(appStorage);return read.compatible?read.catalog:INITIAL_CATALOGO_CONQUISTAS;})();` → `const catalogo=INITIAL_CATALOGO_CONQUISTAS;`. A regex antiga NÃO pegaria esta mutação, porque sobram outras 5 chamadas.
- Falhou: `navegador-conquistas-mestre` › a conclusão do treino usa o catálogo de conquistas salvo, não o inicial
```
✖ a conclusão do treino usa o catálogo de conquistas salvo, não o inicial (2466.2947ms)
  AssertionError [ERR_ASSERTION]: o nome vem do catálogo salvo pelo Mestre
    actual: 'Café',
    expected: /Café E2E Salvo/,
```

### achievement-family-exercises › Família de conquista começa recolhida e preserva seleção ao fechar (apagado) → navegador F2
- Arquivo: `src/funcionalidades/treinadores/componentes/AbaExerciciosTreinador.tsx`
- Mutação: `onChange={ids=>setNewExercicio({...newExercicio,achievementFamilyIds:ids})}` → `onChange={()=>{}}`
- Falhou: `navegador-conquistas-mestre` › Família de conquista marcada no cadastro e na edição fica gravada no exercício (os outros 3 subtestes passaram)
```
✖ Família de conquista marcada no cadastro e na edição fica gravada no exercício (11880.6058ms)
  AssertionError [ERR_ASSERTION]: fechar não perde a seleção
  + 'Família de conquista'
  - 'Família de conquista — 1 selecionada'
```

### achievement-notifications › celebração exige confirmação; notificações gerais ainda podem ser adiadas (apagado): saída só depois de confirmar
- Arquivo: `src/app/hooks/use-app-controller.tsx` (`confirmCelebracaoConquistaTreino`)
- Mutação: `    setConclusaoPhase("summary");\n    exitSession();\n  }` → `    setConclusaoPhase("summary");\n  }`
- Falhou: `navegador-conquistas-mestre` › conquista da conclusão vira aviso pendente gravado, aparece no perfil e é reconhecida uma vez (os outros 3 subtestes passaram)
```
✖ conquista da conclusão vira aviso pendente gravado, aparece no perfil e é reconhecida uma vez (62364.7043ms)
  Error: Timed out waiting for document.querySelector('.select-screen')!==null
ℹ pass 3
ℹ fail 2
```

### achievement-notifications › celebração exige confirmação… (apagado): reconhecimento gravado
- Arquivo: `src/app/hooks/use-app-controller.tsx`
- Mutação: `eventIds:presentedItems.map(item=>item.eventId)` → `eventIds:[]`
- Falhou: `navegador-conquistas-mestre` › conquista da conclusão vira aviso pendente gravado, aparece no perfil e é reconhecida uma vez (os outros 3 passaram)
```
✖ conquista da conclusão vira aviso pendente gravado, aparece no perfil e é reconhecida uma vez (33568.6331ms)
  Error: Timed out waiting for document.querySelector('.achievement-notification-dialog')===null
ℹ pass 3
ℹ fail 2
```

### achievement-notifications › integração preserva ordem: commit, inventário, reconciliação e apresentação (apagado): mutação NÃO derrubou
- Arquivo: `src/app/hooks/use-app-controller.tsx` (conclusão)
- Mutação: `reconcileNotificacoesConquista({storage:appStorage,profile:perfilConquista,inventory:after.inventory,specialDefinitions` → `…inventory:before.inventory,specialDefinitions`
- Resultado: os 5 testes passaram (`provas-log/m7.txt`: pass 5, fail 0).
- Reclassificação (de O → B para O, ordem não observável): mesmo reconciliando com o inventário de ANTES, o evento é criado pela reconciliação seguinte do controlador (a que roda ao montar a fila do perfil). O subteste novo confere o que o usuário e os dados mostram: celebração antes do Hall, 1 aviso `pending` gravado em `terra-conquistas-notificacoes-v1` logo depois do Hall, aviso reaparece no perfil, reconhecimento gravado, não reaparece. Tudo continuou certo com a mutação. A ordem textual que o teste apagado conferia não é contrato observável. O contrato real ("evento só depois de o item estar no inventário") é executado em `achievement-notifications` › nova conquista automática só vira evento após constar no inventário.

### achievement-notifications › integração especial estabelece linha de base antes da mutação e reconcilia depois (apagado)
- Coberto pelo G3: `tests/navegador-conquistas-reais.test.mjs` › "concessão especial pelo painel dá +3000 XP e notifica só o alvo". A prova de mutação (em `BibliotecaConquistasEspecial.tsx`, apagar `initializeNotificacaoConquistaBaseline({...});` dentro de `notificacaoAwareConcessao`) fica com o G3.

### Risco baixo (aceitos sem cobertura; os testes passaram com a mutação)
- `src/funcionalidades/gamificacao/componentes/EmblemaConquista.tsx`: `loading={priority?"eager":"lazy"}` → `loading="eager"`. `achievement-emblems`: pass 12, fail 0.
- `src/app/globals.css`: `.achievement-family-choice summary{…line-height:1.4;text-transform:uppercase}` → sem `text-transform:uppercase`. `achievement-family-exercises`: pass 32, fail 0.
- `src/funcionalidades/gamificacao/componentes/NotificacaoConquistaDialog.tsx`: `event.key==="Escape"&&!conclusaoXp&&!busy` → `event.key==="Escape"&&!busy`. `achievement-notifications`: pass 24, fail 0. Efeito: Esc fecha a celebração, os eventos continuam `pending` e reaparecem no perfil, sem perda de dado.

## Provas por mutação — G3 (conquistas especiais, reais, de teste; conclusão de treino)

Feitas na cópia `wt-G3` (branch `lt-G3`) com `g3/prova.sh`: aplica a mutação em `src/`, roda o teste de comportamento, faz `git checkout -- src` e confere `git diff --stat -- src` vazio (todas as rodadas abaixo terminaram com `diff=[]`). Saída: TAP real do `node --test` (`g3/prova-<id>.txt`).
Testes de navegador: `tests/navegador-conquistas-reais.test.mjs` (subteste escolhido por `TERRA_SUBTESTE`).

### repeated › "interface usa identidade de sessão…" (parte B: idempotência por executionId no módulo)
- prova: `M2` · arquivo de src: `src/funcionalidades/treinos/operacoes-treino.mjs`
- mutação: `if (existingEntries.some(entry => entry.id === id)) {` → `if (false) {`
- teste que falhou: repeated-test-workout-completion › "mesma sessão continua idempotente apesar do plano já avançado"
```
not ok 3 - mesma sessão continua idempotente apesar do plano já avançado
  error: |-
    Expected values to be strictly equal:
    true !== false
  code: 'ERR_ASSERTION'
```

### repeated › "interface usa identidade de sessão…" (parte B: limite do ciclo no módulo)
- prova: `M3` · arquivo de src: `src/funcionalidades/treinos/operacoes-treino.mjs`
- mutação: `if (plan.completed.length >= plan.totalCycles * plan.workoutIds.length && allowCompletedCicloRepeat !== true) {` → `if (false) {`
- teste que falhou: repeated-test-workout-completion › "perfil real continua impedido de ultrapassar o total canônico do ciclo"
```
not ok 11 - perfil real continua impedido de ultrapassar o total canônico do ciclo
  error: |-
    Expected values to be strictly equal:
    true !== false
  code: 'ERR_ASSERTION'
```

### repeated › "interface usa identidade de sessão…" (parte B: exceção dos perfis de teste)
- prova: `M4` · arquivo de src: `src/funcionalidades/treinos/operacoes-treino.mjs`
- mutação: `… && allowCompletedCicloRepeat !== true) {` → `if (plan.completed.length >= plan.totalCycles * plan.workoutIds.length) {`
- teste que falhou: repeated-test-workout-completion › "Teste Inicial conclui duas sessões do mesmo treino no mesmo dia" (e mais 3)
```
not ok 1 - Teste Inicial conclui duas sessões do mesmo treino no mesmo dia
  error: |-
    Expected values to be strictly equal:
    false !== true
  code: 'ERR_ASSERTION'
```

### testpers › "persistência integra após o commit…" (parte B: conclusão sem blocos)
- prova: `M5` · arquivo de src: `src/funcionalidades/treinos/operacoes-treino.mjs`
- mutação: `if (Array.isArray(completedBlocoIds) && conclusaoBloco.completedBlockIds.length === 0) {` → `if (false) {`
- teste que falhou: partial-workout-completion › "zero blocos não grava XP, frequência, ciclo, histórico, café ou chá"
```
not ok 5 - zero blocos não grava XP, frequência, ciclo, histórico, café ou chá
  error: |-
    Expected values to be strictly equal:
    true !== false
  code: 'ERR_ASSERTION'
```

### repeated › "interface usa identidade de sessão…" (parte P: expectedCompletedCount, teste novo)
- prova: `M16` · arquivo de src: `src/funcionalidades/treinos/operacoes-treino.mjs`
- mutação: `if (Number.isInteger(expectedCompletedCount) && expectedCompletedCount !== plan.completed.length) {` → `if (false) {`
- teste que falhou: repeated-test-workout-completion › "conclusão com contagem esperada divergente do ciclo é recusada como treino desatualizado" (novo)
```
not ok 12 - conclusão com contagem esperada divergente do ciclo é recusada como treino desatualizado
  error: |-
    Expected values to be strictly equal:
    true !== false
  code: 'ERR_ASSERTION'
```

### testpers › "persistência integra após o commit…" (parte B: adaptador de teste não grava notificação)
- prova: `M6` · arquivo de src: `src/funcionalidades/gamificacao/persistencia-conquistas-teste.mjs`
- mutação: `  if (!isAuthorizedTestPerfilConquista(profile)) return …` → `storage?.setItem?.("terra-conquistas-notificacoes-v1","{}");if (!isAuthorizedTestPerfilConquista(profile)) return …`
- teste que falhou: test-achievement-persistence › "catálogo, histórico, XP e ranking não são escritos pelo adaptador" (e o novo "adaptador de teste não toca navegador, rede nem notificações…")
```
not ok 13 - catálogo, histórico, XP e ranking não são escritos pelo adaptador
  error: |-
    Expected values to be strictly deep-equal:
    + actual - expected
    + Set(3) {
    - Set(2) {
```

### special › "UI exige autorização composta…" (parte B: aba de conquistas só do Mestre)
- prova: `M7` · arquivo de src: `src/app/controle-acesso.mjs`
- mutação: `counselor: new Set(["trainer:open", "workouts:manage",` → `counselor: new Set(["trainer:open", "achievements:manage", "workouts:manage",`
- teste que falhou: master-achievement-library › "somente a permissão real do Mestre expõe e administra a Biblioteca"
```
not ok 1 - somente a permissão real do Mestre expõe e administra a Biblioteca
  error: |-
    Expected values to be strictly equal:
    true !== false
  code: 'ERR_ASSERTION'
```

### special › "UI exige autorização composta…" (parte B: PIN/painel exigidos no repositório)
- prova: `M8` · arquivo de src: `src/funcionalidades/gamificacao/conquistas-especiais.mjs`
- mutação: `&&access.authenticated===true&&access.panelAuthorized===true;` → `&&access.authenticated===true;`
- teste que falhou: special-achievements › "acesso exige simultaneamente papel, permissão, autenticação e painel autorizado"
```
not ok 1 - acesso exige simultaneamente papel, permissão, autenticação e painel autorizado
  error: |-
    Expected values to be strictly equal:
    true !== false
  code: 'ERR_ASSERTION'
```

### special › "UI exige autorização composta…" (parte B: disabled={busy} contra criação dupla)
- prova: `M9` · arquivo de src: `src/funcionalidades/gamificacao/conquistas-especiais.mjs`
- mutação: `if(duplicateExists(registros,fields.value))return{applied:false,reason:"duplicate"};` → `(apagado)`
- teste que falhou: special-achievements › "duas criações simultâneas equivalentes geram no máximo um registro"
```
not ok 18 - duas criações simultâneas equivalentes geram no máximo um registro
  error: |-
    Expected values to be strictly equal:
    2 !== 1
  code: 'ERR_ASSERTION'
```

### grants › "UI lista somente perfis controlados…" (parte B: quarentena fora da lista)
- prova: `M10` · arquivo de src: `src/funcionalidades/gamificacao/acesso-perfil-conquistas.mjs + concessoes-conquistas-especiais.mjs`
- mutação: `&& profile.quarantined !== true (acesso) e &&profile.quarantined!==true (concessões)` → `(apagados os dois; só o de concessões não derruba nada: é redundante com isEligiblePerfilConquista)`
- teste que falhou: real-achievement-activation › "lote especial aceita reais e controlados, exclui quarentena e bloqueia duplicação"
```
not ok 15 - lote especial aceita reais e controlados, exclui quarentena e bloqueia duplicação
  error: |-
    Expected values to be strictly deep-equal:
    + actual - expected
    + Set(3) {
    +   'practitioner-quarantine',
```

### grants › "banco evolui sem duplicar PNG…" (P1: índice único)
- prova: `M11` · arquivo de src: `src/funcionalidades/gamificacao/conquistas-especiais.mjs`
- mutação: `concessoes.createIndex("achievementPractitioner",[…],{unique:true});` → `…{unique:false});`
- teste que falhou: special-achievement-grants › "banco evolui sem duplicar PNG e usa store e índice composto de concessões"
```
not ok 18 - banco evolui sem duplicar PNG e usa store e índice composto de concessões
  error: |-
    Expected values to be strictly deep-equal:
    + actual - expected
    ... Skipped lines
      [
```

### grants › "banco evolui sem duplicar PNG…" (P1: upgrade não recria definitions)
- prova: `M12` · arquivo de src: `src/funcionalidades/gamificacao/conquistas-especiais.mjs`
- mutação: `if(!db.objectStoreNames.contains(CONQUISTA_ESPECIAL_STORE_NAME))db.createObjectStore(` → `db.createObjectStore(`
- teste que falhou: special-achievement-grants › "banco evolui sem duplicar PNG e usa store e índice composto de concessões"
```
not ok 18 - banco evolui sem duplicar PNG e usa store e índice composto de concessões
  error: |-
    Expected values to be strictly equal:
    false !== true
  code: 'ERR_ASSERTION'
```

### grants › "banco evolui sem duplicar PNG…" (P1: lote numa transação só)
- prova: `M12b` · arquivo de src: `src/funcionalidades/gamificacao/conquistas-especiais.mjs`
- mutação: `transaction=db.transaction([…],"readwrite"),definitionsStore` → `…,_extra=db.transaction(CONCESSAO_CONQUISTA_ESPECIAL_STORE_NAME,"readwrite"),definitionsStore`
- teste que falhou: special-achievement-grants › "banco evolui sem duplicar PNG e usa store e índice composto de concessões"
```
not ok 18 - banco evolui sem duplicar PNG e usa store e índice composto de concessões
  error: |-
    lote inteiro numa única transação
    2 !== 1
  code: 'ERR_ASSERTION'
```

### grants › "concessões preservam inventários…" (P2: armadilha do navegador)
- prova: `M13` · arquivo de src: `src/funcionalidades/gamificacao/concessoes-conquistas-especiais.mjs`
- mutação: `const concessaoBatch=async options=>{` → `const concessaoBatch=async options=>{try{globalThis.localStorage?.getItem("terra-alunos");}catch{}`
- teste que falhou: special-achievement-grants › "concessões rodam sem tocar localStorage, sessionStorage, window, document ou rede" (novo)
```
not ok 21 - concessões rodam sem tocar localStorage, sessionStorage, window, document ou rede
  error: |-
    Expected values to be strictly deep-equal:
    + actual - expected
    + [
    +   'localStorage',
```

### special › "persistência usa banco…" e "domínio especial não toca…" (P2)
- prova: `M13b` · arquivo de src: `src/funcionalidades/gamificacao/conquistas-especiais.mjs`
- mutação: `const create=async options=>{` → `const create=async options=>{try{globalThis.sessionStorage?.setItem("x","1");}catch{}`
- teste que falhou: special-achievements › "persistência usa banco e store IndexedDB exclusivos e nunca localStorage" (reescrito)
```
not ok 9 - persistência usa banco e store IndexedDB exclusivos e nunca localStorage
  error: |-
    Expected values to be strictly deep-equal:
    + actual - expected
    + [
    +   'sessionStorage'
```

### grants › "UI lista somente perfis controlados, confirma ações…" (P3: confirmação)
- prova: `M14` · arquivo de src: `src/funcionalidades/gamificacao/concessoes-conquistas-especiais.mjs`
- mutação: `if(!confirmed)return{applied:false,reason:"confirmation-required"}; (3x)` → `(apagados)`
- teste que falhou: special-achievement-grants › "concessão, correção e revogação exigem confirmação explícita sem escrever" (novo)
```
not ok 20 - concessão, correção e revogação exigem confirmação explícita sem escrever
  error: |-
    Expected values to be strictly equal:
    + actual - expected
    + undefined
    - 'confirmation-required'
```

### real › "legado, ranking, Café e Chá permanecem isolados" (P4)
- prova: `M15` · arquivo de src: `src/funcionalidades/gamificacao/persistencia-conquistas-reais.mjs`
- mutação: `…now=()=>new Date().toISOString()}=input;` → `…}=input;storage?.setItem?.("terra-alunos","[]");`
- teste que falhou: real-achievement-activation › "adaptador real grava só ativação e inventário, sem tocar navegador, rede, XP, ranking ou histórico" (novo)
```
not ok 16 - adaptador real grava só ativação e inventário, sem tocar navegador, rede, XP, ranking ou histórico
  error: |-
    Expected values to be strictly deep-equal:
    + actual - expected
      [
    +   'terra-alunos',
```

### testpers › "persistência integra após o commit…" (P4: rede)
- prova: `M15b` · arquivo de src: `src/funcionalidades/gamificacao/persistencia-conquistas-teste.mjs`
- mutação: `  if (!isAuthorizedTestPerfilConquista(profile)) return …` → `try{void globalThis.fetch;}catch{}if (!isAuthorizedTestPerfilConquista(profile)) return …`
- teste que falhou: test-achievement-persistence › "adaptador de teste não toca navegador, rede nem notificações e repetição não regrava" (novo)
```
not ok 21 - adaptador de teste não toca navegador, rede nem notificações e repetição não regrava
  error: |-
    Expected values to be strictly deep-equal:
    + actual - expected
    + [
    +   'fetch',
```

### real › "integração mantém commit…" e repeated › "interface usa…" (N-alto: allowCompletedCycleRepeat na tela)
- prova: `M17` · arquivo de src: `src/app/hooks/use-app-controller.tsx`
- mutação: `allowCompletedCycleRepeat:isAuthorizedTestPerfilConquista(perfilConquista),` → `allowCompletedCycleRepeat:true,`
- teste que falhou: navegador-conquistas-reais › "perfil real não passa do total do ciclo" (a tela concluiu o treino: "QUEST CONCLUÍDA")
```
    not ok 1 - perfil real não passa do total do ciclo
      error: |-
        Timed out waiting for document.body.innerText.includes("Este ciclo já foi concluído.")
        em http://127.0.0.1:5391/aluno/practitioner-e2e-23676-1797213614065-3kvcdi: Encerrar sessão
        QUEST CONCLUÍDA
```

### idem (ramo do perfil de teste)
- prova: `M18` · arquivo de src: `src/app/hooks/use-app-controller.tsx`
- mutação: `allowCompletedCycleRepeat:isAuthorizedTestPerfilConquista(perfilConquista),` → `allowCompletedCycleRepeat:false,`
- teste que falhou: navegador-conquistas-reais › "perfil de teste conclui além do ciclo e usa a persistência de teste"
```
    not ok 6 - perfil de teste conclui além do ciclo e usa a persistência de teste
      error: "Timed out waiting for document.querySelector('.complete-screen')!==null"
      code: 'ERR_TEST_FAILURE'
      stack: |-
        Object.waitFor (<cópia>/tests/helpers/browser.mjs:142:193)
        async TestContext.<anonymous> (<cópia>/tests/navegador-conquistas-reais.test.mjs:197:7)
        async Test.run (node:internal/test_runner/test:1454:7)
```

### testpers › "persistência integra após o commit…" (N-alto: completionResult: result no ramo de teste)
- prova: `M19` · arquivo de src: `src/app/hooks/use-app-controller.tsx`
- mutação: `completionResult: result, (1ª ocorrência, ramo processTestConclusaoConquista)` → `completionResult: null,`
- teste que falhou: navegador-conquistas-reais › "perfil de teste conclui além do ciclo e usa a persistência de teste" (ativação de teste ausente)
```
    not ok 6 - perfil de teste conclui além do ciclo e usa a persistência de teste
      error: |-
        Expected values to be strictly deep-equal:
        + actual - expected
        + undefined
        - [
```

### real › "integração mantém commit antes de ativação…", testpers › "persistência integra após o commit…" e free-workout-selection:102 (G6) — ordem gravar → avaliar conquistas
- prova: `M20` · arquivo de src: `src/app/hooks/use-app-controller.tsx`
- mutação: `commitConclusaoTreino(appStorage, result, nextHistoricoCargas); antes do try das conquistas` → `a mesma linha movida para depois de "} catch { /* conclusão principal já confirmada; … */ }" (conquistas avaliadas ANTES de gravar)`
- teste que falhou: navegador-conquistas-reais › "conclusão com falha de gravação não concede conquista (perfil real e de teste)"
```
    not ok 2 - conclusão com falha de gravação não concede conquista (perfil real e de teste)
      error: |-
        E2E practitioner-e2e-6480-1797214086268-muh6y4: ativação gravada apesar da falha
        + actual - expected
        + '{"schemaVersion":1,"activations":[{"schemaVersion":1,"practitionerId":"practitioner-e2e-6480-1797214086268-muh6y4","activationCivilDate":"2026-12-13","activationWorkoutEntryId":"completion-
        - null
```

### repeated › "interface usa identidade de sessão…" (N-alto: expectedCompletedCount na tela)
- prova: `M21` · arquivo de src: `src/app/hooks/use-app-controller.tsx`
- mutação: `expectedCompletedCount:cicloAluno.completed.length,` → `(linha apagada)`
- teste que falhou: navegador-conquistas-reais › "outra aba avançou o ciclo: conclusão recusada sem gravar" (a tela concluiu: "QUEST CONCLUÍDA")
```
    not ok 3 - outra aba avançou o ciclo: conclusão recusada sem gravar
      error: |-
        Timed out waiting for document.body.innerText.includes("A prescrição avançou em outra aba")
        em http://127.0.0.1:5391/aluno/practitioner-e2e-28456-1797214099196-61ckhq: Encerrar sessão
        QUEST CONCLUÍDA
```

### real › "integração mantém commit…" (N-alto: hidratação na abertura)
- prova: `M22` · arquivo de src: `src/app/hooks/use-app-controller.tsx`
- mutação: `      hydrateRealConquistaPersistence({` → `      false && hydrateRealConquistaPersistence({`
- teste que falhou: navegador-conquistas-reais › "abertura do app recupera inventário a partir da ativação gravada"
```
    not ok 5 - abertura do app recupera inventário a partir da ativação gravada
      error: `Timed out waiting for (JSON.parse(localStorage.getItem('terra-conquistas-inventario-v1')||'null')?.inventories||[]).some(item=>item.practitionerId==="practitioner-e2e-5904-1797214130916-
      code: 'ERR_TEST_FAILURE'
      stack: |-
        Object.waitFor (<cópia>/tests/helpers/browser.mjs:142:193)
        async TestContext.<anonymous> (<cópia>/tests/navegador-conquistas-reais.test.mjs:173:7)
        async Test.run (node:internal/test_runner/test:1454:7)
```

### grants › "concessões preservam inventários…" (N-alto: notificação da concessão)
- prova: `M24` · arquivo de src: `src/funcionalidades/gamificacao/componentes/BibliotecaConquistasEspecial.tsx`
- mutação: `reconcileNotificacoesConquista({storage:appStorage,profile,inventory:inventario.inventory,specialDefinitions:fresh.definitions,specialGrants:fresh.grants});` → `(apagado)`
- teste que falhou: navegador-conquistas-reais › "concessão especial pelo painel dá +3000 XP e notifica só o alvo" (0 notificações pendentes para o alvo)
```
    not ok 1 - concessão especial pelo painel dá +3000 XP e notifica só o alvo
      error: |-
        []
        0 !== 1
      code: 'ERR_ASSERTION'
```

### idem (XP da concessão)
- prova: `M25` · arquivo de src: `src/funcionalidades/gamificacao/componentes/BibliotecaConquistasEspecial.tsx`
- mutação: `sources:{special:fresh.grants.filter(` → `sources:{special:concessoes.filter(`
- teste que falhou: navegador-conquistas-reais › "concessão especial pelo painel dá +3000 XP e notifica só o alvo"
```
    not ok 1 - concessão especial pelo painel dá +3000 XP e notifica só o alvo
      error: |-
        alvo ganha o XP da conquista especial
        0 !== 3000
      code: 'ERR_ASSERTION'
```

### real › "integração mantém commit…" (parte B: inventário lido DEPOIS da ativação)
- prova: `M1b` · arquivo de src: `src/app/hooks/use-app-controller.tsx`
- mutação: `const after=readAutomaticInventarioConquistas(appStorage,perfilConquista);` → `const after=before;`
- teste que falhou: workout-celebration-flow › "fluxo real: XP, celebração, Hall e notificações do perfil" (subtestes uma/duas/três conquistas)
```
    not ok 2 - uma conquista
      error: |-
        The input did not match the regular expression /2.400/. Input:
        '+59 XPRecompensa: +900 XPTreino concluído: +900 XPNível 2400 / 2.000 XP'
      code: 'ERR_ASSERTION'
```

### repeated › "interface usa identidade de sessão e trava o callback…" (trava de duplo clique; teste novo pedido pelo G4)
- prova: `Mdbl-e` · arquivo de src: `ConclusaoTreinoConfirmationModal.tsx + operacoes-treino.mjs + use-app-controller.tsx`
- mutação: `disabled={conclusaoTreinoSubmitting} · if (existingEntries.some(…)) { · expectedCompletedCount:… · if (completedTreinoSessions.current.has(executionId)) return;` → `disabled={false} · if (false) { · (apagada) · (apagada) — as QUATRO camadas juntas`
- teste que falhou: navegador-conquistas-reais › "confirmar a conclusão duas vezes (dois cliques rápidos) não duplica histórico nem XP"
```
    not ok 4 - confirmar a conclusão duas vezes (dois cliques rápidos) não duplica histórico nem XP
      error: |-
        Expected values to be strictly equal:
        2 !== 1
      code: 'ERR_ASSERTION'
```

### scenarios › "Hall inclui selo e sementes sem criar ambiente separado" (selo do perfil de teste, baixo risco)
- prova: `M26` · arquivo de src: `src/app/telas/TelaSelecaoPerfil.tsx`
- mutação: `<span className="test-profile-badge">Perfil de teste</span>` → `null`
- teste que falhou: navegador-conquistas-reais › "perfil de teste conclui além do ciclo e usa a persistência de teste" (espera pelos 2 selos)
```
    not ok 6 - perfil de teste conclui além do ciclo e usa a persistência de teste
      error: |-
        Timed out waiting for document.querySelectorAll('.test-profile-badge').length===2
        em http://127.0.0.1:65279/: Quem está cruzando os Portões da Força?
        Escolha seu perfil para entrar.
```

### Provas que NÃO derrubaram nenhum teste (e o que foi feito)
- `M1` — `src/app/hooks/use-app-controller.tsx`: reconciliar notificações com `before.inventory` em vez de `after.inventory` (inverter "notificação depois do inventário"). Resultado: workout-celebration-flow `# pass 5 # fail 0`. O refresh posterior da tela repara as notificações, então essa ordem não é observável; reclassificada como redundante. No lugar, `M1b` (inventário lido antes da ativação: `const after=before;`) derruba a celebração (acima).
- `M10` sozinho — `concessoes-conquistas-especiais.mjs`: apagar `&&profile.quarantined!==true` não derrubou nada (redundante com `isEligiblePerfilConquista`). Com a mesma linha também apagada em `acesso-perfil-conquistas.mjs` falham 2 testes (prova `M10` acima).
- `Mdbl-a` (só a guarda `completedTreinoSessions`), `Mdbl-c` (+ `disabled={conclusaoTreinoSubmitting}`), `Mdbl-d` (+ idempotência por executionId no módulo): o subteste do duplo clique passou nas três (`# pass 3 # fail 0`). Só `Mdbl-e`, que tira também `expectedCompletedCount`, faz o 2º clique gravar ("2 !== 1", acima). São quatro camadas independentes; o teste prova o resultado que o usuário vê, e o módulo prova a idempotência por executionId (`M2`).
- `M27` (baixo risco) — CSS do layout especial `repeat(3, …)` → `repeat(2, …)`: `# pass 42 # fail 0`. Aceito: aparência, N-baixo.
- `M28` (baixo risco) — `URL.revokeObjectURL(...)` removido: `# pass 42 # fail 0`. Aceito: vazamento de memória de pré-visualização, N-baixo.
- `M26`: a primeira tentativa (substituir por vazio) gerou JSX inválido e o Vite não subia; refeita com `null`. A 1ª rodada com `null` caiu antes, na espera de `.select-screen` (Vite frio); a 2ª caiu na asserção certa (acima). O mesmo subteste sem mutação passou (`g3/base-M26.txt`).

## Provas por mutação — G4 (telas de conquistas, emblemas e avatares)

Cópia `wt-G4`, branch `lt-G4`. Cada mutação foi aplicada com `scratchpad/lt/g4-mutar.mjs` (troca exata de UMA
ocorrência) e desfeita com `git checkout -- src/`. Depois de cada uma, `git diff --stat -- src` saiu vazio.
Saídas completas em `scratchpad/lt/provas-G4-saida/m<N>.txt`.

### Risco alto (B / P / N-alto)

### legacy-achievements-cleanup › "limpeza não acessa sessionStorage nem IndexedDB e usa somente removeItem" (B, apagado)
- src: `src/funcionalidades/gamificacao/limpeza-conquistas-legadas.mjs`
- mutação: `    storage.removeItem(LEGACY_CONQUISTAS_STORAGE_KEY);` → `    storage.getItem(LEGACY_CONQUISTAS_STORAGE_KEY); storage.removeItem(LEGACY_CONQUISTAS_STORAGE_KEY);`
- falhou: legacy-achievements-cleanup › "remove exatamente a chave legada sem ler, interpretar, escrever ou limpar tudo" (e "ausência da chave e chamadas repetidas…")
```
✖ remove exatamente a chave legada sem ler, interpretar, escrever ou limpar tudo (3.5273ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
    actual: { removed: false, reason: 'storage-access-failed' },
    expected: { removed: true },
```

### legacy-achievements-visual-removal › "novo sistema continua desativado, isolado e sem inventário visual" (B, apagado)
- src: `src/funcionalidades/gamificacao/catalogo-conquistas.mjs`
- mutação: `  evaluatorActivationDate: null,` → `  evaluatorActivationDate: "2026-01-01",`
- falharam: master-achievement-library › "persistência escreve somente o catálogo em alteração válida e evita no-op"; practitioner-achievement-gallery › "abertura ativa é somente leitura e não altera catálogo, histórico ou inventário"
```
✖ persistência escreve somente o catálogo em alteração válida e evita no-op (2.4305ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
    actual: false,
    expected: true,
✖ abertura ativa é somente leitura e não altera catálogo, histórico ou inventário (19.9548ms)
  + '2026-01-01'
  - null
```

### practitioner-achievement-gallery › "UI usa emblemas oficiais de forma responsiva e continua sem ações de escrita" (parte "adaptador não escreve", B, apagado)
- src: `src/funcionalidades/gamificacao/galeria-conquistas.mjs`
- mutação: `specialAchievements: conquistasEspeciais } = {}) {` → `specialAchievements: conquistasEspeciais } = {}) { storage?.setItem?.("x","y");`
- falhou: practitioner-achievement-gallery › "abertura ativa é somente leitura e não altera catálogo, histórico ou inventário" (e mais 5 testes do arquivo)
```
✖ abertura ativa é somente leitura e não altera catálogo, histórico ou inventário (11.6055ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  + [
  +   [
  +     'x',
  +     'y'
```

### master-achievement-library › "integração exige autenticação do Mestre e não oferece acesso forjado" (parte do papel, P, reescrito)
- src: `src/funcionalidades/gamificacao/biblioteca-conquistas.mjs`
- mutação: apagar `  if (!canManageBibliotecaConquistas(role)) return {applied:false,reason:"forbidden",catalog: catalogo};`
- falhou: master-achievement-library › "papel que não é o Mestre não altera nem grava o catálogo, em nenhuma ação" (novo)
```
✖ papel que não é o Mestre não altera nem grava o catálogo, em nenhuma ação (1.2095ms)
  AssertionError [ERR_ASSERTION]: counselor edit
    actual: true,
    expected: false,
```

### legacy-achievements-cleanup › "aplicação executa a limpeza no cliente sem criar interface ou marcador" (N-alto, virou navegador)
- src: `src/app/hooks/use-app-controller.tsx`
- mutação: `    removeLegacyConquistas(appStorage);` → `    // removeLegacyConquistas(appStorage);`
- falhou: navegador-conquistas-telas › "abertura apaga a chave antiga de conquistas, preserva o resto e não grava o catálogo"
```
✖ abertura apaga a chave antiga de conquistas, preserva o resto e não grava o catálogo (32367.9349ms)
✖ failing tests:
  Error: Timed out waiting for localStorage.getItem("rpg-terra-achievements")===null
```

### master-achievement-library › "integração exige autenticação do Mestre e não oferece acesso forjado" (parte `ensureCatalogoConquistas` ausente na abertura, N-alto, virou navegador)
- src: `src/app/hooks/use-app-controller.tsx`
- mutação: `import { INITIAL_CATALOGO_CONQUISTAS } from` → `import { ensureCatalogoConquistas, INITIAL_CATALOGO_CONQUISTAS } from` e `    removeLegacyConquistas(appStorage);` → `    removeLegacyConquistas(appStorage); ensureCatalogoConquistas(appStorage);`
- falhou: navegador-conquistas-telas › "abertura apaga a chave antiga de conquistas, preserva o resto e não grava o catálogo"
```
✖ abertura apaga a chave antiga de conquistas, preserva o resto e não grava o catálogo (18094.9021ms)
  AssertionError [ERR_ASSERTION]: abrir o app não grava o catálogo de conquistas
  + actual - expected
    actual: '{"schemaVersion":1,"evaluatorActivationDate":null,"definitions":[{"status":"active",…
    expected: null,
```

### master-achievement-library › "integração exige autenticação do Mestre e não oferece acesso forjado" (botão da aba Conquistas, N-alto, virou navegador)
- src: `src/funcionalidades/treinadores/componentes/PainelTreinador.tsx`
- mutação: `{allowedAbaTreinador(currentRole,"achievements") && <button` → `{true && <button`
- falhou: navegador-conquistas-telas › "Conselheiro não vê as abas Conquistas e Avatares; o Mestre vê"
```
✖ Conselheiro não vê as abas Conquistas e Avatares; o Mestre vê (18533.7928ms)
  AssertionError [ERR_ASSERTION]: conquistas: abas vistas Treinos 6,Conquistas 18
    actual: true,
    expected: false,
```

### avatar-catalog › "interface usa catálogo, filtros, ampliação e proteção administrativa" (botão da aba Avatares, N-alto, virou navegador)
- src: `src/funcionalidades/treinadores/componentes/PainelTreinador.tsx`
- mutação: `{allowedAbaTreinador(currentRole,"avatars") && <button` → `{true && <button`
- falhou: navegador-conquistas-telas › "Conselheiro não vê as abas Conquistas e Avatares; o Mestre vê"
```
✖ Conselheiro não vê as abas Conquistas e Avatares; o Mestre vê (57463.0428ms)
  AssertionError [ERR_ASSERTION]: conquistas: abas vistas Treinos 6,Avatares 135
    actual: true,
    expected: false,
```

### team-avatars › "biblioteca e seletores confirmam escolha sem tocar dados antes de confirmar" (gravar só depois de confirmar, N-alto, virou navegador)
- src: `src/funcionalidades/gamificacao/componentes/EquipeAvatarSelector.tsx`
- mutação: `opener.current=event.currentTarget;setPendingId(item.id);` → `opener.current=event.currentTarget;onConfirm(item.path,item.id);`
- falhou: navegador-conquistas-telas › "avatar do Mestre só grava ao confirmar e mudança de outra aba aparece na tela"
```
✖ avatar do Mestre só grava ao confirmar e mudança de outra aba aparece na tela (17722.7937ms)
  AssertionError [ERR_ASSERTION]: escolher (sem confirmar) não grava
  + actual - expected
    actual: '{"version":1,"avatarId":"master-rr"}',
```

### team-avatars › mesmo teste (ouvinte `storage` das chaves do Mestre e dos treinadores): a mutação NÃO derrubou o teste
- src: `src/app/hooks/use-app-controller.tsx` (linha ~135)
- mutação: `if(event.key===PERFIL_ADMINISTRADOR_STORAGE_KEY||event.key===TREINADORES_STORAGE_KEY)emitStoredState(event.key);` → `if(false)emitStoredState(event.key);`
- resultado: `✔ avatar do Mestre só grava ao confirmar e mudança de outra aba aparece na tela (19751.3075ms)`, ou seja PASSOU.
- por quê: o controlador tem mais 4 ouvintes de `storage` (linhas ~650, ~773, ~803 e ~906: treinos, ciclos, substituições, registro) que mudam estado a cada evento. O controlador re-renderiza, e `useSyncExternalStore` relê `terra-treinadores-v1`. A linha mutada é redundante na prática: o comportamento ("outra aba ou a nuvem mudou os treinadores e a tela mostra") continua garantido e é o que o passo 5 do fluxo C confere. **Reclassificado**: essa linha é defesa redundante, risco baixo, sem teste próprio (anotado em `inv-G4.md`). O passo 5 do fluxo C fica, porque protege o comportamento real (inclusive a mudança vinda da nuvem, que o `cliente-sincronizacao.ts` avisa como evento `storage`).

### Risco baixo (nada deve falhar: prova de que a perda foi aceita)

Três mutações aplicadas JUNTAS. Rodaram os 7 arquivos do G4 (6 de módulo + o de navegador): `ℹ tests 72`, `ℹ pass 72`, `ℹ fail 0`.
- `src/funcionalidades/gamificacao/componentes/GaleriaConquistasAlunos.tsx`: `function GaleriaCardView({card}:{card:GaleriaCard}) { const [open,setOpen]=useState(false)` → `…useState(true)` (era practitioner-achievement-gallery › "todos os cartões nascem recolhidos e busca ou filtros não abrem o primeiro resultado")
- `src/funcionalidades/gamificacao/componentes/AlunoEarnedEmblemas.tsx`: `Nenhum emblema conquistado ainda.` → `Sem emblemas.` (era practitioner-earned-emblems › "estado vazio é discreto e Café ou Chá não são materializados pelo componente")
- `src/funcionalidades/gamificacao/componentes/AvatarBiblioteca.tsx`: `Nenhum avatar encontrado` → `Sem avatares` (era avatar-catalog › "interface usa catálogo, filtros, ampliação e proteção administrativa", parte dos rótulos)

### Defesa extra aceita (dúvida 3)
A guarda interna do render em `PainelTreinador.tsx` (~98: `adminAba === "achievements" && currentRole === "guild-master" && treinadorAuthorized && can(…)`; ~109: idem para `avatars`) repete o que `safeAbaTreinador` já faz, e isso é executado em master-achievement-library › "somente a permissão real do Mestre expõe e administra a Biblioteca". Não foi provada por mutação: a aba já cai em Treinos antes dela. O coordenador aceitou como defesa extra.

### Não feito aqui (com o G3, por decisão do coordenador)
- `completedTreinoSessions.current.has(executionId)` (controlador ~1396) → fluxo D (duplo clique na conclusão).
- `allowCompletedCycleRepeat:isAuthorizedTestPerfilConquista(perfilConquista)` (controlador ~1434).

### Tempos do arquivo de navegador (3 rodadas seguidas, isolado, sem mutação)
- Versão final (com nova tentativa de subir o Vite): rodada 1: 194 s; rodada 2: 23 s; rodada 3: 38 s. Todas 3/3 passando. Depois, os 7 arquivos juntos: `ℹ tests 72`, `ℹ pass 72`, `ℹ fail 0`.
- Versão anterior (sem a nova tentativa): 34 s, 118 s e 23 s, também 3/3.
- Antes do ajuste de robustez houve rodadas que falharam com a máquina sobrecarregada (outros grupos rodando Vite e Chrome ao mesmo tempo, 49 processos de Chrome). Os erros foram "Vite did not start" e páginas do servidor com "Error: internal error" ou "Error: Network connection lost" (GET / 500 no log do Vite). O ajuste: aquecimento em `before`, até 3 tentativas de subir o Vite (150 s cada) e até 3 aberturas quando o servidor devolve a página de erro. Nenhuma conferência foi afrouxada.

## Provas por mutação — G5 (alunos, treinadores, acesso/PIN, acompanhamento)

Cada mutação foi aplicada no `src/` da cópia wt-G5, o teste citado rodou (navegador: com um Vite novo subido pelo próprio teste), e depois `git checkout -- src`; `git diff --stat -- src` ficou vazio em todas.

### navegador-acesso-alunos › F1 (carga: envio duplo) (mutação 26)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `    if (!executionCargaSubmissionAllowed(cargaDraft, validateCargaExercicioNumber(cargaDraft), cargaSubmissionRef.current)) return;⏎` → `(linha removida)`
- Teste: tests/navegador-acesso-alunos.test.mjs › F1 — … carga grava uma vez
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 22 s
- Observação: Pedida pelo coordenador. Primeira rodada: o F1 só olhava a carga final, que é igual com ou sem a guarda (closure antiga); fortalecido para contar as gravações de terra-exercicios-cargas no espião.
```
✖ F1 — Hall abre o praticante pelo ID; sozinho ele não edita prescrição nem apaga histórico; carga grava uma vez (17962.0512ms)
  AssertionError [ERR_ASSERTION]: o segundo envio no mesmo instante é barrado (uma gravação, não duas)
    actual: 2,
    expected: 1,
```

### navegador-acesso-alunos › F4 (cadastro: envio duplo) (mutação 30)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `    if (alunoSavingRef.current) return;⏎    alunoSavingRef.current = true;` → `    alunoSavingRef.current = true;`
- Teste: tests/navegador-acesso-alunos.test.mjs › F4 — …
- Resultado: NÃO FALHOU; diff de src vazio depois: sim; 34 s
- Observação: Pedida pelo coordenador. NÃO FALHOU: mutação EQUIVALENTE. Em addAluno o ref é ligado e desligado no mesmo try/finally síncrono, então o 2º requestSubmit já o encontra livre; com ou sem a guarda o resultado é o mesmo (1 perfil novo). Reclassificada como sem cobertura aceita.
```
(sem falhas: ℹ fail 0)
```

### F2 (PIN do Mestre) (mutação 1)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `if(isPerfilPinValid(candidate,guildMasterProfile.pin)){` → `if(true){`
- Teste: tests/navegador-acesso-alunos.test.mjs › F2 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 25 s
- Observação: Primeira rodada caiu por TypeError (a caixa sumiu porque o PIN errado autorizou); asserção explícita acrescentada e repetida.
```
✖ F2 — modo Mestre assistido: PIN do Mestre, prescrição protegida, exclusão em duas etapas, troca de perfil e saída (20422.3081ms)
  AssertionError [ERR_ASSERTION]: PIN errado do Mestre não autoriza o modo assistido
    actual: true,
    expected: false,
```

### F1 (PIN mascarado) (mutação 2)
- Arquivo: src/compartilhado/ui/PinFields.tsx
- Mutação: `type="password" inputMode="numeric"` → `type="text" inputMode="numeric"`
- Teste: tests/navegador-acesso-alunos.test.mjs › F1 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 22 s
```
✖ F1 — Hall abre o praticante pelo ID; sozinho ele não edita prescrição nem apaga histórico; carga grava uma vez (17245.976ms)
  AssertionError [ERR_ASSERTION]: PIN mascarado nos dois campos
  + actual - expected
  +   'PIN do perfil:text,text,text,text',
  +   'PIN do Mestre:text,text,text,text'
  -   'PIN do perfil:password,password,password,password',
  -   'PIN do Mestre:password,password,password,password'
    actual: [ 'PIN do perfil:text,text,text,text', 'PIN do Mestre:text,text,text,text' ],
```

### F2 (entrada assistida existe sem teclado) (mutação 3)
- Arquivo: src/app/telas/PinTela.tsx
- Mutação: `{assistidoTargetPerfil&&currentRole!=="guild-master"&&<section className="assisted-master-entry"` → `{false&&<section className="assisted-master-entry"`
- Teste: tests/navegador-acesso-alunos.test.mjs › F2 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 383 s
- Observação: A tela de entrada não aparece; o teste espera e estoura o tempo (sem a caixa não há como seguir).
```
✖ F2 — modo Mestre assistido: PIN do Mestre, prescrição protegida, exclusão em duas etapas, troca de perfil e saída (254924.0548ms)
```

### F2 (4º número envia sozinho) (mutação 4)
- Arquivo: src/compartilhado/ui/PinFields.tsx
- Mutação: `if(next.length===4)onSubmit(next);` → `if(false)onSubmit(next);`
- Teste: tests/navegador-acesso-alunos.test.mjs › F2 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 56 s
```
✖ F2 — modo Mestre assistido: PIN do Mestre, prescrição protegida, exclusão em duas etapas, troca de perfil e saída (46366.0256ms)
  Error: Timed out waiting for document.querySelector('.assisted-master-entry').innerText.includes('Não foi possível autorizar o acesso.')
```

### F2 (erro genérico, sem dica de PIN) (mutação 5)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `"Não foi possível autorizar o acesso."` → `"PIN incorreto: o primeiro dígito correto é 0."`
- Teste: tests/navegador-acesso-alunos.test.mjs › F2 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 183 s
```
✖ F2 — modo Mestre assistido: PIN do Mestre, prescrição protegida, exclusão em duas etapas, troca de perfil e saída (178986.0782ms)
  Error: Timed out waiting for document.querySelector('.assisted-master-entry').innerText.includes('Não foi possível autorizar o acesso.')
```

### F1 (URL do praticante abre no PIN) (mutação 6)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `route.practitioner || route.accessRole ? "pin" : "select"` → `route.practitioner || route.accessRole ? "workout" : "select"`
- Teste: tests/navegador-acesso-alunos.test.mjs › F1 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 567 s
```
✖ F1 — Hall abre o praticante pelo ID; sozinho ele não edita prescrição nem apaga histórico; carga grava uma vez (117660.1374ms)
  Error: servidor local respondeu erro
  em http://127.0.0.1:64716/aluno/pa-f1-8r4mxmnhlsv: Error: Network connection lost.
```

### F2 (sair do modo Mestre limpa a autorização) (mutação 7)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `    setAssistidoAccess(null);⏎    setAdministradorPin("");` → `    setAdministradorPin("");`
- Teste: tests/navegador-acesso-alunos.test.mjs › F2 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 34 s
```
✖ F2 — modo Mestre assistido: PIN do Mestre, prescrição protegida, exclusão em duas etapas, troca de perfil e saída (29515.0299ms)
  AssertionError [ERR_ASSERTION]: sair limpa o modo
    actual: true,
    expected: false,
```

### F2 (troca de perfil / autorização inválida volta ao PIN) (mutação 8)
- Arquivo: src/app/page.tsx
- Mutação: `{tela === "workout" && !assistidoAccessInvalid && <TelaAluno` → `{tela === "workout" && <TelaAluno`
- Mutação: `(tela === "pin"||assistidoAccessInvalid) &&` → `tela === "pin" &&`
- Teste: tests/navegador-acesso-alunos.test.mjs › F2 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 43 s
- Observação: Primeira rodada NÃO FALHOU (sem saída guardada); as duas seguintes falharam no passo da troca de perfil. Passo novo acrescentado ao F2: perfil desativado no meio do modo Mestre volta ao PIN.
```
✖ F2 — modo Mestre assistido: PIN do Mestre, prescrição protegida, exclusão em duas etapas, troca de perfil e saída (38160.8279ms)
  Error: Timed out waiting for document.querySelector('.pin-screen')!==null
```

### matriz-permissoes (praticante ganha trainer:open) (mutação 9)
- Arquivo: src/app/controle-acesso.mjs
- Mutação: `practitioner: new Set(["profile:view", "workout:complete"])` → `practitioner: new Set(["profile:view", "workout:complete", "trainer:open"])`
- Teste: tests/matriz-permissoes.test.mjs
- Resultado: FALHOU (esperado); diff de src vazio depois: sim
```
✖ cada papel tem exatamente as permissões combinadas, nem uma a mais (2.6372ms)
  AssertionError [ERR_ASSERTION]: practitioner
  + actual - expected
  +   'trainer:open',
    actual: [ 'profile:view', 'trainer:open', 'workout:complete' ],
    expected: [ 'profile:view', 'workout:complete' ],
✖ can() responde a matriz inteira papel × permissão (0.589ms)
  AssertionError [ERR_ASSERTION]: practitioner × trainer:open
```

### matriz-permissoes (conselheiro ganha tracking:view) (mutação 9b)
- Arquivo: src/app/controle-acesso.mjs
- Mutação: `"history:view", "loads:view"]` → `"history:view", "loads:view", "tracking:view"]`
- Teste: tests/matriz-permissoes.test.mjs
- Resultado: FALHOU (esperado); diff de src vazio depois: sim
```
✖ cada papel tem exatamente as permissões combinadas, nem uma a mais (1.8454ms)
  AssertionError [ERR_ASSERTION]: counselor
  + actual - expected
  +   'tracking:view',
    actual: [ 'attendance:manage', 'history:view', 'loads:view', 'tracking:view', 'trainer:open', 'workouts:manage' ],
    expected: [ 'attendance:manage', 'history:view', 'loads:view', 'trainer:open', 'workouts:manage' ],
✖ can() responde a matriz inteira papel × permissão (0.2501ms)
  AssertionError [ERR_ASSERTION]: counselor × tracking:view
```

### F2 (treino no modo Mestre sem autoria) (mutação 10)
- Arquivo: src/funcionalidades/treinos/operacoes-treino.mjs
- Mutação: `prescriptionAssignedAt: plan.assignedAt,` → `prescriptionAssignedAt: plan.assignedAt, completedBy: "guild-master",`
- Teste: tests/navegador-acesso-alunos.test.mjs › F2 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 24 s
```
✖ F2 — modo Mestre assistido: PIN do Mestre, prescrição protegida, exclusão em duas etapas, troca de perfil e saída (19524.9997ms)
  AssertionError [ERR_ASSERTION]: completedBy
    actual: true,
    expected: false,
```

### assisted-practitioner-access › módulo assistido grava só a própria chave de tentativas (mutação 11)
- Arquivo: src/funcionalidades/alunos/acesso-assistido-perfil.mjs
- Mutação: `storage?.setItem?.(ADMINISTRADOR_ASSISTIDO_ATTEMPT_KEY,JSON.stringify(next));` → `storage?.setItem?.(ADMINISTRADOR_ASSISTIDO_ATTEMPT_KEY,JSON.stringify(next));storage?.setItem?.("terra-historico-treinos","{}");`
- Teste: tests/assisted-practitioner-access.test.mjs
- Resultado: FALHOU (esperado); diff de src vazio depois: sim
```
✖ módulo assistido grava só a própria chave de tentativas, sem PIN e sem tocar o navegador (2.8589ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  +   'terra-historico-treinos'
    actual: [ 'terra:tentativas-acesso-assistido-v1', 'terra-historico-treinos' ],
    expected: [ 'terra:tentativas-acesso-assistido-v1' ],
```

### F3 (acesso assistido no Conselheiro não grava sessão) (mutação 12)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `clearAssistidoAttempts(window.sessionStorage);` → `clearAssistidoAttempts(window.sessionStorage);writeAccessSession(window.sessionStorage,assistidoTargetPerfil);`
- Teste: tests/navegador-acesso-alunos.test.mjs › F3 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 32 s
```
✖ F3 — Conselheiro vê só Treinos e só os próprios praticantes; acesso assistido no Conselheiro não grava sessão (27527.1753ms)
  AssertionError [ERR_ASSERTION]: acesso assistido não grava sessão
  + actual - expected
  + '{"role":"counselor","profileId":"counselor-f3-oswmxmnmhm0"}'
  - null
    actual: '{"role":"counselor","profileId":"counselor-f3-oswmxmnmhm0"}',
    expected: null,
```

### F5 (consulta só com concessão do opener) (mutação 13)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `grant: concessaoConsultaAdministrador,` → `grant: route.masterConsultation,`
- Teste: tests/navegador-acesso-alunos.test.mjs › F5 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 332 s
```
✖ F5 — consulta do calendário: abre na aba filha só com a permissão do opener, somente leitura; URL copiada e mensagem forjada são negadas (254052.4811ms)
```

### F5 (mensagem forjada / sem opener negada) (mutação 14)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `if(!request||!window.opener)return;` → `if(!request)return;`
- Mutação: `||event.source!==window.opener)return;` → `)return;`
- Teste: tests/navegador-acesso-alunos.test.mjs › F5 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 22 s
```
✖ F5 — consulta do calendário: abre na aba filha só com a permissão do opener, somente leitura; URL copiada e mensagem forjada são negadas (17262.5899ms)
  AssertionError [ERR_ASSERTION]: mensagem da própria aba (sem opener) não concede
    actual: true,
    expected: false,
```

### F5 (PIN não vai na URL nem na mensagem) (mutação 15)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `"consulta-chave":nonce})` → `"consulta-chave":nonce,pin:guildMasterProfile.pin})`
- Teste: tests/navegador-acesso-alunos.test.mjs › F5 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 20 s
```
✖ F5 — consulta do calendário: abre na aba filha só com a permissão do opener, somente leitura; URL copiada e mensagem forjada são negadas (15562.6648ms)
  AssertionError [ERR_ASSERTION]: a URL não leva PIN
    actual: '/treinador/alunos/pa-f5-3x0mxmnuvl0/consulta?chave=9a676c7b-b654-4ee3-b7b7-dd63d427aa1b&pin=0000',
    expected: /pin/i,
```

### master-calendar-consultation › parser ignora PIN e papel na URL (mutação 16)
- Arquivo: src/funcionalidades/acompanhamento/consulta-calendario-administrador.mjs
- Mutação: `mode:registroId?"record":"profile"}` → `mode:registroId?"record":"profile",pin:params.get("pin")}`
- Teste: tests/master-calendar-consultation.test.mjs
- Resultado: FALHOU (esperado); diff de src vazio depois: sim
```
✖ parser aceita apenas destino com perfil e nonce (1.2596ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  +   pin: null,
    actual: { profileId: 'p1', recordId: null, nonce: 'n', mode: 'profile', pin: null },
    expected: { profileId: 'p1', recordId: null, nonce: 'n', mode: 'profile' },
✖ parser ignora PIN e papel na URL e só devolve destino e chave (0.2335ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
```

### F5 (calendário abre a consulta) (mutação 17)
- Arquivo: src/funcionalidades/acompanhamento/componentes/CalendarioConclusaoAdministrador.tsx
- Mutação: `onOpenPerfil(row.profile,"master-calendar")` → `onOpenPerfil(row.profile)`
- Teste: tests/navegador-acesso-alunos.test.mjs › F5 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 20 s
```
✖ F5 — consulta do calendário: abre na aba filha só com a permissão do opener, somente leitura; URL copiada e mensagem forjada são negadas (15504.3481ms)
  AssertionError [ERR_ASSERTION]: abre a CONSULTA, não a rota de PIN do aluno
  + actual - expected
  + '/aluno/pa-f5-hg0mxmnvcm0'
  - '/treinador/alunos/pa-f5-hg0mxmnvcm0/consulta'
    actual: '/aluno/pa-f5-hg0mxmnvcm0',
    expected: '/treinador/alunos/pa-f5-hg0mxmnvcm0/consulta',
```

### F5 (painel administrativo não monta na consulta) (mutação 18)
- Arquivo: src/app/page.tsx
- Mutação: `{!route.masterConsultation && !criadorTreinoStandalone && mountAdministrativePainel &&` → `{!criadorTreinoStandalone && mountAdministrativePainel &&`
- Teste: tests/navegador-acesso-alunos.test.mjs › F5 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 21 s
```
✖ F5 — consulta do calendário: abre na aba filha só com a permissão do opener, somente leitura; URL copiada e mensagem forjada são negadas (16269.6227ms)
  AssertionError [ERR_ASSERTION]: .admin-tabs
    actual: true,
    expected: false,
```

### F3 (painel só monta com sessão) (mutação 19)
- Arquivo: src/app/page.tsx
- Mutação: `&& mountAdministrativePainel && <PainelTreinador` → `&& <PainelTreinador`
- Teste: tests/navegador-acesso-alunos.test.mjs › F3 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 20 s
```
✖ F3 — Conselheiro vê só Treinos e só os próprios praticantes; acesso assistido no Conselheiro não grava sessão (15084.0091ms)
  AssertionError [ERR_ASSERTION]: painel não monta sem PIN
    actual: true,
    expected: false,
```

### F3 (Conselheiro só vê Treinos) (mutação 20)
- Arquivo: src/funcionalidades/treinadores/componentes/PainelTreinador.tsx
- Mutação: `{allowedAbaTreinador(currentRole,"tracking") && <button` → `{true && <button`
- Teste: tests/navegador-acesso-alunos.test.mjs › F3 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 20 s
```
✖ F3 — Conselheiro vê só Treinos e só os próprios praticantes; acesso assistido no Conselheiro não grava sessão (15780.9396ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  +   'Acompanhamento',
    actual: [ 'Acompanhamento', 'Treinos' ],
    expected: [ 'Treinos' ],
```

### matriz-permissoes (aba Segurança dos dados) (mutação 21)
- Arquivo: src/app/controle-acesso.mjs
- Mutação: `security: "data-security:export",` → `security: "trainer:open",`
- Teste: tests/matriz-permissoes.test.mjs
- Resultado: FALHOU (esperado); diff de src vazio depois: sim
```
✖ abas do painel por papel: Mestre as 8, Conselheiro só Treinos, Praticante nenhuma (0.8806ms)
  AssertionError [ERR_ASSERTION]: counselor
  + actual - expected
  +   'security'
    actual: [ 'workouts', 'security' ],
    expected: [ 'workouts' ],
✖ aba pedida fora da permissão cai em Treinos (quem pode) ou em nada (0.2329ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
```

### F3 (ciclos concluídos só dos próprios praticantes) (mutação 22)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `completedCiclosForAlunos(planosCiclo, accessibleAdminAlunos` → `completedCiclosForAlunos(planosCiclo, adminAlunos`
- Teste: tests/navegador-acesso-alunos.test.mjs › F3 — …
- Resultado: NÃO FALHOU; diff de src vazio depois: sim; 24 s
- Observação: NÃO FALHOU: mascarada na tela, porque AbaTreinosTreinador filtra de novo por prescriptionStudents (só os praticantes do Conselheiro). Defesa em dobro; reclassificada (sem efeito visível).
```
(sem falhas: ℹ fail 0)
```

### F1 (praticante sozinho não vê Editar exercício) (mutação 23)
- Arquivo: src/funcionalidades/alunos/componentes/AbaTreinoAluno.tsx
- Mutação: `{assistidoAccessActive && <button type="button" className="exercise-edit-button"` → `{true && <button type="button" className="exercise-edit-button"`
- Teste: tests/navegador-acesso-alunos.test.mjs › F1 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 26 s
```
✖ F1 — Hall abre o praticante pelo ID; sozinho ele não edita prescrição nem apaga histórico; carga grava uma vez (21780.3322ms)
  AssertionError [ERR_ASSERTION]: praticante sozinho não vê 'Editar exercício'
    actual: 1,
    expected: 0,
```

### F1 (praticante sozinho não apaga histórico) (mutação 24)
- Arquivo: src/funcionalidades/alunos/componentes/TelaAluno.tsx
- Mutação: `onDelete={assistidoAccessActive ? (` → `onDelete={true ? (`
- Teste: tests/navegador-acesso-alunos.test.mjs › F1 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 36 s
```
✖ F1 — Hall abre o praticante pelo ID; sozinho ele não edita prescrição nem apaga histórico; carga grava uma vez (31537.3599ms)
  Error: Timed out waiting for document.querySelectorAll('.history-session-card').length===2 && document.body.innerText.includes('Este registro é somente leitura.')
```

### F2 (exclusão em duas etapas exige a palavra) (mutação 25)
- Arquivo: src/funcionalidades/treinos/componentes/HistoricoDeleteModal.tsx, src/app/hooks/use-app-controller.tsx
- Mutação: `disabled={historicoDeleteBusy || !matchesPermanentDeleteConfirmation(historicoDeleteConfirmation)}` → `disabled={historicoDeleteBusy}`
- Mutação: ` || historicoDeleteStep !== "final" || !matchesPermanentDeleteConfirmation(historicoDeleteConfirmation)) return;` → ` || historicoDeleteStep !== "final") return;`
- Teste: tests/navegador-acesso-alunos.test.mjs › F2 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 22 s
```
✖ F2 — modo Mestre assistido: PIN do Mestre, prescrição protegida, exclusão em duas etapas, troca de perfil e saída (17583.4629ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
    actual: false,
    expected: true,
```

### F1 (carga gravada no localStorage) (mutação 27)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `      appStorage.setItem("terra-exercicios-cargas", JSON.stringify(nextHistoricoCargas));` → `(linha removida)`
- Teste: tests/navegador-acesso-alunos.test.mjs › F1 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 23 s
```
✖ F1 — Hall abre o praticante pelo ID; sozinho ele não edita prescrição nem apaga histórico; carga grava uma vez (18065.175ms)
  AssertionError [ERR_ASSERTION]: envio duplo grava uma carga só
  + actual - expected
  + []
  - [
  -   '80 kg'
  - ]
    actual: [],
```

### F4 (PIN mascarado na lista) (mutação 28)
- Arquivo: src/funcionalidades/treinadores/componentes/AbaAlunosTreinador.tsx
- Mutação: `{shownPins.has(item.id) ? item.pin : "••••"}` → `{item.pin}`
- Teste: tests/navegador-acesso-alunos.test.mjs › F4 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 24 s
```
✖ F4 — Mestre: 8 abas, Acompanhamento e exportação sem gravar nem rede, PIN e cadastro protegidos, transferência de professor e backup antes da demonstração (20326.7101ms)
  AssertionError [ERR_ASSERTION]: PIN aparece oculto
    actual: '0000',
    expected: '••••',
```

### F4 (confirmação do PIN) (mutação 29)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `confirmation: pinDraft.confirmation` → `confirmation: pinDraft.pin` (todas)
- Teste: tests/navegador-acesso-alunos.test.mjs › F4 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 50 s
```
✖ F4 — Mestre: 8 abas, Acompanhamento e exportação sem gravar nem rede, PIN e cadastro protegidos, transferência de professor e backup antes da demonstração (45113.2158ms)
  AssertionError [ERR_ASSERTION]: confirmação diferente não grava
  + actual - expected
  +   'pa-f4-14kmxmo1cfd': '0042',
  -   'pa-f4-14kmxmo1cfd': '0000',
    actual: { 'pa-f4-14kmxmo1cfd': '0042', 'pb-f4-14kmxmo1cfd': '0000' },
    expected: { 'pa-f4-14kmxmo1cfd': '0000', 'pb-f4-14kmxmo1cfd': '0000' },
```

### F1 (Hall abre pelo ID) (mutação 31)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `new URLSearchParams({ perfil: item.id })` → `new URLSearchParams({ perfil: item.name })`
- Teste: tests/navegador-acesso-alunos.test.mjs › F1 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 24 s
```
✖ F1 — Hall abre o praticante pelo ID; sozinho ele não edita prescrição nem apaga histórico; carga grava uma vez (19552.4388ms)
  AssertionError [ERR_ASSERTION]: abre pelo ID estável, não pelo nome
  + actual - expected
  +   '/aluno/Ana%20f1ahgmxmo2g8q'
  -   '/aluno/pa-f1-ahgmxmo2g8q'
    actual: [ '/aluno/Ana%20f1ahgmxmo2g8q' ],
    expected: [ '/aluno/pa-f1-ahgmxmo2g8q' ],
```

### F4 (confirmação da transferência de professor) (mutação 32a)
- Arquivo: src/funcionalidades/treinadores/use-gestao-treinadores.tsx
- Mutação: `if (unresolved.length && !window.confirm(` → `if (false && !window.confirm(`
- Teste: tests/navegador-acesso-alunos.test.mjs › F4 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 31 s
```
✖ F4 — Mestre: 8 abas, Acompanhamento e exportação sem gravar nem rede, PIN e cadastro protegidos, transferência de professor e backup antes da demonstração (26994.8469ms)
  AssertionError [ERR_ASSERTION]: pede confirmação da transferência
    actual: false,
    expected: true,
```

### F4 (vínculo exclusivo do praticante) (mutação 32b)
- Arquivo: src/funcionalidades/treinadores/use-gestao-treinadores.tsx
- Mutação: `setTreinadores(addPerfilTreinador(treinadores, created));` → `setTreinadores([...treinadores, created]);`
- Teste: tests/navegador-acesso-alunos.test.mjs › F4 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 43 s
```
✖ F4 — Mestre: 8 abas, Acompanhamento e exportação sem gravar nem rede, PIN e cadastro protegidos, transferência de professor e backup antes da demonstração (39036.5094ms)
  AssertionError [ERR_ASSERTION]: o professor antigo perde a praticante
  + actual - expected
  + [
  +   'pa-f4-cicmxmo3q10'
  + ]
  - []
    actual: [ 'pa-f4-cicmxmo3q10' ],
```

### F4 (Baixar imagem sem rede) (mutação 33)
- Arquivo: src/funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx
- Mutação: `async function download(){` → `async function download(){void fetch("/api/log",{method:"POST"}).catch(()=>{});`
- Teste: tests/navegador-acesso-alunos.test.mjs › F4 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 31 s
```
✖ F4 — Mestre: 8 abas, Acompanhamento e exportação sem gravar nem rede, PIN e cadastro protegidos, transferência de professor e backup antes da demonstração (22051.944ms)
  AssertionError [ERR_ASSERTION]: Acompanhamento e exportação: nenhuma gravação nem chamada de rede
  + actual - expected
  + [
  +   [
  +     'fetch',
  +     '/api/log',
  +     'POST'
```

### F4 (backup antes da demonstração) (mutação 34)
- Arquivo: src/funcionalidades/alunos/componentes/DemoAlunoControl.tsx
- Mutação: `download(backup.blob,backup.fileName);const result=installDemoAluno(` → `const result=installDemoAluno(`
- Teste: tests/navegador-acesso-alunos.test.mjs › F4 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 33 s
```
✖ F4 — Mestre: 8 abas, Acompanhamento e exportação sem gravar nem rede, PIN e cadastro protegidos, transferência de professor e backup antes da demonstração (28940.7861ms)
  AssertionError [ERR_ASSERTION]: backup antes de gravar: set
    actual: 'set',
    expected: 'blob',
```

### F4 (Acompanhamento não grava) (mutação 35)
- Arquivo: src/funcionalidades/acompanhamento/componentes/AcompanhamentoAluno.tsx
- Mutação: `onClick={()=>setSelectedId(item.profile.id)}` → `onClick={()=>{setSelectedId(item.profile.id);window.localStorage.setItem("terra-x","1")}}`
- Teste: tests/navegador-acesso-alunos.test.mjs › F4 — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 27 s
```
✖ F4 — Mestre: 8 abas, Acompanhamento e exportação sem gravar nem rede, PIN e cadastro protegidos, transferência de professor e backup antes da demonstração (22193.8378ms)
  AssertionError [ERR_ASSERTION]: Acompanhamento e exportação: nenhuma gravação nem chamada de rede
  + actual - expected
  + [
  +   [
  +     'set',
  +     'terra-x'
  +   ]
```

### workout-celebration-flow (conclusão persistida) (mutação B1)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `      commitConclusaoTreino(appStorage, result, nextHistoricoCargas);` → `(linha removida)`
- Teste: tests/workout-celebration-flow.test.mjs
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 31 s
```
✖ sem conquista (2674.2291ms)
  Error: Uncaught
✖ uma conquista (2107.1853ms)
  Error: Uncaught
✖ duas conquistas (2012.7709ms)
  Error: Uncaught
✖ três conquistas (2065.0763ms)
  AssertionError [ERR_ASSERTION]: conclusão deve ser persistida uma única vez
```

### workout-celebration-flow (conquista real processada) (mutação B2)
- Arquivo: src/app/hooks/use-app-controller.tsx
- Mutação: `}):isEligibleRealPerfilConquista(perfilConquista)?processRealConclusaoConquista({` → `}):false?processRealConclusaoConquista({`
- Teste: tests/workout-celebration-flow.test.mjs
- Resultado: FALHOU (esperado); diff de src vazio depois: sim; 34 s
```
✖ uma conquista (2054.558ms)
  AssertionError [ERR_ASSERTION]: The input did not match the regular expression /2.400/. Input:
    actual: '+-12 XPRecompensa: +900 XPTreino concluído: +900 XPNível 1900 / 2.000 XP',
    expected: /2.400/,
✖ duas conquistas (2010.1673ms)
  AssertionError [ERR_ASSERTION]: The input did not match the regular expression /3.900/. Input:
    actual: '+-10 XPRecompensa: +900 XPTreino concluído: +900 XPNível 1900 / 2.000 XP',
    expected: /3.900/,
```

### annual-frequency › domínio é determinístico e não altera histórico (mutação B3)
- Arquivo: src/funcionalidades/acompanhamento/frequencia-anual.mjs
- Mutação: `export function buildFrequenciaAnual(registros=[],year=new Date().getFullYear()){` → `export function buildFrequenciaAnual(registros=[],year=new Date().getFullYear()){registros.push?.({id:"x"});`
- Teste: tests/annual-frequency.test.mjs › domínio é determinístico — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim
```
✖ domínio é determinístico e não altera histórico (11.0471ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  +   {
  +     id: 'x'
  +   },
  +   {
  +     id: 'x'
```

### practitioner-registration › datas impossíveis e futuras são rejeitadas (mutação B4)
- Arquivo: src/funcionalidades/alunos/cadastro-aluno.mjs
- Mutação: `else if (nascimentoDate > today) errors.birthDate =` → `else if (false) errors.birthDate =`
- Teste: tests/practitioner-registration.test.mjs › datas impossíveis e futuras — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim
```
✖ datas impossíveis e futuras são rejeitadas (5.0023ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
    actual: true,
    expected: false,
```

### practitioner-dashboard › construção é determinística… (mutação B5)
- Arquivo: src/funcionalidades/alunos/painel-aluno.mjs
- Mutação: `activationDate: ativacaoDate}){` → `activationDate: ativacaoDate}){if(profile)profile.xpTotal=12345;`
- Teste: tests/practitioner-dashboard.test.mjs › construção é determinística — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim
- Observação: Primeira tentativa (xpTotal=0) era nula porque o perfil do teste já tem xpTotal 0; refeita com 12345.
```
✖ construção é determinística e não altera frequência, XP, conquistas ou snapshots (9.6825ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  +     xpTotal: 12345
  -     xpTotal: 0
    actual: { profile: { id: 'p1', name: 'Álvaro', role: 'practitioner', className: 'Tank', avatarGender: 'male', level: 1, xpBalance: 0, xpTotal: 12345, active: true }, history: [ [Object] ], plan: { totalCycles: 2, workoutIds: [Array], completed: [], assignedAt: '2026-01-01' }, workouts: [ [Object
    expected: { profile: { id: 'p1', name: 'Álvaro', role: 'practitioner', className: 'Tank', avatarGender: 'male', level: 1, xpBalance: 0, xpTotal: 0, active: true }, history: [ [Object] ], plan: { totalCycles: 2, workoutIds: [Array], completed: [], assignedAt: '2026-01-01' }, workouts: [ [Object],
```

### tracking-alerts › projeção é determinística… (mutação B6)
- Arquivo: src/funcionalidades/acompanhamento/alertas-acompanhamento.mjs
- Mutação: `export function buildAcompanhamentoAlerts(items=[],evaluationDate){` → `export function buildAcompanhamentoAlerts(items=[],evaluationDate){items.forEach?.(i=>{i.records=[]});`
- Teste: tests/tracking-alerts.test.mjs › projeção é determinística — …
- Resultado: FALHOU (esperado); diff de src vazio depois: sim
```
✖ projeção é determinística, reativa por entrada e não altera os dados (5.4983ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  + [
  +   {
  +     name: 'Ana',
  +     practitionerId: 'p1',
  +     reasons: [
```

### F2 (baixo risco: seta para a esquerda no PIN) (mutação L1)
- Arquivo: src/compartilhado/ui/PinFields.tsx
- Mutação: `if(event.key==="ArrowLeft"){event.preventDefault();focus(index-1);return;}` → `(linha removida)`
- Teste: tests/navegador-acesso-alunos.test.mjs › F2 — …
- Resultado: NÃO FALHOU; diff de src vazio depois: sim; 26 s
- Observação: Baixo risco, esperado não falhar: aceito sem cobertura.
```
(sem falhas: ℹ fail 0)
```

### F1 (baixo risco: barra de ações sticky) (mutação L2)
- Arquivo: src/app/globals.css
- Mutação: `.workout-action-bar{position:sticky` → `.workout-action-bar{position:static`
- Teste: tests/navegador-acesso-alunos.test.mjs › F1 — …
- Resultado: NÃO FALHOU; diff de src vazio depois: sim; 25 s
- Observação: Baixo risco (CSS), esperado não falhar: aceito sem cobertura.
```
(sem falhas: ℹ fail 0)
```

### F4 (baixo risco: texto da linha de referência) (mutação L3)
- Arquivo: src/funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx
- Mutação: `Linha de referência: 5` → `Referência 5`
- Teste: tests/navegador-acesso-alunos.test.mjs › F4 — …
- Resultado: NÃO FALHOU; diff de src vazio depois: sim; 32 s
- Observação: Baixo risco (texto), esperado não falhar: aceito sem cobertura.
```
(sem falhas: ℹ fail 0)
```


## Provas por mutação — G6 (treinos, prescrição, exercícios, cargas)

Cada mutação foi aplicada sozinha em `wt-G6/src`, o teste indicado rodou (com Vite próprio nos de navegador) e o arquivo voltou ao original; `git diff --stat -- src` ficou vazio depois de cada uma. Mutação 14 (ordem gravar→conquistas) é do G3 (decisão 2).

### exercise-notes › histórico não recebe campos de observação (reescrito como P)
- arquivo: `src/funcionalidades/treinos/operacoes-treino.mjs`
- mutação: `completedBlockIds: completedBlocoIds,\n}) {` → `completedBlockIds: completedBlocoIds, ...extra\n}) {` e `blocks: clone(recordedBlocos),` → `blocks: clone(recordedBlocos), ...extra,`
- teste que falhou: exercise-notes › histórico não recebe campos de observação
- saída:
```
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /nota secreta/. Input:
'{..."notasExercicio":{..."nota secreta"},"exerciseNotes":{...},"notes":"nota secreta"}'
```

### workout-operations › a interface usa as operações canônicas de duplicação e conclusão (parte conclusão); corrections-10-12 › integração filtra somente a execução ativa e preserva snapshots congelados (parte gravar uma vez)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `      commitConclusaoTreino(appStorage, result, nextHistoricoCargas);` → `      // commitConclusaoTreino(appStorage, result, nextHistoricoCargas);`
- teste que falhou: workout-celebration-flow › fluxo real: XP, celebração, Hall e notificações do perfil
- saída:
```
  AssertionError [ERR_ASSERTION]: conclusão deve ser persistida uma única vez
  
  9 !== 10
  
    actual: 9,
    expected: 10,
```

### library-manual-corrections › Criador standalone exclui estruturalmente o Painel do Treinador; workout-creator-route › cartão real conecta Editar ao fluxo e standalone exclui painéis administrativos
- arquivo: `src/app/page.tsx`
- mutação: `!criadorTreinoStandalone && mountAdministrativePainel &&` → `mountAdministrativePainel &&`
- teste que falhou: rotas-navegador › rotas novas abrem direto (F5) e links antigos viram o endereço novo
- saída:
```
  Error: Timed out waiting for document.querySelector('.admin-tabs')===null && document.body.innerText.length>0
  em http://127.0.0.1:62304/treinador/treinos/novo?perfil=administrador: Fechar criador
  ×
  📖
  
  Biblioteca de treinos
  
```

### workout-library-edit-preview › Visualizar abre o treino escolhido em diálogo somente leitura e fecha pelas três formas (parte B: aba pelo endereço; risco baixo)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `adminAbaOverride ?? route.trainerTab ?? (route.trainerWorkoutLibrary ? "workouts" : "tracking")` → `adminAbaOverride ?? (route.trainerWorkoutLibrary ? "workouts" : "tracking")`
- teste que falhou: rotas-navegador › rotas novas abrem direto (F5) e links antigos viram o endereço novo
- saída:
```
  AssertionError [ERR_ASSERTION]: avatares
    actual: 'Acompanhamento 8',
    expected: /Avatares/,
  }

```

### workout-history-clarity › projeção não persiste nem altera progressão (reescrito como P)
- arquivo: `src/funcionalidades/treinos/visao-historico-treinos.mjs`
- mutação: `return[...entries].filter(` → `return entries.sort(()=>0).filter(`
- teste que falhou: workout-history-clarity › projeção não persiste nem altera progressão
- saída:
```
  TypeError [Error]: Cannot assign to read only property '0' of object '[object Array]'

```

### exercise-notes › interface limita controles ao Treino de hoje, usa texto React e protege rascunho (chave da nota)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `      prescriptionId: prescricaoAlunoSignature,` → `      prescriptionId: "",`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F1 observação do aluno: chave, aviso de saída e nada no painel do treinador
- saída:
```
  AssertionError [ERR_ASSERTION]: nota gravada só na chave aluno+prescrição+treino+bloco+espaço
  + actual - expected
  
    {
  +   'p-f1-mxmmoroj||workout-a|b1-a|e1-a': 'faixa azul'
  -   'p-f1-mxmmoroj|p-f1-mxmmoroj%7C2026-09-01%7C4%7Cworkout-a|workout-a|b1-a|e1-a': 'faixa azul'
    }
```

### exercise-notes › interface limita controles ao Treino de hoje, usa texto React e protege rascunho (beforeunload)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `    if (!hasUnsavedNotaExercicio && !hasUnsavedPrescricao) return;` → `    if (!hasUnsavedPrescricao) return;`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F1 observação do aluno: chave, aviso de saída e nada no painel do treinador
- saída:
```
  AssertionError [ERR_ASSERTION]: texto de observação não salvo protege a saída
  
  false !== true
  
    actual: false,
    expected: true,
```

### exercise-notes › áreas administrativas não recebem controles de observação
- arquivo: `src/funcionalidades/treinadores/componentes/PainelTreinador.tsx`
- mutação: `<h1 className="gr-title">{title}</h1>` → `<h1 className="gr-title">{title}</h1><button type="button" className="exercise-note-add">+ Observação</button>`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F1 observação do aluno: chave, aviso de saída e nada no painel do treinador
- saída:
```
  AssertionError [ERR_ASSERTION]: aba Acompanhamento 3
  
  1 !== 0
  
    actual: 1,
    expected: 0,
```

### free-workout-selection › integração visual é acessível, responsiva, sem modal e isolada das conquistas
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `    if (!canChooseOwnTreino(access)) return;` → `    return;`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F2 escolha do próximo treino e carga confirmada (Enter e botão)
- saída:
```
  AssertionError [ERR_ASSERTION]: escolha gravada no plano
  + actual - expected
  
  + undefined
  - 'workout-b'
  
```

### horizontal-load-history › Enter, clique, foco, duplicação e persistência permanecem no fluxo canônico
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `      appStorage.setItem("terra-exercicios-cargas", JSON.stringify(nextHistoricoCargas));\n      setHistoricoCargasExercicios(nextHistoricoCargas);\n      setPendingCargas(current => stageExecutedCarga(current, exercicio, value));` → `      setHistoricoCargasExercicios(nextHistoricoCargas);\n      setPendingCargas(current => stageExecutedCarga(current, exercicio, value));`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F2 escolha do próximo treino e carga confirmada (Enter e botão)
- saída:
```
  AssertionError [ERR_ASSERTION]: Enter grava a carga na hora
  + actual - expected
  
    [
  -   '25 kg',
      '20 kg'
    ]
```

### horizontal-load-history › faixa usa lista filtrada, ordem cronológica, acessibilidade e atualização controlada
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `      currentExecutionRegistrosCarga.current[currentTreinoSession.executionId] = ` → `      void `
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F2 escolha do próximo treino e carga confirmada (Enter e botão)
- saída:
```
  AssertionError [ERR_ASSERTION]: a carga desta execução não vira cartão de execução anterior
  + actual - expected
  
    [
      '20 kg',
  +   '25 kg'
    ]
```

### partial-workout-completion › interface oferece parcial, abandono, teclado, foco e filtra cargas
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `        completedBlockIds: conclusaoBloco.completedBlockIds,\n` → `(apagado)`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F3 conclusão parcial grava só os blocos concluídos
- saída:
```
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + undefined
  - 'partial'
  
```

### partial-workout-completion › interface oferece parcial, abandono, teclado, foco e filtra cargas (filtro de cargas pendentes; risco baixo)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `      setPendingCargas(current => stageExecutedCarga(current, exercicio, value));` → `(apagado)`
- teste rodado: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F3 conclusão parcial grava só os blocos concluídos — **passou**. Não falhou. Aceito como risco baixo (decisão 4): a carga do registro vem de `commitExecutedCargas`/memória, e o estado pendente não muda o que é gravado.

### prescription-confirmation › Escape fecha pelo mesmo estado sem persistir
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `      if (event.key === "Escape" && !prescricaoConfirmationLock.current) {\n        closeDialogAndRestoreFocus(() => setPendingPrescricaoConfirmation(null), prescricaoSubmitRef.current);` → `      if (event.key === "Escape" && !prescricaoConfirmationLock.current) {\n        confirmPrescricaoCiclo();`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F4 prescrição: Escape/X/Cancelar, falha, duplo clique, rascunho e Conselheiro
- saída:
```
  AssertionError [ERR_ASSERTION]: Escape, X e Cancelar não gravam
  + actual - expected
  
  + '{"Bia Prescrita mxmnn09m":{"totalCycles":3,"workoutIds":["workout-a","workout-b"],"workoutSnapshots":{"workout-a":{"id":"workout-a","name":"Treino A","tier":"escudeiro","blocks":[{"id":"b1-a","name":"Força a","rounds":1,"exercises":[{"id":"e1-a","catalogE
  - '{"Bia Prescrita mxmnn09m":{"totalCycles":1,"workoutIds":["workout-c"],"workoutSnapshots":{"workout-c":{"id":"workout-c","name":"Treino C","tier":"escudeiro","blocks":[{"id":"b1-c","name":"Força c","rounds":1,"exercises":[{"id":"e1-c","catalogExerciseId":"
  
```

### prescription-confirmation › confirmação persiste o retrato e mantém trava contra duplo clique (trava)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `    if (!confirmation || prescricaoConfirmationLock.current) return;` → `    if (!confirmation) return;`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F4 prescrição: Escape/X/Cancelar, falha, duplo clique, rascunho e Conselheiro
- saída:
```
  AssertionError [ERR_ASSERTION]: duplo clique prescreve uma vez só
  
  2 !== 1
  
    actual: 2,
    expected: 1,
```

### prescription-confirmation › confirmação persiste o retrato e mantém trava contra duplo clique (retrato)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `      workoutSnapshots: snapshotTreinosPrescricao(confirmation.workouts, treinoIds) as Record<string, ModeloTreino>,\n` → `(apagado)`
- teste rodado: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F4 prescrição: Escape/X/Cancelar, falha, duplo clique, rascunho e Conselheiro — **passou**. Não falhou. Mutação equivalente: o efeito de migração (use-app-controller l.678–680) acrescenta `workoutSnapshots` a todo plano que não tem, com a mesma biblioteca. O retrato gravado sai igual.

### prescription-confirmation › falha restaura controles e não apresenta sucesso
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `      else appStorage.setItem("terra-planos-ciclo", previousPlans);\n` → `(apagado)`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F4 prescrição: Escape/X/Cancelar, falha, duplo clique, rascunho e Conselheiro
- saída:
```
  AssertionError [ERR_ASSERTION]: falha restaura o plano anterior
  + actual - expected
  
  + '{"Bia Prescrita mxmn22h2":{"totalCycles":3,"workoutIds":["workout-a","workout-b"],"workoutSnapshots":{"workout-a":{"id":"workout-a","name":"Treino A","tier":"escudeiro","blocks":[{"id":"b1-a","name":"Força a","rounds":1,"exercises":[{"id":"e1-a","catalogE
  - '{"Bia Prescrita mxmn22h2":{"totalCycles":1,"workoutIds":["workout-c"],"workoutSnapshots":{"workout-c":{"id":"workout-c","name":"Treino C","tier":"escudeiro","blocks":[{"id":"b1-c","name":"Força c","rounds":1,"exercises":[{"id":"e1-c","catalogExerciseId":"
  
```

### prescription-confirmation › falha restaura controles e não apresenta sucesso (destrava depois da falha)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `      if (!completed) prescricaoConfirmationLock.current = false;\n` → `(apagado)`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F4 prescrição: Escape/X/Cancelar, falha, duplo clique, rascunho e Conselheiro
- saída:
```
  Error: Timed out waiting for document.querySelector('.prescription-confirmation-modal')===null
  em http://127.0.0.1:61364/treinador/treinos?perfil=administrador: Fechar aba
  ×
  
  Confirmar prescrição
  
  Revisar sequência
```

### prescription-agility › rascunhos locais separados e confirmação de saída
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `      if (prescricaoDirty(prescricaoCiclo)) prescricaoDrafts.current[` → `      if (false) prescricaoDrafts.current[`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F4 prescrição: Escape/X/Cancelar, falha, duplo clique, rascunho e Conselheiro
- saída:
```
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    [
  +   'Treino C'
  -   'Treino A',
  -   'Treino B'
```

### prescription-draft-guard › interface marca apenas edições manuais e condiciona beforeunload à área
- arquivo: `src/funcionalidades/treinadores/componentes/AbaTreinosTreinador.tsx`
- mutação: `markPrescricaoEdited();setPrescricaoCiclo({...prescricaoCiclo,totalCycles:` → `setPrescricaoCiclo({...prescricaoCiclo,totalCycles:`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F4 prescrição: Escape/X/Cancelar, falha, duplo clique, rascunho e Conselheiro
- saída:
```
  AssertionError [ERR_ASSERTION]: mudar só os ciclos protege a saída
  
  false !== true
  
    actual: false,
    expected: true,
```

### prescription-agility › Mestre e Conselheiro usam o mesmo fluxo com responsabilidade revalidada (revalidação)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `    if (!prescriptionStudents.some(item => item.name === confirmation.studentName && canAccessAluno(` → `    if (false && !prescriptionStudents.some(item => item.name === confirmation.studentName && canAccessAluno(`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F4 prescrição: Escape/X/Cancelar, falha, duplo clique, rascunho e Conselheiro
- saída:
```
  Error: Timed out waiting for /responsabilidade por este praticante mudou/.test(document.querySelector('.prescription-confirmation-modal')?.textContent||'')
  em http://127.0.0.1:53908/treinador/treinos?perfil=prof-1: Fechar aba
  Prof Um
  Conselheiro
  Treinos
  5
  Treinos
```

### prescription-agility › Mestre e Conselheiro usam o mesmo fluxo com responsabilidade revalidada (lista do Conselheiro)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `sortPerfisAluno(prescriptionPractitioners(adminAlunos, currentRole, route.accessProfileId, treinadores) as typeof adminAlunos)` → `sortPerfisAluno(adminAlunos)`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F4 prescrição: Escape/X/Cancelar, falha, duplo clique, rascunho e Conselheiro
- saída:
```
  AssertionError [ERR_ASSERTION]: Conselheiro só vê quem é dele
  + actual - expected
  
    [
      'Ana Prescrita mxmn903h',
  +   'Bia Prescrita mxmn903h',
  +   'Caio Prescrito mxmn903h',
```

### load-history › integrações reutilizam domínio e componente sem persistência, score ou tendência (parte do Conselheiro)
- arquivo: `src/funcionalidades/alunos/componentes/AbaPerfilAluno.tsx`
- mutação: `{showCargaDetails && (currentRole!=="counselor"&&<HistoricoCargas` → `{showCargaDetails && (<HistoricoCargas`
- teste rodado: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F4 prescrição: Escape/X/Cancelar, falha, duplo clique, rascunho e Conselheiro — **passou**. Não falhou, como previsto. A `section.gr-loads` de fora (l.117) já esconde tudo do Conselheiro; a condição de dentro é redundante. Reclassificado como N-baixo.

### workout-creator-route › cartão real conecta Editar ao fluxo e standalone exclui painéis administrativos (Editar pelo ID); corrections-10-12 (parte workoutId)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `      workoutId: workout?.id || null,` → `      workoutId: null,`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F5 Biblioteca: duplicar, editar pelo ID e falha ao salvar
- saída:
```
  Error: Timed out waiting for location.pathname.endsWith('/treinador/treinos/modelo-1/editar')
  em http://127.0.0.1:50516/treinador/treinos/novo?perfil=administrador&retorno-nivel=todos: Fechar criador
  ×
  📖
  
  Biblioteca de treinos
  
```

### workout-operations › a interface usa as operações canônicas de duplicação e conclusão (parte Duplicar)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `      persistBibliotecaTreinos(appStorage, result.library);` → `(apagado)`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F5 Biblioteca: duplicar, editar pelo ID e falha ao salvar
- saída:
```
  AssertionError [ERR_ASSERTION]: a cópia é gravada
  
  4 !== 5
  
    actual: 4,
    expected: 5,
```

### workout-library-edit-preview › interface retorna à Biblioteca somente após confirmação e preserva formulário na falha
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `      const result = saveTreinoToStorage(appStorage, treinoDraft, createId, bibliotecaTreinos);` → `      if (criadorTreinoStandalone) window.location.assign(treinadorReturnRoute({ role: currentRole, profileId: currentRole === "counselor" ? route.accessProfileId : null, returnTier: route.workoutReturnTier }));\n      const result = saveTreinoToStorage(appStorage, treinoDraft, createId, bibliotecaTreinos);`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F5 Biblioteca: duplicar, editar pelo ID e falha ao salvar
- saída:
```
  Error: Timed out waiting for /O formulário foi preservado/.test(document.body.innerText)
  em http://127.0.0.1:58426/treinador/treinos?perfil=administrador&nivel=todos: RUNTIME ERROR
  –
  ×
  falha simulada
  Error: falha simulada
  Storage.setItem
```

### workout-operations › interface expõe rota real, proteção de saída, quarentena e confirmação excluir (falha remota)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `    if (remoteDeletes.some(result => result.status === "rejected")) {` → `    if (false) {`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F6 remoção definitiva de aluno: palavra exata, falha remota e duplo clique
- saída:
```
  Error: Timed out waiting for /Nenhum dado local foi alterado/.test(document.body.innerText)
  em http://127.0.0.1:61945/treinador/alunos?perfil=administrador: Fechar aba
  Mestre da Guilda
  Mestre
  Acompanhamento
  4
  Treinos
```

### workout-operations › interface expõe rota real, proteção de saída, quarentena e confirmação excluir (guarda da palavra no handler)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `    if (!matchesPermanentDeleteConfirmation(alunoDeleteConfirmation)) return;\n` → `(apagado)`
- teste rodado: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F6 remoção definitiva de aluno: palavra exata, falha remota e duplo clique — **passou**. Não falhou. Pela interface, a guarda é equivalente: com a palavra errada o botão está `disabled` (mutação 30 derruba o F6), e `click()` em botão desabilitado não chama o handler. Aceito como 2ª barreira, risco baixo.

### workout-operations › interface expõe rota real, proteção de saída, quarentena e confirmação excluir (botão desabilitado)
- arquivo: `src/funcionalidades/alunos/componentes/RemocaoAlunoModal.tsx`
- mutação: ` || (pendingRemocaoAluno.action === "permanent" && !matchesPermanentDeleteConfirmation(alunoDeleteConfirmation))` → `(apagado)`
- teste que falhou: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F6 remoção definitiva de aluno: palavra exata, falha remota e duplo clique
- saída:
```
  AssertionError [ERR_ASSERTION]: com 'Excluir' o botão fica desabilitado
  
  false !== true
  
    actual: false,
    expected: true,
```

### corrections-13-15 › interface protege duplo clique e mantém confirmação aberta em falha relacionada (trava removingAluno)
- arquivo: `src/app/hooks/use-app-controller.tsx`
- mutação: `    if (!pendingRemocaoAluno || removingAluno) return;` → `    if (!pendingRemocaoAluno) return;`
- teste rodado: navegador-treinos › navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno › F6 remoção definitiva de aluno: palavra exata, falha remota e duplo clique — **passou**. Não falhou. Aceito como risco baixo (decisão 4): depois do 1º clique o botão re-renderiza `disabled`. A trava só pesa em 2 cliques no mesmo tique, e o F6 faz 2 cliques em eventos separados.

### exercise-prescription › interface expõe lateralidade, modos, prévia e histórico ancorado à direita / horizontal-load-history (rolagem horizontal; risco baixo)
- arquivo: `src/app/globals.css`
- mutação: `.load-history-strip{align-items:stretch;overflow-x:auto;` → `.load-history-strip{align-items:stretch;overflow-x:hidden;`
- teste rodado: (nenhum: risco baixo aceito) — **passou**. Não falhou nenhum teste (esperado: risco baixo aceito, só aparência).

### workout-history-clarity › componente cobre recolhimento, acessibilidade e vazios (texto do vazio; risco baixo)
- arquivo: `src/funcionalidades/treinos/componentes/HistoricoTreinosAlunos.tsx`
- mutação: `Nenhum treino concluído ainda` → `Sem treinos`
- teste rodado: (nenhum: risco baixo aceito) — **passou**. Não falhou nenhum teste (esperado: risco baixo aceito, texto do vazio).

### final-modal-corrections › parte de texto do Escape do calendário (risco baixo)
- arquivo: `src/funcionalidades/acompanhamento/componentes/CalendarioTreinos.tsx`
- mutação: `event.key === "Escape") closeSelectedDay()` → `event.key === "Esc") closeSelectedDay()`
- teste rodado: (nenhum: risco baixo aceito) — **passou**. Não falhou nenhum teste (esperado: risco baixo aceito; o fechamento compartilhado segue no teste E).


## Provas do coordenador — botões de voltar (regex apagado em `rotas` › "botões de voltar…")

O G1 apagou as asserções de texto sobre os botões de voltar como risco baixo; o coordenador discordou (foi a
regressão real achada na verificação da Etapa 4: a pessoa ficava presa na mesma tela) e acrescentou os passos ao
teste de navegador `tests/rotas-navegador.test.mjs` › "rotas novas abrem direto (F5) e links antigos viram o endereço novo".

### "Voltar ao Acompanhamento" (consulta sem a janela do Calendário)
- src: `src/app/page.tsx` (as 2 ocorrências)
- mutação: `location.assign(escreverRota({ papel: "guild-master" }, baseDoSite()))` → ``location.assign(`${window.location.pathname}?papel=guild-master`)``
- falhou: rotas-navegador › "rotas novas abrem direto (F5)…"
```
  Error: Timed out waiting for location.pathname.endsWith('/entrar/administrador')
  em http://127.0.0.1:52448/treinador/alunos/practitioner-ana/consulta: Encerrar sessão
```

### "Voltar" do acesso inválido
- src: `src/app/telas/AccessDeniedTela.tsx`
- mutação: `location.assign(escreverRota({}, baseDoSite()))` → `location.assign(window.location.pathname)`
- falhou: o mesmo teste
```
  Error: Timed out waiting for document.querySelector('.select-screen')!==null
  em http://127.0.0.1:57531/entrar/treinador/inexistente: Acesso inválido
```
Mutações desfeitas; `git diff --stat -- src` vazio.

### Reconfirmação com a máquina livre: "sem `exitSession()`" (G2)
Sob carga, `navegador-conquistas-mestre` falhou algumas vezes sem mutação, o que enfraquecia esta prova. Com a
máquina livre: 3 rodadas seguidas sem mutação passaram (33 s, 33 s, 32 s; 5/5 cada); com a mutação (tirar
`exitSession();` depois de `setConclusaoPhase("summary");` em `src/app/hooks/use-app-controller.tsx`) falhou:
```
✖ conquista da conclusão vira aviso pendente gravado, aparece no perfil e é reconhecida uma vez (62147.337ms)
```
Mutação desfeita; `git diff --stat -- src` vazio.

> **Nota (2026-12-14, lote limpeza-testes):** os arquivos de teste citados aqui foram renomeados para nomes em português. O texto acima ficou como estava na época; o de/para está em `docs/limpeza-testes/MAPA-NOMES-TESTES.md`.
