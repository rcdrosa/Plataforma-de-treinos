// Módulo aberto na Área logada (menu dos 3 módulos). Fica só na sessão do navegador (sessionStorage):
// quem abre um módulo continua nele ao recarregar; voltar ao menu não pede PIN (D1, antes pedia o do administrador).
import { clearAccessSession } from "../treinadores/perfis-treinador.mjs";

export const MODULO_KEY = "terra-modulo-ativo-v1";
export const MODULOS = Object.freeze(["treinos", "educacional", "kids"]);

export function lerModulo(storage) {
  try {
    const valor = storage?.getItem?.(MODULO_KEY);
    return MODULOS.includes(valor) && valor !== "kids" ? valor : null;
  } catch { return null; }
}
export function gravarModulo(storage, modulo) {
  try { if (MODULOS.includes(modulo) && modulo !== "kids") storage?.setItem?.(MODULO_KEY, modulo); } catch { /* sem armazenamento: o menu aparece de novo */ }
}
export function limparModulo(storage) {
  try { storage?.removeItem?.(MODULO_KEY); } catch { /* nada a limpar */ }
}

/**
 * D1 (Ricardo): "← Menu", o ícone Terra, "Encerrar sessão" e o ícone de saída do painel do personagem levam
 * todos ao menu dos 3 módulos, sem PIN. Limpa o módulo e a sessão de acesso DESTA aba (sessionStorage; o portal
 * em outra aba não é afetado) e vai para a raiz do site.
 */
export function irAoMenu({ sessionStorage, location, base = "" }) {
  limparModulo(sessionStorage);
  try { clearAccessSession(sessionStorage); } catch { /* sem armazenamento: nada a limpar */ }
  location.assign(`${String(base || "").replace(/\/+$/, "")}/`);
}

/** true quando o endereço é a raiz do site (sem rota nem parâmetros): a única tela que mostra o menu. */
export function enderecoDaRaiz(pathname, search, base = "") {
  const caminho = base && pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
  return caminho.replace(/\/+$/, "") === "" && !(search || "").replace(/^\?/, "");
}
