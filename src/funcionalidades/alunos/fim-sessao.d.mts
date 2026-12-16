type SessaoDaAba = { getItem(chave: string): string | null; setItem(chave: string, valor: string): void; removeItem(chave: string): void };

export const AVISO_SESSAO_ENCERRADA_TEXTO: "Sessão encerrada";
export function enderecoAposTreino(base?: string): string;
export function lerAvisoSessaoEncerrada(search: string | null | undefined): boolean;
export function enderecoSemAviso(pathname: string, search: string, hash?: string): string | null;
export function encerrarSessaoAposTreino(entrada: { sessionStorage: SessaoDaAba; location: { assign(url: string): void }; base?: string }): void;
