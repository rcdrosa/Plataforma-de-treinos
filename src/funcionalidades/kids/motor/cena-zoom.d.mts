export type CenaZoom = {
  definir(m: { amaldicoado?: boolean; bauAberto?: boolean; monstro?: "presente" | "derrotado" | "foi-embora" }): void;
  readonly fase: string;
  destruir(): void;
};
export function criarCenaZoom(entrada: {
  canvas: HTMLCanvasElement;
  fundo: CanvasImageSource | null;
  fundoMaldito: CanvasImageSource | null;
  parada: { tipo: string; bioma: string };
  cena?: { caminho: number[][]; evento: number[] };
  atlas: CanvasImageSource | null;
  artes?: { bau?: HTMLImageElement | null; bauAberto?: HTMLImageElement | null; monstro?: HTMLImageElement | null; figurinha?: HTMLImageElement | null; monstroBase?: HTMLImageElement | null; monstroDerrotado?: HTMLImageElement | null };
  jaChegou?: boolean;
  aoPronto?: () => void;
}): CenaZoom;
export function versaoMaldita(fonte: CanvasImageSource): HTMLCanvasElement;
export function recorteDoCenario(cenario: CanvasImageSource, x: number, y: number, maldito?: boolean): HTMLCanvasElement;
