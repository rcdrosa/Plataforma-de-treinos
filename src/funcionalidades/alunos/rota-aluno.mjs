// C2 (Ricardo): qual aluno o endereço /aluno/<id> (ou o link antigo ?praticante=<nome>) abre.
// Só abre aluno ATIVO e com PIN de 4 números guardado. Inexistente, arquivado ou removido de vez vira
// "nao-encontrado" (a tela mostra "Aluno não encontrado"). Nunca monta um aluno a partir do endereço
// (o antigo aluno fantasma com PIN 0000) e nunca cai no primeiro aluno da lista.
import { alunoArquivado, alunoExcluido } from "./arquivo-aluno.mjs";

const NADA = Object.freeze({ estado: "sem-rota", aluno: null });

/** O aluno pode ser aberto por endereço? */
export function alunoAbreNaRota(aluno) {
  return Boolean(aluno) && typeof aluno === "object"
    && aluno.active !== false && aluno.quarantined !== true
    && !alunoArquivado(aluno) && !alunoExcluido(aluno)
    && typeof aluno.pin === "string" && /^\d{4}$/.test(aluno.pin);
}

/** rota: { id, name } vindos do endereço (texto de fora: só comparação exata, nunca chave de objeto). */
export function resolverAlunoDaRota(rota, alunos) {
  const id = typeof rota?.id === "string" ? rota.id : "";
  const nome = typeof rota?.name === "string" ? rota.name : "";
  if (!id && !nome) return { ...NADA };
  const lista = Array.isArray(alunos) ? alunos : [];
  const candidatos = id
    ? lista.filter((aluno) => aluno?.id === id)
    : lista.filter((aluno) => aluno?.name === nome && alunoAbreNaRota(aluno));
  // pelo nome (link antigo) só abre quando há exatamente um aluno ativo com esse nome: não adivinha
  if (candidatos.length !== 1 || !alunoAbreNaRota(candidatos[0])) return { estado: "nao-encontrado", aluno: null };
  return { estado: "encontrado", aluno: candidatos[0] };
}
