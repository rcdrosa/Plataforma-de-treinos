// Jogo Kids: proteção dos efeitos de desenho. Um erro dentro de UM efeito (fumaça, rio, pássaros, raposas...) não
// pode parar o quadro inteiro: sem isto, a névoa, as paradas, o personagem e o minimapa deixavam de ser desenhados
// naquele quadro, e no servidor de desenvolvimento a janela "Unhandled Script Error" ficava por cima do jogo e
// prendia o teclado (relatos de 21/12/2026). O erro NÃO é escondido: vai para o console uma vez por efeito, com a
// pilha; nos quadros seguintes o efeito continua sendo tentado (se voltar a funcionar, volta a aparecer).

/**
 * Cria um protetor: `protegido(nome, desenhar)` roda `desenhar()`; se lançar, registra uma vez por `nome` (pelo
 * `registrar`, console.error por padrão) e segue. Devolve true se o efeito rodou sem erro.
 */
export function criarProtecao(registrar = (...a) => console.error(...a)) {
  const registrados = new Set();
  return function protegido(nome, desenhar) {
    try {
      desenhar();
      return true;
    } catch (erro) {
      if (!registrados.has(nome)) {
        registrados.add(nome);
        registrar(`[jogo kids] o efeito "${nome}" falhou e foi pulado (o jogo continua; este aviso aparece uma vez):`, erro);
      }
      return false;
    }
  };
}
