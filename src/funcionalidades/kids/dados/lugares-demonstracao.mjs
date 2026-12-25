// ============================== DEMONSTRAÇÃO ==============================
// Lista de DEMONSTRAÇÃO dos lugares dos baús: 8 lugares INVENTADOS (charada e senha de mentira), para testar o jogo
// sem a lista privada. NÃO é a lista real: a real fica só no banco (tabela kids_lugares_reais, 009), importada da
// planilha na aba Baús, e nunca entra no repositório (que é público), nem em teste, documento ou captura.
// Usada quando: o 009 ainda não foi aplicado; o modo local ainda não recebeu uma lista; o professor clica em «Usar
// lista de demonstração» na aba Baús; e pelos testes. Os ids são os da lista sintética de antes (LUGARES_REAIS da
// config, que saiu): a partida salva antes deste lote abre e fecha igual.
export const LUGARES_DEMONSTRACAO = Object.freeze([
  { id: "tv", lugar: "embaixo da TV", charada: "Onde mora o desenho animado? Olhe embaixo dela!", senha: "37" },
  { id: "geladeira", lugar: "na porta da geladeira", charada: "Sou fria por dentro e guardo o lanche. Procure na minha porta!", senha: "52" },
  { id: "tapete", lugar: "embaixo do tapete", charada: "Todo mundo pisa em mim e eu não reclamo. Olhe embaixo de mim!", senha: "18" },
  { id: "almofada", lugar: "atrás da almofada do sofá", charada: "Sou fofinha e fico no sofá. Olhe atrás de mim!", senha: "64" },
  { id: "porta", lugar: "atrás da porta do quarto", charada: "Abro e fecho o dia inteiro. Olhe atrás de mim!", senha: "29" },
  { id: "vaso", lugar: "perto do vaso de planta", charada: "Tenho folhas mas não sou livro. Procure perto de mim!", senha: "73" },
  { id: "estante", lugar: "na prateleira mais baixa da estante", charada: "Guardo livros em degraus. Olhe no meu degrau mais baixo!", senha: "45" },
  { id: "cadeira", lugar: "embaixo da cadeira da mesa", charada: "Tenho quatro pernas e não ando. Olhe embaixo de mim!", senha: "81" },
].map((l) => Object.freeze(l)));
