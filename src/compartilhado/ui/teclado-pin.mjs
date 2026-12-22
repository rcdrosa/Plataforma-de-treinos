// Teclado dos campos de PIN (PinFields): regras puras de qual tecla vira número (relato R3, 21/12/2026).
// - Números da linha de cima (key "0".."9") e do teclado numérico (code "Numpad0".."Numpad9": vale também com o
//   NumLock desligado, quando o navegador manda key "Insert", "End"... para essas teclas).
// - Com Ctrl, Alt ou Meta apertado, não: é atalho do navegador ou do sistema.
// - Shift + tecla da linha de cima que não dá número (ex.: "!"): não.

/** Número (texto "0".."9") que a tecla digita no PIN, ou null. `tecla`: { key, code, ctrlKey, altKey, metaKey }. */
export function digitoDaTecla(tecla) {
  if (!tecla || tecla.ctrlKey || tecla.altKey || tecla.metaKey) return null;
  if (typeof tecla.key === "string" && /^[0-9]$/.test(tecla.key)) return tecla.key;
  const numerico = /^Numpad([0-9])$/.exec(String(tecla.code ?? ""));
  return numerico ? numerico[1] : null;
}

const NAO_TEXTO = new Set(["checkbox", "radio", "button", "submit", "reset", "range", "color", "file", "image"]);

/**
 * O elemento recebe texto (caixa de texto, área de texto, lista ou campo editável)? Nesses casos as teclas são dele, não
 * do PIN (ex.: a caixa do "Registrar erro"). Botões, caixas de marcar e o fundo da página não recebem texto.
 */
export function campoDeTexto(el) {
  if (!el) return false;
  const tag = String(el.tagName || "").toUpperCase();
  if (tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable === true) return true;
  if (tag !== "INPUT") return false;
  return !NAO_TEXTO.has(String(el.type || "text").toLowerCase());
}
