// Quantidade com o substantivo no singular ou no plural: contar(1, "bloco", "blocos") -> "1 bloco"; contar(2, ...) -> "2 blocos".
// Zero e valores fora de 1 usam o plural ("0 blocos"). Não é número: "1,0" também vale 1.
export function contar(quantidade, singular, plural) {
  const n = Number(quantidade);
  return `${quantidade} ${n === 1 ? singular : plural}`;
}
