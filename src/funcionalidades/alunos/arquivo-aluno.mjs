// Arquivar, restaurar e excluir de vez um aluno (C11/C12 do lote regras-ricardo-lgpd).
//
// C11: para alunos há um só estado fora da lista: "Arquivado". Ele substitui "desativar" e "quarentena".
//   Decisão de formato (sem chave nova, sem renomear campo): arquivado = { active: false, quarantined: true }.
//   Os mesmos campos de antes; quem já filtrava por active/quarantined continua certo.
//   Migração: aluno com active=false e fora da quarentena (o antigo "desativado") vira arquivado.
// C12: "Excluir de vez" (só de dentro dos arquivados) troca o nome por "Aluno removido NNN" e tira apelido,
//   PIN e vínculo com professor. O registro do aluno continua em terra-alunos (anônimo, com removedNumber e
//   removedAt) para o número ser estável e único e para os treinos, cargas e frequência continuarem ligados
//   ao mesmo id. Ver excluirAlunoDeVez abaixo.

const ehObjeto = (valor) => Boolean(valor) && typeof valor === "object" && !Array.isArray(valor);

/** Excluído de vez (anônimo): tem o número de "Aluno removido NNN". */
export function alunoExcluido(perfil) {
  return ehObjeto(perfil) && Number.isInteger(perfil.removedNumber) && perfil.removedNumber > 0;
}

/** Arquivado: fora da escolha de perfil, com todos os dados; pode ser restaurado. */
export function alunoArquivado(perfil) {
  return ehObjeto(perfil) && perfil.quarantined === true && !alunoExcluido(perfil);
}

/** Lista dos arquivados (sem os excluídos de vez). */
export function alunosArquivados(lista) {
  return (Array.isArray(lista) ? lista : []).filter(alunoArquivado);
}

/** C11, migração: o antigo "desativado" (active=false, fora da quarentena) vira arquivado. Pura e idempotente. */
export function arquivarDesativados(lista) {
  if (!Array.isArray(lista)) return { lista, mudou: false };
  let mudou = false;
  const saida = lista.map((perfil) => {
    if (!ehObjeto(perfil) || perfil.active !== false || perfil.quarantined === true) return perfil;
    mudou = true;
    return { ...perfil, quarantined: true };
  });
  return { lista: mudou ? saida : lista, mudou };
}

/** Arquiva o aluno pelo id (guarda tudo, com nome). Excluído de vez não muda. */
export function arquivarAluno(lista, id) {
  if (!Array.isArray(lista)) return lista;
  return lista.map((perfil) => (ehObjeto(perfil) && perfil.id === id && !alunoExcluido(perfil) ? { ...perfil, active: false, quarantined: true } : perfil));
}

/** Restaura um arquivado pelo id. Excluído de vez não volta. */
export function restaurarAluno(lista, id) {
  if (!Array.isArray(lista)) return lista;
  return lista.map((perfil) => (ehObjeto(perfil) && perfil.id === id && alunoArquivado(perfil) ? { ...perfil, active: true, quarantined: false } : perfil));
}
