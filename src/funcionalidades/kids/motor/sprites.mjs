// Planeta Terrinha: as TIRAS de quadros do pacote v3 (referencias/SPRITES.md) e que quadro mostrar em cada momento.
// Regras puras (sem navegador): quem desenha é cena-zoom.mjs e PedraPapelTesoura.tsx.
// Cada tira é horizontal, com quadros do mesmo tamanho: quadro i ocupa x = i*largura .. (i+1)*largura. A largura do
// quadro sai da largura da imagem dividida pelo número de quadros (não depende do tamanho exato de cada arquivo).

/** Quantos quadros tem cada tira (o nome do arquivo sem o bioma: monstro_<bioma>_base.png -> "monstro_base"). */
export const QUADROS = Object.freeze({
  monstro_base: 6, monstro_jokenpo: 6, monstro_reacoes: 6, monstro_derrotado: 6,
  unicornio_jokenpo: 6, unicornio_reacoes: 6,
  terrinha_base: 7, terrinha_flexao: 6, terrinha_polichinelo: 6, terrinha_barra: 6, terrinha_agua: 6,
  terrinha_comemoracao_highfive: 6, terrinha_comemoracao_poses: 2,
});

/** Nomes dos arquivos das tiras do monstro de um bioma. */
export function arquivosDoMonstro(bioma) {
  return { base: `monstro_${bioma}_base.png`, jokenpo: `monstro_${bioma}_jokenpo.png`, reacoes: `monstro_${bioma}_reacoes.png`, derrotado: `monstro_${bioma}_derrotado.png` };
}

/** O retângulo do quadro `i` numa tira de `quadros` quadros com a imagem de `largura` x `altura` px. */
export function recorteDoQuadro(largura, altura, quadros, i) {
  const sw = largura / quadros;
  const q = Math.max(0, Math.min(quadros - 1, Math.floor(i)));
  return { sx: q * sw, sy: 0, sw, sh: altura };
}

export const ALTURA_MONSTRO = 300; // px numa cena de 1920 x 1080
const RUGIDO = [0.1, 1.2]; // segundos depois de o monstro aparecer
const QUADRO_DERROTA = 0.42; // segundos por quadro da tira "derrotado"
const DESERTO_DERROTA = [0, 4, 5]; // os quadros 1 a 3 do deserto saíram ruins no recorte: poeira por código no lugar

/**
 * O monstro na área de zoom. `estado`: "presente" | "derrotado" | "foi-embora"; `t`: segundos desde que o monstro
 * apareceu (presente) ou desde a mudança de estado (derrotado, foi-embora).
 * Devolve { tira: "base" | "derrotado", quadro, alpha, poeira } (poeira: 0..1, só no deserto).
 */
export function quadroDoMonstroNaCena(estado, t, bioma) {
  if (estado === "derrotado") {
    const seq = bioma === "deserto" ? DESERTO_DERROTA : [0, 1, 2, 3, 4, 5];
    const k = Math.floor(t / QUADRO_DERROTA);
    const fim = seq.length * QUADRO_DERROTA + 0.8; // o último quadro (acena) fica um pouco e some em 0,6 s
    const alpha = t < fim ? 1 : Math.max(0, 1 - (t - fim) / 0.6);
    let poeira = 0;
    if (bioma === "deserto" && t > QUADRO_DERROTA * 0.5 && t < QUADRO_DERROTA * 2.2) poeira = Math.sin(((t - QUADRO_DERROTA * 0.5) / (QUADRO_DERROTA * 1.7)) * Math.PI);
    return { tira: "derrotado", quadro: seq[Math.min(seq.length - 1, k)], alpha, poeira };
  }
  if (estado === "foi-embora") return { tira: "base", quadro: 0, alpha: Math.max(0, 1 - t / 1.6), poeira: 0 };
  return { tira: "base", quadro: t >= RUGIDO[0] && t < RUGIDO[1] ? 1 : 0, alpha: 1, poeira: 0 };
}

/** O bichinho no mapa depois da emboscada: o último quadro da tira derrotada (acena; no Deserto o 5 também é o bom). */
export const QUADRO_BICHINHO = 5;
/** Quadro e respiração leve (até 3% de altura, um ciclo a cada ~2,9 s) do bichinho no mapa; `t` em segundos. */
export function quadroDoBichinho(t) {
  return { quadro: QUADRO_BICHINHO, escala: 1 + 0.03 * Math.sin(t * 2.2) };
}

export const BALANCA_MS = 900; // 3 sacudidas de 3 quadros
export const JOGADA_MS = 600; // a mão aberta antes da reação
const INDICE = Object.freeze({ pedra: 0, papel: 1, tesoura: 2 });

/**
 * Pedra, papel e tesoura animado. `etapa`: "balanca" | "revela"; `ms`: tempo desde o começo da etapa; `jogada`:
 * { crianca, monstro, resultado } (resultado para a criança: "vitoria" | "derrota" | "empate").
 * Devolve { monstro: { tira, quadro }, unicornio: { tira, quadro } } com tira "jokenpo" ou "reacoes".
 *   balança: os dois sacodem 3 vezes (quadros 0, 1, 2);
 *   revela: mostram a jogada (3 pedra, 4 papel, 5 tesoura); depois a reação: criança ganhou -> monstro triste
 *   (reações 3 a 5) e unicórnio feliz (0 a 2); monstro ganhou -> monstro ri (0 a 2) e unicórnio triste e depois
 *   corajoso (3 a 5). Empate: ficam na jogada.
 */
export function quadrosDoJokenpo(etapa, ms, jogada) {
  if (etapa === "balanca" || !jogada) {
    const q = Math.floor(Math.max(0, ms) / (BALANCA_MS / 9)) % 3;
    return { monstro: { tira: "jokenpo", quadro: q }, unicornio: { tira: "jokenpo", quadro: q } };
  }
  const mao = (j) => ({ tira: "jokenpo", quadro: 3 + (INDICE[j] ?? 0) });
  if (ms < JOGADA_MS || jogada.resultado === "empate") return { monstro: mao(jogada.monstro), unicornio: mao(jogada.crianca) };
  const k = Math.floor((ms - JOGADA_MS) / 330);
  const ri = { tira: "reacoes", quadro: k % 3 }; // 0, 1, 2 em volta
  const triste = { tira: "reacoes", quadro: 3 + Math.min(2, k) }; // 3, 4 e fica no 5
  return jogada.resultado === "vitoria" ? { monstro: triste, unicornio: ri } : { monstro: ri, unicornio: triste };
}
