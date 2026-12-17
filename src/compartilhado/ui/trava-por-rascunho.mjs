// F6 (segundo lote regras-ricardo-lgpd): trava síncrona presa ao rascunho que foi salvo.
// Num salvamento síncrono, soltar a trava no finally não protege: quando o segundo clique de um duplo clique
// chega, a trava já foi solta, mas a tela ainda não redesenhou e o rascunho é o ANTIGO. Aqui a trava lembra o
// objeto do rascunho salvo: o mesmo objeto não passa de novo; um rascunho novo (a tela redesenhou) passa.
// Em falha, quem chamou solta a trava para a pessoa poder tentar de novo.
export function criarTravaPorRascunho() {
  /** @type {unknown} */
  let salvo = null;
  return {
    /** @param {unknown} rascunho @returns {boolean} true se pode salvar (e a trava fica com este rascunho) */
    pegar(rascunho) {
      if (rascunho !== null && rascunho === salvo) return false;
      salvo = rascunho;
      return true;
    },
    soltar() {
      salvo = null;
    },
  };
}
