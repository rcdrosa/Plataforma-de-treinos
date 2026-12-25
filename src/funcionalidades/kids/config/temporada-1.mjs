// Jogo Kids — Temporada 1: TODA a configuração trocável do jogo num arquivo só.
//
// Dados SINTÉTICOS por enquanto (exercícios de Agilidade e Coordenação, lugares do mundo real, charadas, tarefinhas,
// personagens provisórios). Para trocar: edite as listas abaixo; o código lê tudo daqui.
//
// Coordenadas: sempre em pixels do cenário de 1672 x 941 (o tamanho de vila.png, gelo.png...), com (0,0) no canto
// superior esquerdo. Os testes (tests/kids-mapa.test.mjs) conferem que cada lugar de parada fica sobre o caminho
// e é alcançável a partir da entrada do bioma.

export const TEMPORADA = 1;

/** Cenas do mapa. `musica` e `musicaMonstro`: arquivos do depósito; se faltarem, a cena fica em silêncio. */
export const CENAS = Object.freeze([
  { id: "vila", nome: "Vila", musica: "vila_musica.mp3" },
  { id: "gelo", nome: "Gelo", musica: "gelo_musica.mp3", musicaMonstro: "gelo_monstro.mp3" },
  { id: "floresta", nome: "Floresta", musica: "floresta_musica.mp3", musicaMonstro: "floresta_monstro.mp3" },
  { id: "deserto", nome: "Deserto", musica: "deserto_musica.mp3", musicaMonstro: "deserto_monstro.mp3" },
  { id: "pantano", nome: "Pântano", musica: "pantano_musica.mp3", musicaMonstro: "pantano_monstro.mp3" },
]);
/** Biomas onde ficam as paradas (a Vila é só para passear). */
export const BIOMAS = Object.freeze(["gelo", "floresta", "deserto", "pantano"]);

/** Começo de toda sessão: na Vila, perto da fonte. */
export const INICIO = Object.freeze({ cena: "vila", x: 836, y: 620 });

/**
 * Saídas pela borda (as do protótipo). s = lado (N, S, E, W); c = centro da passagem na borda (x para N/S, y para
 * E/W); to = cena de destino; ex, ey = onde o personagem chega na outra cena.
 */
export const SAIDAS = Object.freeze({
  vila: [
    { s: "N", c: 837, to: "gelo", ex: 826, ey: 941 - 30 },
    { s: "E", c: 463, to: "floresta", ex: 30, ey: 463 },
    { s: "S", c: 831, to: "deserto", ex: 841, ey: 30 },
    { s: "W", c: 462, to: "pantano", ex: 1672 - 30, ey: 452 },
  ],
  gelo: [{ s: "S", c: 826, to: "vila", ex: 837, ey: 30 }],
  floresta: [{ s: "W", c: 463, to: "vila", ex: 1672 - 30, ey: 463 }],
  deserto: [{ s: "N", c: 841, to: "vila", ex: 831, ey: 941 - 30 }],
  pantano: [{ s: "E", c: 440, to: "vila", ex: 30, ey: 462 }],
});

/** Minimapa em cruz: coluna e linha de cada cena. */
export const MINIMAPA = Object.freeze({ vila: [1, 1], gelo: [1, 0], floresta: [2, 1], deserto: [1, 2], pantano: [0, 1] });

/** Professor Terra: aparece na fonte da Vila quando a missão termina. Arquivo: professor_terra.png. */
export const PROFESSOR_TERRA = Object.freeze({ cena: "vila", x: 838, y: 546, raioConversa: 30 });

/**
 * LUGARES DAS PARADAS (provisórios; o Vinicius marca os definitivos). Formato de cada lugar:
 *   { n: número do lugar no bioma (1, 2, 3...), x, y: ponto sobre o caminho, nome: descrição para quem marca }
 * O arquivo da área de zoom do lugar é zoom_<bioma>_<n>.jpg (e zoom_<bioma>_<n>_maldito.jpg). Sem o arquivo, o jogo
 * usa um recorte ampliado do próprio cenário em volta do ponto (e, amaldiçoado, o mesmo recorte escurecido).
 * Opcional `cena`: só para lugares com arte de zoom própria; descreve a chegada na imagem de zoom (em px de 1920x1080):
 *   caminho: pontos por onde o personagem entra; evento: onde o baú/monstro aparece.
 */
/**
 * A chegada nas artes de zoom do pacote v3 (zoom_floresta_1, zoom_gelo_2, zoom_deserto_6, zoom_pantano_3): as quatro
 * têm o mesmo enquadramento das ruínas (trilha de pedra do canto de cima à direita até a clareira; no Pântano ela
 * passa pela ponte), conferido nas quatro imagens em 22/12/2026. Os lugares no mapa (x, y) não mudaram.
 */
const CENA_RUINAS = Object.freeze({ caminho: [[1930, 120], [1760, 300], [1560, 470], [1330, 640], [1130, 770]], evento: [880, 690] });

