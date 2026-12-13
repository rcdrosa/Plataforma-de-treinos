import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {allowedTrainerTab} from "../app/access-control.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

test("oito abas do Mestre ficam no menu lateral em três grupos, com contadores, estado ativo e permissões",async()=>{
  const page=await readAppSource();
  const tabs=page.split('<nav className="admin-tabs gr-trainer-nav" aria-label="Abas administrativas">')[1].split("</nav>")[0];
  const ids=[...tabs.matchAll(/allowedTrainerTab\(currentRole,"([^"]+)"\)/g)].map(match=>match[1]);
  assert.deepEqual(ids,["tracking","workouts","exercises","achievements","avatars","practitioners","teachers","security"]);
  assert.deepEqual([...tabs.matchAll(/<p className="gr-trainer-group">([^<]+)<\/p>/g)].map(match=>match[1]),["Dia a dia","Biblioteca","Gestão"]);
  assert.equal((tabs.match(/className=\{adminTab ===/g)||[]).length,8);
  assert.equal((tabs.match(/<b>\{/g)||[]).length,7);
  assert(ids.every(id=>allowedTrainerTab("guild-master",id)));
  assert.equal(allowedTrainerTab("counselor","security"),false);
  assert.match(tabs,/onClick=\{\(\) => changeTrainerTab\("tracking"\)\}/);
});
test("menu lateral de 256 px ao lado do conteúdo e foco visível",async()=>{
  const css=await readFile(new URL("../app/styles/grimorio/telas.css",import.meta.url),"utf8"),tokens=await readFile(new URL("../app/styles/grimorio/tokens.css",import.meta.url),"utf8");
  assert.match(css,/\.admin-modal\.gr-trainer\.trainer-page\{display:grid;grid-template-columns:256px minmax\(0,1fr\)/);
  assert.match(css,/\.gr-trainer \.gr-trainer-nav,\.role-guild-master \.gr-trainer-nav\{display:grid;grid-template-columns:1fr/);
  assert.match(tokens,/:focus-visible\{\s*outline:3px solid var\(--bronze\)!important;outline-offset:2px/);
});
test("Acompanhamento conserva a estrutura funcional e amplia textos auxiliares",async()=>{
  const [tracking,annual,css]=await Promise.all([
    readFile(new URL("../components/practitioners/PractitionerTracking.tsx",import.meta.url),"utf8"),
    readFile(new URL("../components/practitioners/AnnualFrequency.tsx",import.meta.url),"utf8"),
    readFile(new URL("../app/globals.css",import.meta.url),"utf8")
  ]);
  assert.match(tracking,/PractitionerAnnualFrequency records=\{item.records\} practitionerName=\{p.name\} showCalendar allowExport/);
  assert.match(tracking,/LoadHistory records=\{item.records\}/);
  assert.match(tracking,/MasterCompletionCalendar records=\{records\}/);
  assert.match(annual,/WeeklyFrequencyChart model=\{model\}/);
  assert.match(css,/\.tracking-metrics article>small\{font-size:var\(--fs1\)\}/);
  assert.match(css,/\.tracking-metrics article p\{font-size:var\(--fs1\)/);
  assert.match(css,/\.tracking-metrics article em\{font-size:var\(--fs1\)/);
  assert.match(css,/\.annual-quarter-weekdays span\{font-size:var\(--fs1\)/);
});
