export declare function migracaoConcluida(storage: Storage): boolean;
export declare function migrarNavegador(options: { storage: Storage; indexedDB?: IDBFactory; cryptoApi?: Crypto; recoveryStore?: unknown; now?: () => Date }): Promise<{ status: "ja-migrado" | "migrado"; copiadas: [string, string][] }>;
