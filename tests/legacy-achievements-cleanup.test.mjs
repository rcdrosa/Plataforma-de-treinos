import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { LEGACY_ACHIEVEMENTS_STORAGE_KEY, removeLegacyAchievements } from "../app/legacy-achievements-cleanup.mjs";

const protectedState={
  "rpg-terra-practitioners":"profiles",
  "rpg-terra-workout-history":"history",
  "rpg-terra-cycle-plans":"cycles",
  "rpg-terra-xp-reward-state-v1":"xp",
  "rpg-terra-achievement-catalog-v1":"catalog",
  "rpg-terra-achievement-inventory-v1":"inventory",
  "rpg-terra-achievement-activations-v1":"activations",
  "rpg-terra-achievement-notifications-v1":"notifications",
};
function storage(initial={}){const values=new Map(Object.entries(initial)),calls=[];return{values,calls,getItem(){throw new Error("cleanup must not read")},setItem(){throw new Error("cleanup must not write")},clear(){throw new Error("cleanup must not clear")},removeItem(key){calls.push(key);values.delete(key)}}}

test("remove exatamente a chave legada sem ler, interpretar, escrever ou limpar tudo",()=>{const store=storage({...protectedState,[LEGACY_ACHIEVEMENTS_STORAGE_KEY]:"{invalid-private-data"});assert.deepEqual(removeLegacyAchievements(store),{removed:true});assert.deepEqual(store.calls,[LEGACY_ACHIEVEMENTS_STORAGE_KEY]);assert.deepEqual(Object.fromEntries(store.values),protectedState)});
test("ausência da chave e chamadas repetidas são seguras e idempotentes",()=>{const store=storage(protectedState);assert.equal(removeLegacyAchievements(store).removed,true);assert.equal(removeLegacyAchievements(store).removed,true);assert.deepEqual(Object.fromEntries(store.values),protectedState)});
test("erro de acesso fica isolado e não escapa para interromper a inicialização",()=>{const store={removeItem(){throw new Error("denied")}};assert.doesNotThrow(()=>removeLegacyAchievements(store));assert.deepEqual(removeLegacyAchievements(store),{removed:false,reason:"storage-access-failed"})});
test("limpeza não acessa sessionStorage nem IndexedDB e usa somente removeItem",async()=>{const source=await readFile(new URL("../app/legacy-achievements-cleanup.mjs",import.meta.url),"utf8");assert.doesNotMatch(source,/getItem|setItem|clear\(|JSON\.parse|sessionStorage|indexedDB|localStorage|Object\.keys|for\s*\(/);assert.match(source,/storage\.removeItem\(LEGACY_ACHIEVEMENTS_STORAGE_KEY\)/)});
test("aplicação executa a limpeza no cliente sem criar interface ou marcador",async()=>{const [page,source]=await Promise.all([readFile(new URL("../app/page.tsx",import.meta.url),"utf8"),readFile(new URL("../app/legacy-achievements-cleanup.mjs",import.meta.url),"utf8")]);assert.match(page,/removeLegacyAchievements\(window\.localStorage\)/);assert.doesNotMatch(source,/<button|<section|migration|marker/i)});
test("sistemas atuais e dados protegidos continuam disponíveis",async()=>{const page=await readFile(new URL("../app/page.tsx",import.meta.url),"utf8");for(const marker of ["MasterAchievementLibrary","PractitionerAchievementGallery","AchievementNotificationDialog","initializeXpRewardBaseline","practitionerRegistrationDraft","chooseProjectedWorkout"])assert.match(page,new RegExp(marker))});
test("nome da chave antiga fica limitado ao adaptador e a estes testes",async()=>{const adapter=await readFile(new URL("../app/legacy-achievements-cleanup.mjs",import.meta.url),"utf8");assert.match(adapter,new RegExp(LEGACY_ACHIEVEMENTS_STORAGE_KEY));assert.equal(LEGACY_ACHIEVEMENTS_STORAGE_KEY,"rpg-terra-achievements")});
