// Tipos dos mapas de exibição (ver rotulos-exibicao.mjs).
export {};
export function descricaoConquistaExibicao<T>(texto: T): T;

// Cargos e apresentação: valor legado gravado -> texto exibido.
export function rotuloCargoExibicao<T>(valor: T): T | string;
