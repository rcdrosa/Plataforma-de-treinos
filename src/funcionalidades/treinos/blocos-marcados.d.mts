interface Armazenamento { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void; }
export interface SessaoDoTreino { alunoId: string | undefined; treinoId: string; prescricao: string; forma: string; }
export declare const BLOCOS_MARCADOS_KEY: "terra-blocos-marcados-v1";
export declare function formaDosBlocos(blocos: unknown): string;
export declare function guardarBlocosMarcados(storage: Armazenamento, sessao: SessaoDoTreino, blocos: string[]): void;
export declare function lerBlocosMarcados(storage: Pick<Armazenamento, "getItem">, sessao: SessaoDoTreino): string[];
export declare function descartarBlocosMarcados(storage: Armazenamento, alunoId: string | undefined): void;
