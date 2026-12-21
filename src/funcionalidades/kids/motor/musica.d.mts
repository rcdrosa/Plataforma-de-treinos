export const CHAVE_MUSICA: string;
export type Musica = {
  readonly ligada: boolean;
  ligar(): void;
  desligar(): void;
  /** Clique ou tecla da criança: liga se ela não desligou pelo botão. */
  noGesto(): void;
  /** Avisa quando liga ou desliga; devolve a função que para de avisar. */
  ouvir(f: (ligada: boolean) => void): () => void;
  tocar(nome: string | null, rapido?: boolean): void;
  destruir(): void;
};
export function criarMusica(obterBytes: (nome: string) => Promise<ArrayBuffer | null>, preferencia?: { ler(): string | null; gravar(v: "ligada" | "desligada"): void } | null): Musica;
