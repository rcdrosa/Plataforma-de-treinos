export type Musica = {
  readonly ligada: boolean;
  ligar(): void;
  desligar(): void;
  tocar(nome: string | null, rapido?: boolean): void;
  destruir(): void;
};
export function criarMusica(obterBytes: (nome: string) => Promise<ArrayBuffer | null>): Musica;
