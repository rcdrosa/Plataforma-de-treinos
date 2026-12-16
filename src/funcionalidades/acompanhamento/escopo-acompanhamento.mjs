import { can } from "../../app/controle-acesso.mjs";
import { authorizedAlunosForSession } from "../treinadores/perfis-treinador.mjs";

// C4: quem aparece no Acompanhamento. Professor administrador: todos os alunos ativos.
// Professor: só os alunos vinculados a ele. Os registros de treino seguem os mesmos alunos (pelo id).
// Regra pura: não lê o navegador.
export function escopoAcompanhamento({ role, perfilId, alunos = [], treinadores = [], registros = [] } = {}) {
  if (!can(role, "tracking:view")) return { alunos: [], registros: [] };
  const permitidos = authorizedAlunosForSession(Array.isArray(alunos) ? alunos : [], role, perfilId, Array.isArray(treinadores) ? treinadores : []);
  const ids = new Set(permitidos.map((item) => item.id));
  return {
    alunos: permitidos,
    registros: (Array.isArray(registros) ? registros : []).filter((registro) => ids.has(registro?.studentId)),
  };
}
