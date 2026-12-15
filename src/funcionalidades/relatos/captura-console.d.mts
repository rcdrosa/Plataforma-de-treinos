export type ErroCapturado = { nivel: string; texto: string; quando: string };
export declare function instalarCapturaConsole(alvo: Window): { ultimos: () => ErroCapturado[] };
