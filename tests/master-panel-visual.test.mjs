import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {allowedTrainerTab} from "../app/access-control.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

test("oito abas do Mestre mantêm ordem, contadores, estado ativo e permissões",async()=>{
  const page=await readAppSource();
  const tabs=page.split('<nav className="admin-tabs" aria-label="Abas administrativas">')[1].split("</nav>")[0];
  const ids=[...tabs.matchAll(/allowedTrainerTab\(currentRole,"([^"]+)"\)/g)].map(match=>match[1]);
  assert.deepEqual(ids,["exercises","workouts","tracking","teachers","practitioners","achievements","avatars","security"]);
  assert.equal((tabs.match(/className=\{adminTab ===/g)||[]).length,8);
  assert.equal((tabs.match(/<b>\{/g)||[]).length,7);
  assert(ids.every(id=>allowedTrainerTab("guild-master",id)));
  assert.equal(allowedTrainerTab("counselor","security"),false);
  assert.match(tabs,/onClick=\{\(\) => changeTrainerTab\("tracking"\)\}/);
});
test("grade administrativa tem quatro colunas em duas linhas e adapta a largura reduzida",async()=>{
  const css=await readFile(new URL("../app/globals.css",import.meta.url),"utf8");
  assert.match(css,/\.role-guild-master \.admin-tabs\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\);overflow:visible/);
  assert.match(css,/@media\(max-width:620px\)\{\.role-guild-master \.admin-tabs\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css,/\.role-guild-master \.admin-tabs button:focus-visible/);
  assert.match(css,/\.role-guild-master \.admin-tabs button\{[^}]*white-space:normal/);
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
  assert.match(css,/\.tracking-metrics article>small\{font-size:11px\}/);
  assert.match(css,/\.tracking-metrics article p\{font-size:13px/);
  assert.match(css,/\.tracking-metrics article em\{font-size:12px/);
  assert.match(css,/\.annual-quarter-weekdays span\{font-size:10px/);
});
