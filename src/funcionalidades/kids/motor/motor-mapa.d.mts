import type { Mapa, Parada } from "../sessao.mjs";

export type MotorMapa = {
  iniciar(): Promise<void>;
  pausar(): void;
  continuar(): void;
  desarmarParada(id: string): void;
  nevoaMudou(): void;
  readonly cenaAtual: string | null;
  irPara(cena: string, x: number, y: number): Promise<void>;
  readonly posicao: { cena: string; x: number; y: number };
  readonly iris: number;
  readonly veuRoxo: number;
  readonly professorQuadro: string;
  /** Os bichinhos desenhados no último quadro ("<id da parada>:<quadro>"). */
  readonly bichinhosDesenhados: string[];
  readonly paradasDesenhadas: string[] | null;
  readonly avisoSaida: string | null;
  readonly avisosSaida: number;
  readonly minimapa: Record<string, "fechado" | "visitado" | "escondido">;
  readonly nevoaNaTela: boolean;
  nevoaEm(cena: string, x: number, y: number): number | null;
  pontoDaTela(px: number, py: number): { x: number; y: number };
  destruir(): void;
};
export const IRIS_SEGUNDOS: number;
export const ALTURA_BICHINHO: number;
export const AVISO_SAIDA_FECHADA: string;
export const AVISO_SEGUNDOS: number;
export function criarEstadoMapa(inicio: { cena: string; x: number; y: number }): Mapa;
export function revelarMapaInteiro(mapa: Mapa): void;
export function criarMotorMapa(entrada: {
  canvas: HTMLCanvasElement;
  mapa: Mapa;
  arquivos: { imagem(nome: string): Promise<HTMLImageElement | null>; esquecer(nome: string): void };
  atlas: () => CanvasImageSource | null;
  opcoes: () => { raioNevoa: number; velocidade: number; professor: HTMLImageElement | null; biomasAbertos?: readonly string[]; professorTiras?: Record<string, HTMLImageElement | null> | null; bichinhoTiras?: Record<string, HTMLImageElement | null> | null; professorDesenho?: { cicloSempre: boolean; escala: number; descerPx: number } | null };
  paradas: (cena: string) => Parada[];
  professorVisivel: () => boolean;
  aoEvento: (ev: { tipo: string; id?: string; cena?: string; mensagem?: string }) => void;
  /** Os monstros derrotados da cena (o bichinho fica no mapa). */
  bichinhos?: (cena: string) => Array<{ id: string; x: number; y: number; bioma: string }>;
}): MotorMapa;
