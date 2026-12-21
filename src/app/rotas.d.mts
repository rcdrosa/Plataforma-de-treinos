export const ABAS_TREINADOR: Readonly<Record<string, string>>;
export const ABAS_ALUNO: Readonly<Record<string, string>>;
export function baseDoSite(): string;
export function normalizarBase(base?: string): string;
export function enderecoComAba(pathname: string, abaInterna: string, base?: string): string | null;
export function lerRota(pathname: string, search: string, base?: string): URLSearchParams;
export function escreverRota(parametros: URLSearchParams | Record<string, string>, base?: string): string;
export function enderecoCanonico(pathname: string, search: string, base?: string): string | null;
export function canonicalizarEndereco(janela: { location: { pathname: string; search: string; hash: string }; history: { state: unknown; replaceState(state: unknown, unused: string, url: string): void } }, base?: string): string | null;
