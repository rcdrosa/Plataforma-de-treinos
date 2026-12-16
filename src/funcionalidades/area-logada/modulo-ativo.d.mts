export const MODULO_KEY: string;
export const MODULOS: readonly string[];
export function lerModulo(storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null | undefined): string | null;
export function gravarModulo(storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null | undefined, modulo: string): void;
export function limparModulo(storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null | undefined): void;
export function irAoMenu(entrada: { sessionStorage: Pick<Storage, "getItem" | "setItem" | "removeItem">; location: { assign(url: string): void }; base?: string }): void;
export function enderecoDaRaiz(pathname: string, search: string, base?: string): boolean;
