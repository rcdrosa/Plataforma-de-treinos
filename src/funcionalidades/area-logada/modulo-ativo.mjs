// Módulo aberto na Área logada (menu dos 3 módulos). Fica só na sessão do navegador (sessionStorage):
// quem abre um módulo continua nele ao recarregar; voltar ao menu exige o PIN do administrador.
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

/** true quando o endereço é a raiz do site (sem rota nem parâmetros): a única tela que mostra o menu. */
export function enderecoDaRaiz(pathname, search, base = "") {
  const caminho = base && pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
  return caminho.replace(/\/+$/, "") === "" && !(search || "").replace(/^\?/, "");
}
