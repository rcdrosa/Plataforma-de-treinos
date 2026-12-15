import type { ErroCapturado } from "./captura-console.mjs";
export type PerfilRelato = { papel: string; id: string } | null;
export type Relato = { descricao: string; tela: string; url: string; perfil: PerfilRelato; navegador: Record<string, unknown> | null; console_erros: ErroCapturado[]; versao_app: string };
export declare const LIMITE_DESCRICAO: number;
export declare function limparEndereco(href: string): string;
export declare function perfilDaSessao(textoSessao: string | null): PerfilRelato;
export declare function montarRelato(entrada: { descricao: string; href: string; titulo: string; perfil: PerfilRelato; navegador: Record<string, unknown> | null; consoleErros: ErroCapturado[]; versao: string }): Relato;
export declare function relatoComoTexto(relato: Relato, agora?: Date): string;
