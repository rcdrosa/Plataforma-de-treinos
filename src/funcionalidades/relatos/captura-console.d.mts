export type ErroCapturado = { nivel: string; texto: string; quando: string };
export declare function removerEmails(texto: unknown): string;
export declare function instalarCapturaConsole(alvo: Window): { ultimos: () => ErroCapturado[] };
export declare function registrarDiagnostico(alvo: unknown, texto: string): void;
