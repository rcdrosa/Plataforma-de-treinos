// C14 (regra do Ricardo): cada professor edita só os treinos que criou; o professor administrador edita todos.
// O criador fica no próprio treino, no campo `createdById` (dentro de terra-biblioteca-treinos: sem chave nova).
// Treino antigo, sem o campo, conta como do professor administrador. Versão antiga do app só ignora o campo.

/** Marca guardada em createdById quando quem cria é o professor administrador (é o id do perfil dele). */
export const CRIADOR_ADMINISTRADOR = "guild-master";

/** F5: quem pode remover treino da biblioteca (não mudou: só o professor administrador). */
export const MENSAGEM_REMOVER_TREINO = "Só o professor administrador pode remover treinos.";
/** @param {string|null|undefined} role */
export function podeRemoverTreino(role) {
  return role === "guild-master";
}

/** Aviso na tela quando o professor tenta editar um treino que não criou. */
export const MENSAGEM_TREINO_DE_OUTRO_PROFESSOR = "Este treino foi criado por outro professor. Só quem o criou ou o professor administrador pode editá-lo. Use Duplicar para ter uma cópia sua.";

/**
 * Quem está usando o painel: o professor administrador (guild-master) ou o professor (counselor) pelo id do perfil.
 * @param {string|null|undefined} role
 * @param {string|null|undefined} profileId
 * @returns {{ role: string, id: string }}
 */
export function autorDaSessao(role, profileId) {
  if (role === "guild-master") return { role, id: CRIADOR_ADMINISTRADOR };
  return { role: typeof role === "string" ? role : "", id: typeof profileId === "string" ? profileId.trim() : "" };
}

/** @param {{ createdById?: unknown } | null | undefined} treino */
export function criadorDoTreino(treino) {
  const valor = treino?.createdById;
  return typeof valor === "string" && valor.trim() ? valor.trim() : CRIADOR_ADMINISTRADOR;
}

/**
 * @param {{ role?: string, id?: string } | null | undefined} autor
 * @param {{ createdById?: unknown } | null | undefined} treino
 */
export function podeEditarTreino(autor, treino) {
  if (autor?.role === "guild-master") return true;
  if (autor?.role !== "counselor") return false;
  const id = typeof autor.id === "string" ? autor.id.trim() : "";
  return Boolean(id) && criadorDoTreino(treino) === id;
}

/**
 * O valor de createdById para um treino novo (ou cópia) feito por este autor; null quando não dá para saber.
 * @param {{ role?: string, id?: string } | null | undefined} autor
 */
export function criadorParaNovoTreino(autor) {
  if (autor?.role === "guild-master") return CRIADOR_ADMINISTRADOR;
  if (autor?.role === "counselor" && typeof autor.id === "string" && autor.id.trim()) return autor.id.trim();
  return null;
}
