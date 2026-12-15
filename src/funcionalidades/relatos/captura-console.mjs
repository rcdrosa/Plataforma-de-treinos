// Guarda os últimos erros do navegador (console.error, console.warn, erros não tratados) para anexar
// ao relato de erro da fase de teste. Só guarda texto curto, em memória; nada sai daqui sozinho.
const MAX_ITENS = 10;
const MAX_TEXTO = 500;

const aparar = (texto) => String(texto).slice(0, MAX_TEXTO);
function emTexto(valor) {
  if (valor instanceof Error) return `${valor.name}: ${valor.message}`;
  if (typeof valor === "string") return valor;
  try { return JSON.stringify(valor); } catch { return String(valor); }
}

export function instalarCapturaConsole(alvo) {
  if (!alvo || alvo.__terraCapturaConsole) return alvo?.__terraCapturaConsole;
  const itens = [];
  const guardar = (nivel, texto) => {
    itens.push({ nivel, texto: aparar(texto), quando: new Date().toISOString() });
    if (itens.length > MAX_ITENS) itens.shift();
  };
  for (const nivel of ["error", "warn"]) {
    const original = alvo.console[nivel].bind(alvo.console);
    alvo.console[nivel] = (...argumentos) => {
      try { guardar(nivel, argumentos.map(emTexto).join(" ")); } catch { /* a captura nunca atrapalha o app */ }
      original(...argumentos);
    };
  }
  alvo.addEventListener("error", (evento) => guardar("erro-nao-tratado", evento?.message || emTexto(evento?.error)));
  alvo.addEventListener("unhandledrejection", (evento) => guardar("promessa-rejeitada", emTexto(evento?.reason)));
  const captura = { ultimos: () => itens.map((item) => ({ ...item })) };
  alvo.__terraCapturaConsole = captura;
  return captura;
}
