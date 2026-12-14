# Roteiros da verificação final (Etapa 8)

Scripts usados nos portões da Etapa 8 (14/12/2026). Não fazem parte do app nem da suíte de testes.
Rodam com o Chrome (`TERRA_CHROME_PATH`) e uma pasta de trabalho (`TERRA_RODADA_DIR`, padrão: pasta atual) com
`sites/antigo/Plataforma-de-treinos` (build do Pages da `main`) e `sites/novo/Plataforma-de-treinos` (build desta branch),
ambos com `TERRA_PAGES_SEM_NUVEM=1`.

- `servidor.mjs` — serve uma pasta como o GitHub Pages (caminho desconhecido devolve o `404.html`).
- `captura.mjs <url> <pasta> <1440|390>` — mesmo roteiro da Etapa 0: 19 telas, texto (`innerText`) e imagem.
- `comparar.mjs <pasta A> <pasta B> <saída>` — texto byte a byte e pixels.
- `portao3.mjs` — migração: site antigo gera dados, site novo no mesmo navegador e endereço.
- `portao4.mjs` — backup: restaura o `.rpgterra` de demonstração nos dois sites e o backup novo num navegador limpo.
- `portao5.mjs <url novo> <url antigo>` — rotas novas (F5), links antigos, rotas inválidas e botões de voltar.
