# Jogo Kids: artes e músicas que faltam (Temporada 1)

Enquanto um arquivo não existe, o jogo usa uma versão **provisória**, sem erro. Quando o arquivo chegar, basta
colocá-lo na pasta `arquivos-do-jogo` com o nome exato abaixo e rodar de novo:

```
npm.cmd run kids:enviar -- "<pasta arquivos-do-jogo>"
```

O jogo passa a usá-lo na próxima vez que abrir. Não é preciso mudar código.

**Regras dos nomes:** só minúsculas, números, `_` e `-`; extensão `.png`, `.webp`, `.jpg` ou `.mp3`. No máximo 20 MB
por arquivo (é o limite do depósito). **Nunca** coloque estes arquivos dentro da pasta do repositório nem em `public/`:
o repositório é público.

## Artes

| Arquivo | Tamanho | Formato | Para que serve | Provisório hoje? |
| --- | --- | --- | --- | --- |
| `personagem_unicornio.png`, `personagem_unicornio-azul.png`, `personagem_unicornio-verde.png`, `personagem_unicornio-dourado.png` | 960 × 1280 (6 colunas × 8 linhas de quadros de 160 × 160; linhas: S, N, L, O, SE, SO, NE, NO; os pés na linha 150 de cada quadro, como no `uni.png`) | PNG com transparência | O bichinho que a criança escolhe, andando no mapa | **Sim**: o `uni.png` com a cor girada (azul, verde, dourado) |
| `monstro_<bioma>_base.png`, `_jokenpo.png`, `_reacoes.png`, `_derrotado.png` (pacote v3: **já existem** para os 4 biomas) | tiras de 6 quadros (ver `referencias/SPRITES.md`); desenhado com 300 px de altura na área de zoom, 1920 × 1080 | PNG com transparência | Floresta: árvore de raízes; Gelo: yeti; Deserto: golem de pedra; Pântano: jacaré. Ruge ao chegar, jokenpô animado, reações e derrota (`motor/sprites.mjs`) | **Sim**: sem a `_base`, o monstrinho desenhado com a cor do bioma; sem as tiras do jokenpô, as mãozinhas ✊✋✌️ |
| `unicornio_jokenpo.png`, `unicornio_reacoes.png` (pacote v3: **já existem**) | tiras de 6 quadros | PNG com transparência | O unicórnio no jokenpô, com a cor girada pelo `matiz` do personagem | **Sim**: as mãozinhas |
| `bau.png` e `bau_aberto.png` | ~440 px de altura (desenhado com 220 px) | PNG com transparência | O baú fechado e aberto na área de zoom | **Sim**: baú desenhado |
| `professor_terra.png` | ~128 px de altura, em pé, de frente (desenhado com 32 px de cenário, ~96 px na tela) | PNG com transparência | O Professor Terra na fonte da Vila | **Sim**: figura simples com o "!" pulando |
| `figurinha.png` | ~440 × 440 (desenhada com 220 px) | PNG com transparência | A figurinha encontrada | **Sim**: estrela desenhada |
| `zoom_<bioma>_<n>.jpg` | 1920 × 1080 ou maior, 16:9 (o que existe tem 2720 × 1530) | JPG | O fundo da área de zoom de cada lugar de parada (`n` de 1 a 6, ver `config/temporada-1.mjs` › `LUGARES_PARADA`) | **Sim**, menos `zoom_floresta_1`, `zoom_gelo_2`, `zoom_deserto_6` e `zoom_pantano_3`: um recorte ampliado do cenário em volta do lugar |
| `zoom_<bioma>_<n>_maldito.jpg` | igual ao de cima | JPG | A mesma cena amaldiçoada (quando há monstro) | **Sim**, menos os `_maldito` dos 4 lugares acima: a versão escura e roxa do fundo |

Lugares de zoom que faltam (20): `zoom_gelo_1`, `zoom_gelo_3` a `zoom_gelo_6`, `zoom_floresta_2` a `zoom_floresta_6`,
`zoom_deserto_1` a `zoom_deserto_5`, `zoom_pantano_1`, `zoom_pantano_2`, `zoom_pantano_4` a `zoom_pantano_6`; cada um com
o seu `_maldito`. Os 4 que existem têm o mesmo enquadramento das ruínas e usam a mesma chegada (`CENA_RUINAS` em
`config/temporada-1.mjs`): o personagem entra pela trilha de pedra do canto de cima à direita e o evento aparece na clareira.

A maldição entra e sai em ~1 s (cross-fade entre `zoom_…` e `zoom_…_maldito`). Ela sai quando o monstro é derrotado e,
com `AMALDICOADO_VOLTA_SE_MONSTRO_VAI_EMBORA = true` (padrão), também quando ele vai embora. No mapa, o bioma com monstro
ainda não enfrentado fica com um véu roxo (`VEU_ROXO_NO_MAPA`, 0,15).
O nome de cada lugar está em `src/funcionalidades/kids/config/temporada-1.mjs`; os pontos são provisórios
(o Vinicius marca os definitivos).

## Músicas

| Arquivo | Formato | Para que serve | Provisório hoje? |
| --- | --- | --- | --- |
| `deserto_musica.mp3` | MP3, em loop | Música do Deserto | **Sim**: silêncio |
| `deserto_monstro.mp3` | MP3, em loop | Música do monstro do Deserto | **Sim**: silêncio |
| `pantano_musica.mp3` | MP3, em loop | Música do Pântano | **Sim**: silêncio |
| `pantano_monstro.mp3` | MP3, em loop | Música do monstro do Pântano | **Sim**: silêncio |

Já existem e vão para o depósito: `vila_musica.mp3`, `gelo_musica.mp3`, `gelo_monstro.mp3`, `floresta_musica.mp3`,
`floresta_monstro.mp3`.

## O que já existe e não falta

`vila_ia.webp`, `gelo_ia.webp`, `floresta_ia.webp`, `deserto_ia.webp`, `pantano_ia.webp` (cenários; obrigatórios),
`uni.png` (atlas do unicórnio; obrigatório), `aves.png`, `fox_192.png`, `erm_192.png` (bichos da Vila e do Gelo),
`thumb_*.jpg` (miniaturas do minimapa), `zoom_floresta_1`, `zoom_gelo_2`, `zoom_deserto_6`, `zoom_pantano_3` (e os `_maldito`),
as tiras dos monstros e do unicórnio, e as do Professor Terrinha (`terrinha_*.png`).

Os cenários originais (`vila.png`, `gelo.png`, `floresta.png`, `deserto.png`, `pantano.png`) e o `vila_walk.png`
**não vão** para o depósito: o caminho de cada cenário já está no código (`src/funcionalidades/kids/dados/mascaras-caminho.mjs`,
gerado por `scripts/kids-extrair-mascaras.mjs`) e o jogo usa só as versões `_ia.webp`.
