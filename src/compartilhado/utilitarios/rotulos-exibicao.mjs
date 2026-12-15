// Mapas de EXIBIÇÃO: valor legado gravado -> texto que o usuário lê.
// Só muda o que aparece na tela; o valor gravado (perfil, catálogo, histórico) não é migrado.
// Cada área edita apenas a sua seção.

// === SEÇÃO: cargos e apresentação (perfis do Mestre e dos treinadores) ===
// Valores gravados nos perfis (presentation, roleLabel, className) continuam com o texto antigo;
// só a exibição troca. Valor desconhecido (por exemplo, um nome digitado) volta como está.
const CARGOS_EXIBICAO = {
  "Conselheiro": "Treinador",
  "Conselheira": "Treinadora",
  "Mentor da Guilda": "Treinador",
  "Mentora da Guilda": "Treinadora",
  "Mestre da Guilda": "Mestre",
  "Comandante da Forja": "Mestre da Terra",
};

export function rotuloCargoExibicao(valor) {
  return Object.prototype.hasOwnProperty.call(CARGOS_EXIBICAO, valor) ? CARGOS_EXIBICAO[valor] : valor;
}

// === SEÇÃO: pontos, temporada e avatar ===

// === SEÇÃO: conquistas (metas, grupos, reconhecimentos) ===
// Catálogos já gravados no navegador mantêm "da família X" nas descrições; só a exibição troca.
export function descricaoConquistaExibicao(texto) {
  return typeof texto === "string" ? texto.replace(/\bda família /g, "do grupo ") : texto;
}

// === SEÇÃO: níveis de treino e treinos de demonstração ===
