export declare const VERSAO_MINIMA_KEY: "terra-versao-minima-v1";
export declare const VERSAO_DADOS_APP: number;
export declare function versaoExigida(raw: string | null | undefined): number;
export declare function exigeVersaoMaior(raw: string | null | undefined, versaoApp?: number): boolean;
export declare function versaoDesatualizadaAgora(): boolean;
export declare function marcarVersaoDesatualizada(): void;
export declare function assinarVersaoDesatualizada(ouvinte: () => void): () => void;
export declare function esquecerVersaoDesatualizadaParaTeste(): void;
export declare function conferirVersaoMinimaGuardada(storage: Pick<Storage, "getItem">, versaoApp?: number): "desatualizada" | "ok";
export declare function garantirVersaoMinima(
  storage: Pick<Storage, "getItem" | "setItem">,
  versaoApp?: number,
): "desatualizada" | "gravou" | "ok";
