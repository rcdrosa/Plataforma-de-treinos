export const ABA_NOVA: Readonly<{ target: "_blank"; rel: "noopener" }>;
export function enderecoDoPerfil(perfil: { id?: unknown; role?: string } | null | undefined, base?: string): string | null;
export function enderecoVoltarAoAcompanhamento(
  entrada?: { sessao?: { role?: string; profileId?: string } | null; abaDoAluno?: boolean },
  base?: string,
): string | null;
