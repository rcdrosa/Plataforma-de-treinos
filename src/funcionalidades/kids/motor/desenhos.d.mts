type Ctx = CanvasRenderingContext2D;
export function desenharPersonagem(ctx: Ctx, atlas: CanvasImageSource | null, px: number, py: number, sc: number, direcao: number, quadro: number, silhueta: string | null): void;
export function atlasProvisorio(uni: HTMLImageElement | null, matiz: number): CanvasImageSource | null;
export function desenharMarcaParada(ctx: Ctx, x: number, y: number, sc: number, t: number): void;
export function desenharProfessor(ctx: Ctx, x: number, y: number, sc: number, t: number, img: HTMLImageElement | null, tira?: { img: CanvasImageSource; quadros: number; quadro: number } | null, ajuste?: { escala?: number; descerPx?: number }): void;
export function desenharBau(g: Ctx, x: number, y: number, aberto: boolean, brilho: number, img?: HTMLImageElement | null, imgAberto?: HTMLImageElement | null): void;
export function desenharMonstro(g: Ctx, x: number, y: number, t: number, bioma: string, estado: string, img?: HTMLImageElement | null): void;
export function desenharFigurinha(g: Ctx, x: number, y: number, t: number, img?: HTMLImageElement | null): void;
export function desenharQuadro(g: CanvasRenderingContext2D, img: CanvasImageSource, quadros: number, i: number, x: number, yPes: number, altura: number, alpha?: number): void;
