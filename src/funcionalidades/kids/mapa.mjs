// Jogo Kids: máscaras de cada cena já decodificadas (com cache), para o jogo e para os testes.
import { propriaDe } from "../../compartilhado/utilitarios/propriedade-propria.mjs";
import { MASCARAS_CAMINHO, MASCARAS_EMBAIXO } from "./dados/mascaras-caminho.mjs";
import { decodificarMascara, unirMascaras } from "./mascara.mjs";
import { estruturasDaCena } from "./nevoa.mjs";

const cache = new Map();

/**
 * { andar, embaixo, estruturas } da cena: `andar` = caminho + trechos por baixo de pontes (onde se anda);
 * `embaixo` = só os trechos por baixo (o personagem aparece em silhueta); `estruturas` = para a névoa gentil.
 */
export function mascarasDaCena(cena) {
  if (!cache.has(cena)) {
    cache.set(cena, (async () => {
      const caminhoUri = propriaDe(MASCARAS_CAMINHO, cena);
      if (!caminhoUri) throw new Error(`cena sem máscara: ${cena}`);
      const caminho = await decodificarMascara(caminhoUri);
      const embaixoUri = propriaDe(MASCARAS_EMBAIXO, cena);
      const embaixo = embaixoUri ? await decodificarMascara(embaixoUri) : null;
      const andar = unirMascaras(caminho, embaixo);
      return { andar, embaixo, estruturas: estruturasDaCena(andar).estruturas };
    })());
  }
  return cache.get(cena);
}
