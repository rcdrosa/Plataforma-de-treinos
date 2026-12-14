import assert from "node:assert/strict";
import test from "node:test";
import { normalizePickerSearch, prescricaoPickerGroups } from "../src/funcionalidades/treinos/seletor-prescricao.mjs";

test("busca ignora caixa e acentos sem alterar nomes", () => {
  const name = "Lendário Força";
  assert.equal(normalizePickerSearch(name), "lendario forca");
  assert.ok(normalizePickerSearch(name).includes(normalizePickerSearch("FORCA")));
  assert.equal(name, "Lendário Força");
});
test("agrupador preserva A–D, exclui duplicados e combina filtros", () => {
  const treinos = [
    {id:"a", name:"Força", tier:"escudeiro"},
    {id:"b", name:"Lendário", tier:"lendario"},
    {id:"c", name:"Outra Força", tier:"aventureiro"}
  ];
  const original = JSON.stringify(treinos);
  const groups = prescricaoPickerGroups(treinos, ["c","a"], "FORCA", "aventureiro", tier => tier);
  assert.deepEqual(groups.selected.map(item => item.id), ["c","a"]);
  assert.deepEqual(groups.available, []);
  const all = prescricaoPickerGroups(treinos, ["a"], "lendario", "lendario", tier => tier);
  assert.deepEqual(all.available.map(item => item.id), ["b"]);
  assert.equal(JSON.stringify(treinos), original);
});
