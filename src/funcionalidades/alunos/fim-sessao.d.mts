type SessaoDaAba = { getItem(chave: string): string | null; setItem(chave: string, valor: string): void; removeItem(chave: string): void };

export const AVISO_SESSAO_ENCERRADA_TEXTO: "Sessão encerrada";
export function enderecoAposTreino(base?: string): string;
export function lerAvisoSessaoEncerrada(search: string | null | undefined): boolean;
export function enderecoSemAviso(pathname: string, search: string, hash?: string): string | null;
export function limparEnderecoDoTreino(entrada: { janela: { history: { state: unknown; replaceState(state: unknown, unused: string, url: string): void } }; sessionStorage: SessaoDaAba; base?: string }): void;
export function encerrarSessaoAposTreino(entrada: { sessionStorage: SessaoDaAba; location: { assign(url: string): void }; base?: string }): void;
export const ESPERA_FECHAR_ABA_MS: number;
export function encerrarSessaoFechandoAba(entrada: { janela: { close(): void; readonly closed: boolean; setTimeout?: (f: () => void, ms: number) => unknown }; sessionStorage: SessaoDaAba; location: { assign(url: string): void }; base?: string; espera?: number; agendar?: (f: () => void, ms: number) => unknown }): void;
