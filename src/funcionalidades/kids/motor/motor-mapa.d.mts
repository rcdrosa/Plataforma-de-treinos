import type { Mapa, Parada } from "../sessao.mjs";

export type MotorMapa = {
  iniciar(): Promise<void>;
  pausar(): void;
  continuar(): void;
  desarmarParada(id: string): void;
  nevoaMudou(): void;
  readonly cenaAtual: string | null;
  irPara(cena: string, x: number, y: number): Promise<void>;
  destruir(): void;
};
export function criarEstadoMapa(inicio: { cena: string; x: number; y: number }): Mapa;
export function revelarMapaInteiro(mapa: Mapa): void;
export function criarMotorMapa(entrada: {
  canvas: HTMLCanvasElement;
  mapa: Mapa;
  arquivos: { imagem(nome: string): Promise<HTMLImageElement | null>; esquecer(nome: string): void };
  atlas: () => CanvasImageSource | null;
  opcoes: () => { raioNevoa: number; velocidade: number; professor: HTMLImageElement | null };
  paradas: (cena: string) => Parada[];
  professorVisivel: () => boolean;
  aoEvento: (ev: { tipo: string; id?: string; cena?: string; mensagem?: string }) => void;
}): MotorMapa;
