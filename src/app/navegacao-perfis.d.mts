export const ABA_NOVA: Readonly<{ target: "_blank"; rel: "noopener" }>;
export function enderecoDoPerfil(perfil: { id?: unknown; role?: string } | null | undefined, base?: string): string | null;
export const AVISO_POPUP_BLOQUEADO: "Permita janelas pop-up para abrir a consulta";
export function abrirAbaDaConsulta<T>(abrir: (url: string, alvo: string) => T | null | undefined, url: string): { filha: T; aviso: "" } | { filha: null; aviso: string };
export function enderecoVoltarAoAcompanhamento(
  entrada?: { sessao?: { role?: string; profileId?: string } | null; abaDoAluno?: boolean },
  base?: string,
): string | null;