export const LUGARES_PARADA = Object.freeze({
  gelo: [
    { n: 1, x: 80, y: 274, nome: "beira oeste" },
    { n: 2, x: 1574, y: 256, nome: "canto nordeste", cena: CENA_RUINAS },
    { n: 3, x: 1484, y: 712, nome: "sudeste" },
    { n: 4, x: 218, y: 688, nome: "sudoeste" },
    { n: 5, x: 476, y: 166, nome: "noroeste" },
    { n: 6, x: 998, y: 70, nome: "topo" },
  ],
  floresta: [
    {
      n: 1, x: 602, y: 250, nome: "clareira das ruínas", cena: CENA_RUINAS,
    },
    { n: 2, x: 1472, y: 220, nome: "círculo de pedras (nordeste)" },
    { n: 3, x: 1430, y: 634, nome: "tronco caído (sudeste)" },
    { n: 4, x: 1130, y: 226, nome: "trilha do norte" },
    { n: 5, x: 386, y: 784, nome: "sudoeste" },
    { n: 6, x: 422, y: 460, nome: "curva oeste" },
  ],
  deserto: [
    { n: 1, x: 206, y: 754, nome: "sudoeste" },
    { n: 2, x: 1508, y: 568, nome: "leste" },
    { n: 3, x: 992, y: 868, nome: "sul" },
    { n: 4, x: 230, y: 214, nome: "noroeste" },
    { n: 5, x: 626, y: 640, nome: "centro-sul" },
    { n: 6, x: 1454, y: 88, nome: "nordeste", cena: CENA_RUINAS },
  ],
  pantano: [
    { n: 1, x: 260, y: 298, nome: "noroeste" },
    { n: 2, x: 710, y: 838, nome: "sul" },
    { n: 3, x: 836, y: 232, nome: "norte", cena: CENA_RUINAS },
    { n: 4, x: 1160, y: 868, nome: "sudeste" },
    { n: 5, x: 572, y: 496, nome: "centro-oeste" },
    { n: 6, x: 974, y: 562, nome: "centro" },
  ],
});
/** Distância (px do cenário) em que o personagem "chega" numa parada. */
export const RAIO_PARADA = 22;

/** Tipos de exercício e as listas de cada tipo (Força é a do Ricardo; Agilidade e Coordenação: sintéticas). */
export const TIPOS_EXERCICIO = Object.freeze({
  "Força": ["Agachamento", "Remada", "Barra"],
  "Agilidade": ["Corrida de ida e volta", "Polichinelo", "Pular corda", "Skipping (joelho alto)"],
  "Coordenação": ["Equilíbrio num pé só (segundos)", "Arremesso de bola na parede", "Amarelinha", "Bola de uma mão para a outra"],
});
/** Máximo de BLOCOS num treino (o dado mostra 1..N+2 num D20). Antes dos blocos (relato de 23/12/2026 02:26) era o
 *  máximo de exercícios; o nome ficou para não mexer em quem já o usa. */
export const MAX_EXERCICIOS = 20;
export const MAX_BLOCOS = MAX_EXERCICIOS;
/** Um bloco tem de 1 a MAX_SERIES séries e de 1 a MAX_EXERCICIOS_POR_BLOCO exercícios (decisão do Vinicius, 24/12/2026). */
export const MAX_SERIES = 10;
export const MAX_EXERCICIOS_POR_BLOCO = 8;

// ---- Planeta Terrinha (21/12/2026): padrões propostos; o Vinicius pode trocar qualquer um destes números.

/** Dado da missão: sempre um D20; as faces mostram 1..N+2 repetidos e o dado cai sempre em N (REGRAS v3, seção 7). */
export const DADO_FACES = 20;
/** Padrão proposto, o Vinicius pode trocar: baús = arredondar para cima (N x fracaoBaus), monstros = o resto, +1 figurinha. */
export const DIVISAO_MISSAO = Object.freeze({ fracaoBaus: 0.5 });
/** Padrão proposto, o Vinicius pode trocar: o cenário volta ao normal também quando o monstro vai embora ("Siga sua jornada"). */
export const AMALDICOADO_VOLTA_SE_MONSTRO_VAI_EMBORA = true;
/** Padrão proposto, o Vinicius pode trocar: força do véu roxo sobre o bioma no mapa enquanto tiver monstro não enfrentado (0 a 1). */
export const VEU_ROXO_NO_MAPA = 0.15;
/** Padrão proposto, o Vinicius pode trocar: o Professor Terrinha na fonte faz estes exercícios em ciclo (voltas de cada um, quadros por segundo). */
export const CICLO_TERRINHA = Object.freeze({ exercicios: Object.freeze(["flexao", "polichinelo", "barra", "agua"]), voltas: 2, quadrosPorSegundo: 8 });

/**
 * Personagens da temporada. Arquivo final: personagem_<id>.png (atlas 8 direções x 6 quadros de 160 px, igual ao
 * uni.png). Enquanto o arquivo não existe, usa `provisorio`: o uni.png com a cor girada (`matiz`, em graus).
 */
