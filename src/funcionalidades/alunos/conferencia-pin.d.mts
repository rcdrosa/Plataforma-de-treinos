type Armazenamento = { getItem(chave: string): string | null; setItem(chave: string, valor: string): void; removeItem(chave: string): void };
type PerfilPin = { id?: unknown; role?: string; pin?: unknown } | null | undefined;
export type EstadoTentativasPin = { erros: number; bloqueadoAte: number; bloqueado: boolean; segundosRestantes: number };
export type ResultadoPin = EstadoTentativasPin & { resultado: "ok" | "errado" | "bloqueado"; precisaTrocar: boolean };

export const TENTATIVAS_PIN_KEY: "terra-tentativas-pin-v1";
export const MAX_ERROS_PIN: number;
export const BLOQUEIO_PIN_MS: number;
export const PIN_INICIAL_ADMINISTRADOR: string;
export function chavePerfilPin(perfil: PerfilPin): string;
export function segundosRestantesBloqueio(bloqueadoAte: number, agora: number): number;
export function lerBloqueioPin(storage: Armazenamento, chave: string): number;
export function estadoTentativasPin(storage: Armazenamento, chave: string, agora: number): EstadoTentativasPin;
export function registrarErroPin(storage: Armazenamento, chave: string, agora: number): EstadoTentativasPin;
export function zerarTentativasPin(storage: Armazenamento, chave: string, agora?: number): void;
export function pinAdministradorAtual(storage: Armazenamento): string;
export function precisaTrocarPinAdministrador(storage: Armazenamento): boolean;
export function validarNovoPinAdministrador(pin: unknown, confirmacao: unknown): { ok: true } | { ok: false; campo: "pin" | "confirmacao"; erro: string };
export function gravarPinAdministrador(storage: Armazenamento, pin: unknown, confirmacao: unknown):
  | { ok: true; documento: { version: 1; avatarId: string; pin: string } }
  | { ok: false; campo: "pin" | "confirmacao"; erro: string };
export function conferirPinPerfil(storage: Armazenamento, perfil: PerfilPin, candidato: unknown): boolean;
export function tentarPin(entrada: { storage: Armazenamento; perfil: PerfilPin; candidato: unknown; agora: number }): ResultadoPin;
