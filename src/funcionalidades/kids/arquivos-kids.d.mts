import type { SupabaseClient } from "@supabase/supabase-js";

export type ItemLista = { nome: string; tamanho: number };
export type FonteArquivos = { listar(): Promise<ItemLista[]>; baixar(nome: string): Promise<Blob | null> };
export type Biblioteca = {
  tem(nome: string): boolean;
  url(nome: string): string | null;
  imagem(nome: string): Promise<HTMLImageElement | null>;
  esquecer(nome: string): void;
  bytes(nome: string): Promise<ArrayBuffer | null>;
  liberar(): void;
};

export const PASTA_DEPOSITO: string;
export const DEPOSITO: string;
export const CAMINHO_LOCAL: string;
export function nomeDeArquivoValido(nome: unknown): boolean;
export function tipoDoArquivo(nome: string): string | null;
export function arquivoNaoUsado(nome: string): boolean;
export function planoDeCarga(lista: ItemLista[], obrigatorios?: readonly string[]): { baixar: ItemLista[]; faltamObrigatorios: string[]; totalBytes: number };
export function baixarArquivos(fonte: FonteArquivos, aoProgresso?: (p: { feitos: number; total: number; nome: string }) => void, obrigatorios?: readonly string[]): Promise<Map<string, Blob>>;
export function fonteSupabase(supabase: SupabaseClient): FonteArquivos;
export function fonteLocal(base?: string, buscar?: (url: string) => Promise<Response>): FonteArquivos;
export function criarBiblioteca(blobs: Map<string, Blob>): Biblioteca;
