// Mapas de EXIBIÇÃO: valor legado gravado -> texto que o usuário lê.
// Só muda o que aparece na tela; o valor gravado (perfil, catálogo, histórico) não é migrado.
// Cada área edita apenas a sua seção.

// === SEÇÃO: cargos e apresentação (perfis do Mestre e dos treinadores) ===
// Valores gravados nos perfis (presentation, roleLabel, className) continuam com o texto antigo;
// só a exibição troca. Valor desconhecido (por exemplo, um nome digitado) volta como está.
// Lote modo-base-real (cargos): três cargos só — administrador, treinador (sem flexão de gênero) e aluno.
// "Professor" é o roleLabel que a normalização grava nos perfis de treinador (ROTULO_PROFESSOR): fica gravado, troca na tela.
const CARGOS_EXIBICAO = {
  "Conselheiro": "Treinador",
  "Conselheira": "Treinador",
  "Mentor da Guilda": "Treinador",
  "Mentora da Guilda": "Treinador",
  "Mentor": "Treinador",
  "Mentora": "Treinador",
  "Professor": "Treinador",
  "Professora": "Treinador",
  "Treinadora": "Treinador",
  "Mestre da Guilda": "Administrador",
  "Comandante da Forja": "Administrador",
  "Mestre": "Administrador",
  "Mestre da Terra": "Administrador",
  "Professor administrador": "Administrador",
  "Praticante": "Aluno",
};

export function rotuloCargoExibicao(valor) {
  return Object.prototype.hasOwnProperty.call(CARGOS_EXIBICAO, valor) ? CARGOS_EXIBICAO[valor] : valor;
}

// === SEÇÃO: pontos, temporada e avatar ===

// === SEÇÃO: conquistas (metas, grupos, reconhecimentos) ===
// Catálogos já gravados no navegador mantêm "da família X" nas descrições; só a exibição troca.
// Lote modo-base-real (cargos): "o praticante" (Café, Chá) aparece como "o aluno".
export function descricaoConquistaExibicao(texto) {
  return typeof texto === "string" ? texto.replace(/\bda família /g, "do grupo ").replace(/\bo praticante\b/g, "o aluno") : texto;
}

// === SEÇÃO: níveis de treino e treinos de demonstração ===
