export declare const ULTIMA_COPIA_KEY: "terra-ultima-copia-v1";
export declare const DIAS_PARA_AVISO_COPIA: 30;
export declare function registrarUltimaCopia(storage: { setItem(key: string, value: string): void }, data: Date): void;
export declare function registrarCopiaGerada(storage: { setItem(key: string, value: string): void }, resultado: { payloadSummary?: { createdAt?: unknown } } | null | undefined, agora?: Date): void;
export declare function lerUltimaCopia(storage: { getItem(key: string): string | null }): string | null;
export declare function situacaoUltimaCopia(geradaEm: string | null, agora?: Date): { dias: number | null; texto: string; atrasada: boolean };
