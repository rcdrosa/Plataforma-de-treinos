export function estadoNoMinimapa(cena: string, visitadas: Record<string, boolean> | null | undefined, abertos?: readonly string[]): "fechado" | "visitado" | "escondido";
export function layoutMinimapa(largura: number, altura: number): {
  cena: number;
  alturaCena: number;
  gap: number;
  x: number;
  y: number;
  largura: number;
  altura: number;
};