export const PERSONAGENS = Object.freeze([
  { id: "unicornio", nome: "Unicórnio", provisorio: { de: "uni.png", matiz: 0 } },
  { id: "unicornio-azul", nome: "Unicórnio Azul", provisorio: { de: "uni.png", matiz: 190 } },
  { id: "unicornio-verde", nome: "Unicórnio Verde", provisorio: { de: "uni.png", matiz: 100 } },
  { id: "unicornio-dourado", nome: "Unicórnio Dourado", provisorio: { de: "uni.png", matiz: 40 } },
]);

/**
 * Lugares do mundo real para os baús (SINTÉTICOS): a charada leva ao lugar; lá a criança acha a senha de 2 dígitos.
 * O Vinicius manda a lista real; as charadas ficam aqui.
 */
export const LUGARES_REAIS = Object.freeze([
  { id: "tv", lugar: "embaixo da TV", charada: "Onde mora o desenho animado? Olhe embaixo dela!", senha: "37" },
  { id: "geladeira", lugar: "na porta da geladeira", charada: "Sou fria por dentro e guardo o lanche. Procure na minha porta!", senha: "52" },
  { id: "tapete", lugar: "embaixo do tapete", charada: "Todo mundo pisa em mim e eu não reclamo. Olhe embaixo de mim!", senha: "18" },
  { id: "almofada", lugar: "atrás da almofada do sofá", charada: "Sou fofinha e fico no sofá. Olhe atrás de mim!", senha: "64" },
  { id: "porta", lugar: "atrás da porta do quarto", charada: "Abro e fecho o dia inteiro. Olhe atrás de mim!", senha: "29" },
  { id: "vaso", lugar: "perto do vaso de planta", charada: "Tenho folhas mas não sou livro. Procure perto de mim!", senha: "73" },
  { id: "estante", lugar: "na prateleira mais baixa da estante", charada: "Guardo livros em degraus. Olhe no meu degrau mais baixo!", senha: "45" },
  { id: "cadeira", lugar: "embaixo da cadeira da mesa", charada: "Tenho quatro pernas e não ando. Olhe embaixo de mim!", senha: "81" },
]);

/** Tarefinhas de quem perde a 1ª partida contra o monstro (NÃO contam como exercício do treino). */
export const TAREFINHAS = Object.freeze([
  "Ache um objeto verde e mostre para o professor.",
  "Faça 10 polichinelos.",
  "Ache um objeto que comece com a letra C.",
  "Dê 5 pulos de sapo.",
  "Equilibre-se num pé só e conte até 10.",
  "Ache algo redondo.",
  "Faça 5 agachamentos bem devagar.",
  "Imite um bicho da floresta por 10 segundos.",
  "Ache um objeto azul.",
  "Dê uma volta correndo em volta da sala.",
  "Toque nos pés 10 vezes.",
  "Ache algo macio.",
]);

/**
 * Pedra, papel e tesoura: jogadas PRÉ-GRAVADAS do monstro (não é ao vivo). Uma sequência é sorteada por encontro e
 * lida em ordem, uma letra por jogada (empates também gastam uma). P = pedra, A = papel, T = tesoura.
 */
export const SEQUENCIAS_MONSTRO = Object.freeze([
  "PATPTAAP", "TAPPATTA", "APTTPAPT", "PPATAPTT", "ATPAPTPA", "TTAPPATP", "APAPTTPA", "PTTAAPPT",
  "TPAATPAP", "AATPPTAT", "PAPTATPP", "TATPAPAT", "PPTAATPA", "ATTPAPPT", "TPPATAAP", "APTPTAPA",
  "PATAPTTP", "TAAPTPAT", "APPTATPA", "PTAPATTA", "TPTAPAPP", "AAPTTPAT", "PTPATAAP", "ATAPPTTP",
  "TPAPATAT", "APTATPPA", "PPAATTPA", "TATAPPTP", "APPATTAP", "PTATPAAT", "TAPATPPA", "ATPPTAAT",
  "PAATPTPT", "TTPAAPTA", "APATTPPA", "PTPTAAPA",
]);

/** Névoa: raio em células de 8 px do cenário (o que abre em volta do personagem). */
export const NEVOA = Object.freeze({ min: 6, max: 30, padrao: 15 });
/** Névoa gentil: com 80% de uma estrutura (ou do caminho em volta dela) já visto, a estrutura inteira aparece. */
export const NEVOA_GENTIL_LIMIAR = 0.8;

/** Velocidade do personagem (px do cenário por segundo). O "modo teste" deixa subir até `maxTeste`. */
export const VELOCIDADE = Object.freeze({ padrao: 70, maxTeste: 420 });

/** Arquivos que o jogo precisa (sem eles não abre) e os opcionais (sem eles usa provisório ou fica sem). */
export const ARQUIVOS_OBRIGATORIOS = Object.freeze(["vila_ia.webp", "gelo_ia.webp", "floresta_ia.webp", "deserto_ia.webp", "pantano_ia.webp", "uni.png"]);
