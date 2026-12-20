import type { Mascara } from "./mascara.mjs";
import type { Estrutura } from "./nevoa.mjs";

export function mascarasDaCena(cena: string): Promise<{ andar: Mascara; embaixo: Mascara | null; estruturas: Estrutura[] }>;
