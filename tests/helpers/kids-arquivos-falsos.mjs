// Arquivos FALSOS do Jogo Kids para os testes de navegador: imagens PNG de uma cor só, geradas numa pasta
// temporária FORA do repositório (o repositório é público; a arte de verdade só existe no depósito privado).
// Os cenários levam o nome .webp com conteúdo PNG: o Chrome reconhece a imagem pelo conteúdo.
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import zlib from "node:zlib";

function bloco(tipo, dados) {
  const tamanho = Buffer.alloc(4); tamanho.writeUInt32BE(dados.length);
  const corpo = Buffer.concat([Buffer.from(tipo, "ascii"), dados]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(corpo) >>> 0);
  return Buffer.concat([tamanho, corpo, crc]);
}

/** PNG RGBA de uma cor só (largura × altura). */
export function pngDeUmaCor(largura, altura, [r, g, b, a = 255]) {
  const cab = Buffer.alloc(13);
  cab.writeUInt32BE(largura, 0); cab.writeUInt32BE(altura, 4);
  cab[8] = 8; cab[9] = 6; cab[10] = 0; cab[11] = 0; cab[12] = 0;
  const linha = Buffer.alloc(1 + largura * 4);
  for (let x = 0; x < largura; x += 1) linha.set([r, g, b, a], 1 + x * 4);
  const cru = Buffer.concat(Array.from({ length: altura }, () => linha));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco("IHDR", cab), bloco("IDAT", zlib.deflateSync(cru)), bloco("IEND", Buffer.alloc(0))]);
}

/** Cria a pasta com os 6 arquivos obrigatórios (sem músicas nem zooms: o jogo usa os provisórios). Devolve o caminho. */
export async function criarPastaKidsFalsa() {
  const pasta = await mkdtemp(join(tmpdir(), "terra-kids-falso-"));
  const cenarios = { vila: [96, 160, 90], gelo: [200, 220, 240], floresta: [40, 110, 50], deserto: [220, 190, 120], pantano: [70, 90, 60] };
  for (const [cena, cor] of Object.entries(cenarios)) await writeFile(join(pasta, `${cena}_ia.webp`), pngDeUmaCor(836, 470, cor));
  // atlas do personagem: 6 colunas × 8 linhas de quadros de 160 px
  await writeFile(join(pasta, "uni.png"), pngDeUmaCor(960, 1280, [250, 250, 255]));
  return pasta;
}

/**
 * MP3 DE VERDADE e curto (MPEG-1 Layer III, 44,1 kHz, 128 kbit/s, mono), só silêncio: `quadros` quadros de 417 bytes
 * (~26 ms cada; 80 quadros ≈ 2 s). Feito aqui, sem música do pacote (o repositório é público).
 */
export function mp3Silencioso(quadros = 80) {
  const quadro = Buffer.alloc(417);
  quadro.set([0xff, 0xfb, 0x90, 0xc4]);
  return Buffer.concat(Array.from({ length: quadros }, () => quadro));
}

/** Tiras FALSAS do pacote v3 (6 quadros de uma cor só) para o monstro de cada bioma e o unicórnio do jokenpô. */
export async function criarTirasFalsas(pasta) {
  const cores = { gelo: [90, 170, 230], floresta: [120, 80, 200], deserto: [210, 150, 60], pantano: [80, 150, 70] };
  for (const [bioma, cor] of Object.entries(cores)) {
    for (const tira of ["base", "jokenpo", "reacoes", "derrotado"]) await writeFile(join(pasta, `monstro_${bioma}_${tira}.png`), pngDeUmaCor(6 * 60, 60, cor));
  }
  for (const tira of ["jokenpo", "reacoes"]) await writeFile(join(pasta, `unicornio_${tira}.png`), pngDeUmaCor(6 * 40, 50, [250, 200, 230]));
}

/** Tiras FALSAS do Professor Terrinha e da comemoração (com as máscaras), de uma cor só. */
export async function criarTirasTerrinhaFalsas(pasta) {
  await writeFile(join(pasta, "terrinha_base.png"), pngDeUmaCor(7 * 31, 48, [60, 140, 80]));
  for (const ex of ["flexao", "polichinelo", "barra", "agua"]) await writeFile(join(pasta, `terrinha_${ex}.png`), pngDeUmaCor(6 * 40, 48, [60, 140, 80]));
  await writeFile(join(pasta, "terrinha_comemoracao_highfive.png"), pngDeUmaCor(6 * 56, 45, [240, 120, 200]));
  await writeFile(join(pasta, "terrinha_comemoracao_highfive_mascara.png"), pngDeUmaCor(6 * 56, 45, [255, 255, 255]));
  await writeFile(join(pasta, "terrinha_comemoracao_poses.png"), pngDeUmaCor(2 * 58, 70, [240, 120, 200]));
  await writeFile(join(pasta, "terrinha_comemoracao_poses_mascara.png"), pngDeUmaCor(2 * 58, 70, [255, 255, 255]));
}
