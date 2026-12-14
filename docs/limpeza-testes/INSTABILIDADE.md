# Instabilidade do teste da celebração do treino (Parte 4.1)

Teste: `tests/navegador-celebracao-treino.test.mjs` (antes `workout-celebration-flow.test.mjs`). Ele abre o app no Chrome sem janela e roda 4 cenários: sem conquista, uma, duas e três conquistas. Em cada um confere o XP, a celebração e as notificações.

Comparação entre:

- **main**: `017a6b8`, a `main` de hoje, antes deste lote;
- **antigo**: `ad78ba2`, antes da renomeação.

Cada lado rodou numa cópia própria fora do repositório, com `npm ci` próprio. Comando: `node --test --test-timeout=120000 tests/workout-celebration-flow.test.mjs`. Os lados rodaram alternados (antigo, main, antigo, main…).

## Resultado

| Rodada | Máquina | antigo: falhas | main: falhas |
|---|---|---|---|
| 1 (13/12, 21:49–22:40) | **sobrecarregada**: outros 6 agentes rodando testes de navegador | **6/20** (30%) | **12/20** (60%) |
| 2 (14/12, 00:48–01:13) | **livre** | **0/20** | **0/20** |
| 3: reprodução com carga forçada (4 cópias do teste ao mesmo tempo, 3 vezes) | sobrecarregada de propósito | 12/12 | 12/12 |

Tipos de falha na rodada 1:

| Tipo | antigo | main |
|---|---|---|
| Tempo esgotado esperando a tela (teclado do PIN) | 6 | 5 |
| O Vite não subiu ou fechou antes de ficar pronto | 0 | 6 |
| XP errado no cenário "três conquistas" (+6.900 em vez de +5.400) | 0 | 1 (mais 1 junto com tempo esgotado) |

Na rodada 3 o "XP errado" apareceu **nos dois lados**:

- antigo: 1 de 12;
- main: 1 de 12, e 3 de 4 numa repetição com cópia do estado do navegador.

O "Vite não subiu" também apareceu nos dois (1 cada).

**Conclusão: é instabilidade antiga.** Falha nos dois lados, e só com a máquina sobrecarregada. Com a máquina livre: 0 falhas em 40 execuções. A diferença da rodada 1 (60% contra 30%) vem da carga, que variou ao longo da hora (as execuções da main ficaram mais lentas: 87–229 s contra ~37 s). Na rodada 3, com a mesma carga nos dois lados, o resultado empatou. O teste não foi desligado nem alterado.

## Causa do "XP errado"

Ela foi achada na rodada 3, guardando o estado do navegador no momento da falha.

1. O teste prepara o aluno com 9 treinos antigos (setembro de 2026) **e** com o marco de ativação das conquistas já gravado em setembro (`terra-conquistas-ativacoes-v1`).
2. Ao abrir, o app faz uma "hidratação" das conquistas. Ela registra em silêncio, sem XP nem aviso, o que o aluno já tinha ganhado antes.
3. Essa hidratação espera o histórico de treinos carregar. No servidor local do Cloudflare (workerd), o histórico vem de `/api/workout-history`. Com a máquina sobrecarregada, essa chamada demora.
4. Nesse meio tempo o teste digita o PIN e conclui o treino. A conclusão então avalia tudo de uma vez: os 10 treinos dão a conquista "Treinos concluídos" (marco 1), que deveria ter sido absorvida em silêncio. Ela entra como conquista nova: 4 × 1.500 + 900 = 6.900.

Isso **não perde nem corrompe dado**: a conquista existe de fato; só chegou com XP e aviso em vez de em silêncio. Também não trava o uso. No uso real o marco de ativação nasce na primeira conclusão do aluno, então não sobram conquistas antigas para absorver. A situação só aparece com o estado montado pelo teste ou numa carga muito lenta do histórico. Pela regra do lote, não foi corrigido no app.

Correção possível, fora deste lote: o teste esperar a hidratação terminar antes de concluir o treino. Por exemplo, esperar `terra-conquistas-inventario-v1` conter o aluno.

## Outras tentativas de reproduzir (não reproduziram)

- Fuso horário do Chrome forçado: `America/Sao_Paulo`, `Pacific/Kiritimati`, `America/Los_Angeles`, este último com a data local diferente da data UTC. Passou nos três; uma falha isolada de tempo esgotado em Los Angeles passou ao repetir.
- Processador do Chrome 12× mais lento (`Emulation.setCPUThrottlingRate`), 2 vezes: passou. A lentidão precisa estar no servidor (histórico), não só na página.

## Primeira falha de cada lado (rodada 1)

**antigo, execução 2.** Tempo esgotado esperando o teclado do PIN:

```
✖ uma conquista (25847.7951ms)
  Error: Timed out waiting for document.querySelector('.keypad')!==null
      at Object.waitFor (…/wt-antigo/tests/helpers/browser.mjs:142:193)
      at async enterWorkout (…/wt-antigo/tests/workout-celebration-flow.test.mjs:22:3)
      at async runScenario (…/wt-antigo/tests/workout-celebration-flow.test.mjs:50:5)
```

**main, execução 5.** XP errado:

```
✖ três conquistas (11561.5061ms)
  AssertionError [ERR_ASSERTION]: The input did not match the regular expression /5.400/. Input:
  '+-16 XPRecompensa: +6.900 XPTreino: +900 XP · Conquistas: +6.000 XPNível 4900 / 2.000 XP'
```

**main, primeira de "Vite não subiu"** (execução 8: `Vite exited before ready`; depois 12, 15, 16, 17 e 19: `Vite did not start`). O servidor local não ficou pronto em 120 s, com a máquina ocupada pelos outros agentes.
