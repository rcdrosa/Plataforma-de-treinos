// Leitura segura de um objeto usado como tabela (mapa de papéis, abas, níveis…) com chave que pode
// vir de fora (endereço, localStorage, backup, nuvem). `mapa[chave]` também devolve o que todo objeto
// herda ("constructor", "toString", "__proto__"…); aqui só vale propriedade do próprio objeto e chave de texto.
export function temPropria(mapa, chave) {
  return typeof chave === "string" && mapa !== null && typeof mapa === "object" && Object.hasOwn(mapa, chave);
}

/** Valor da propriedade própria, ou `undefined` se a chave não existir de verdade no objeto. */
export function propriaDe(mapa, chave) {
  return temPropria(mapa, chave) ? mapa[chave] : undefined;
}
