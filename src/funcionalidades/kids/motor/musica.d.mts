export const CHAVE_MUSICA: string;
export type EstadoMusica = "tocando" | "desligada" | "sem-musica" | "bloqueada";
export type Musica = {
  readonly ligada: boolean;
  /** O que o botão mostra. */
  readonly estado: EstadoMusica;
  /** Para os testes: o estado do AudioContext e a faixa que está tocando. */
  readonly diagnostico: { ac: string | null; faixa: string | null };
  ligar(): void;
  desligar(): void;
  /** Clique ou tecla da criança: liga se ela não desligou pelo botão. */
  noGesto(): void;
  /** Avisa quando liga, desliga ou o estado muda; devolve a função que para de avisar. */
  ouvir(f: (ligada: boolean, estado: EstadoMusica) => void): () => void;
  tocar(nome: string | null, rapido?: boolean): void;
  destruir(): void;
};
export function criarMusica(obterBytes: (nome: string) => Promise<ArrayBuffer | null>, preferencia?: { ler(): string | null; gravar(v: "ligada" | "desligada"): void } | null, existe?: ((nome: string) => boolean) | null): Musica;
