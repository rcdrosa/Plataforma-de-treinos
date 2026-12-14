# Estabilidade do teste da celebração (`tests/navegador-celebracao-treino.test.mjs`)

O que mudou no teste: (1) as pausas fixas de 100 ms entre dígitos do PIN viraram esperas por condição (cada dígito aparece nos campos; depois o perfil abre) e os limites subiram de 15 s para 60–120 s; (2) ganhou o cenário "três conquistas com histórico remoto lento" (leitura do histórico atrasada 6 s), que reproduz a causa do "+6.900 XP". No app, `completeTreino` passou a esperar a absorção silenciosa das conquistas antigas (ver `PROVAS.md`).

Ambiente: Linux, Chrome `/usr/bin/google-chrome`, dado de demonstração. O servidor é o Vite local.

| Situação | Execuções | Resultado | Tempo por execução |
|---|---|---|---|
| A. isoladas | 15 | **15 passaram, 0 falharam** (6 de 6 cenários em todas) | 24 a 27 s |
| B. dentro de `npm run test:navegador` (11 arquivos, 46 testes) | 5 | **5 passaram, 0 falharam** (a suíte de navegador inteira: 46 de 46 em todas) | 268 a 318 s a suíte |
| C. sob carga: 3 cópias do teste ao mesmo tempo | 5 rodadas = 15 execuções | **15 passaram, 0 falharam** | 42 a 46 s |

Limite deste resultado, dito sem enfeite: a "carga" daqui foi moderada (as execuções ficaram ~75% mais lentas, de ~25 s para ~45 s). A sobrecarga do dia 13/12, que chegou a derrubar 60% das execuções (`docs/limpeza-testes/INSTABILIDADE.md`), não foi reproduzida; esta máquina estava livre. O que ficou provado é a parte determinística: com a leitura do histórico atrasada 6 s, o cenário novo falhava (`+6.900`) e agora passa (`+5.400`). Se o "Vite não subiu" voltar numa máquina muito carregada, é a infraestrutura de teste (`startViteApp`), não o app.

A execução A1 a A15 e B1 rodaram antes de a máquina de nuvem reiniciar; B2 a B5 e C1 a C5 depois (o código era o mesmo, commit `0162e7c`).
