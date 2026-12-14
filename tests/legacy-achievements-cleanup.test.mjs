import assert from "node:assert/strict";
import test from "node:test";
import { LEGACY_CONQUISTAS_STORAGE_KEY, removeLegacyConquistas } from "../src/funcionalidades/gamificacao/limpeza-conquistas-legadas.mjs";

const protectedState={
  "terra-alunos":"profiles",
  "terra-historico-treinos":"history",
  "terra-planos-ciclo":"cycles",
  "terra-xp-recompensas-v1":"xp",
  "terra-conquistas-catalogo-v1":"catalog",
  "terra-conquistas-inventario-v1":"inventory",
  "terra-conquistas-ativacoes-v1":"activations",
  "terra-conquistas-notificacoes-v1":"notifications",
};
function storage(initial={}){const values=new Map(Object.entries(initial)),calls=[];return{values,calls,getItem(){throw new Error("cleanup must not read")},setItem(){throw new Error("cleanup must not write")},clear(){throw new Error("cleanup must not clear")},removeItem(key){calls.push(key);values.delete(key)}}}

test("remove exatamente a chave legada sem ler, interpretar, escrever ou limpar tudo",()=>{const store=storage({...protectedState,[LEGACY_CONQUISTAS_STORAGE_KEY]:"{invalid-private-data"});assert.deepEqual(removeLegacyConquistas(store),{removed:true});assert.deepEqual(store.calls,[LEGACY_CONQUISTAS_STORAGE_KEY]);assert.deepEqual(Object.fromEntries(store.values),protectedState)});
test("ausência da chave e chamadas repetidas são seguras e idempotentes",()=>{const store=storage(protectedState);assert.equal(removeLegacyConquistas(store).removed,true);assert.equal(removeLegacyConquistas(store).removed,true);assert.deepEqual(Object.fromEntries(store.values),protectedState)});
test("erro de acesso fica isolado e não escapa para interromper a inicialização",()=>{const store={removeItem(){throw new Error("denied")}};assert.doesNotThrow(()=>removeLegacyConquistas(store));assert.deepEqual(removeLegacyConquistas(store),{removed:false,reason:"storage-access-failed"})});
test("nome da chave antiga continua o do formato legado",()=>{assert.equal(LEGACY_CONQUISTAS_STORAGE_KEY,"rpg-terra-achievements")});
