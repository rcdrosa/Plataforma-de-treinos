import type { SupabaseClient } from "@supabase/supabase-js";

export type ArquivoParaEnviar = { nome: string; tamanho: number; ler: () => Promise<Uint8Array | Blob> };
export const LIMITE_ARQUIVO: number;
export function separarArquivos<T extends { nome: string; tamanho: number }>(itens: T[]): { enviar: T[]; ignorados: string[]; recusados: Array<{ nome: string; motivo: string }> };
export function enviarArquivos(supabase: SupabaseClient, arquivos: ArquivoParaEnviar[], aoProgresso?: (p: { feitos: number; total: number; nome: string }) => void): Promise<{ enviados: string[]; falhas: Array<{ nome: string; motivo: string }> }>;
export function conferirEnvio(supabase: SupabaseClient, arquivos: Array<{ nome: string; tamanho: number }>): Promise<{ ok: boolean; erro?: string; faltando: string[]; tamanhoErrado: Array<{ nome: string; esperado: number; noDeposito: number }>; totalNoDeposito?: number }>;
