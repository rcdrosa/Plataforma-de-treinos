import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import {filterPractitionerEntries, preparePractitionerPinChange} from '../app/practitioner-registration.mjs';
import {readAppSource} from "./helpers/app-source.mjs";

const access={role:'guild-master',authenticated:true,panelAuthorized:true,hasManagementPermission:true};
const profile={id:'p1',name:'Ána de Souza',role:'practitioner',className:'Aprendiz',level:7,xpBalance:320,pin:'0000',birthDate:'2001-01-01',active:true,quarantined:false,avatarGender:'female',initials:'AS',color:'ember'};
const profiles=[profile,{...profile,id:'p2',name:'Beto',pin:'1234'}];
const change=(pin,confirmation,extra={})=>preparePractitionerPinChange({access,profiles,practitionerId:'p1',pin,confirmation,...extra});

test('PIN accepts four digits and leading zeros while changing only the selected field',()=>{
 const before=structuredClone(profiles);
 const result=change('0042','0042');
 assert.equal(result.ok,true);
 assert.equal(result.profiles[0].pin,'0042');
 assert.deepEqual({...result.profiles[0],pin:profile.pin},profile);
 assert.deepEqual(result.profiles[1],profiles[1]);
 assert.deepEqual(profiles,before);
 assert.deepEqual(JSON.parse(JSON.stringify(result.profiles))[0].pin,'0042');
});

test('PIN rejects letters, short and long input, and mismatched confirmation',()=>{
 for(const value of ['abcd','12a4','123','12345','-123']){
  const result=change(value,value);
  assert.equal(result.ok,false,value);
  assert.ok(result.errors.pin,value);
  assert.equal(result.profiles,undefined);
 }
 const mismatch=change('0042','0043');
 assert.equal(mismatch.ok,false);
 assert.ok(mismatch.errors.confirmation);
 assert.equal(mismatch.profiles,undefined);
 assert.equal(profile.pin,'0000');
});

test('PIN editing requires master authorization and an active practitioner',()=>{
 assert.equal(change('0042','0042',{access:{...access,role:'counselor'}}).ok,false);
 assert.equal(change('0042','0042',{profiles:[{...profile,active:false}]}).ok,false);
 assert.equal(change('0042','0042',{profiles:[{...profile,quarantined:true}]}).ok,false);
 assert.equal(change('0042','0042',{practitionerId:'missing'}).ok,false);
});

test('search preserves order, ignores case and accents, and excludes quarantine via current list',()=>{
 const current=[{item:{...profile,id:'p2',name:'Beto'},index:1},{item:profile,index:0},{item:{...profile,id:'p3',name:'Ana Maria'},index:2}];
 const quarantined={item:{...profile,id:'q',name:'Ana Arquivada',quarantined:true},index:3};
 assert.deepEqual(filterPractitionerEntries(current,'ANA').map(x=>x.item.id),['p1','p3']);
 assert.deepEqual(filterPractitionerEntries(current,'ána').map(x=>x.item.id),['p1','p3']);
 assert.deepEqual(filterPractitionerEntries(current,'').map(x=>x.item.id),['p2','p1','p3']);
 assert.deepEqual(filterPractitionerEntries(current,'inexistente'),[]);
 assert.ok(!filterPractitionerEntries(current,'ana').includes(quarantined));
});

const page=await readAppSource();
const css=await readFile(new URL('../app/globals.css',import.meta.url),'utf8');
const sf=ts.createSourceFile('page.tsx',page,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
function walk(node,predicate,out=[]){if(predicate(node))out.push(node);ts.forEachChild(node,child=>{walk(child,predicate,out)});return out;}
function className(node){const attrs=node.openingElement?.attributes?.properties||[];return attrs.find(attr=>ts.isJsxAttribute(attr)&&attr.name.getText(sf)==='className')?.getText(sf)||'';}
const cards=walk(sf,node=>ts.isJsxElement(node)&&node.openingElement.tagName.getText(sf)==='article'&&className(node).includes('practitioner-detail-row'));
function nestedButtons(node,inside=false){let found=false;const button=ts.isJsxElement(node)&&node.openingElement.tagName.getText(sf)==='button';if(button&&inside)return true;ts.forEachChild(node,child=>{if(nestedButtons(child,inside||button))found=true});return found;}

test('card contains every action and no nested interactive button',()=>{
 assert.equal(cards.length,1);
 const card=cards[0].getText(sf);
 for(const label of ['Editar</button>','Editar PIN</button>','Desativar','Remover</button>','pin-readout','practitioner-row-identity','practitioner-row-actions'])assert.ok(card.includes(label),label);
 assert.ok(!nestedButtons(cards[0]));
 assert.ok(page.includes('item.active && <button type="button" className="secondary" aria-label={`Editar PIN'));
});

test('PIN dialog has isolated fields, confirmation, cancel, keyboard control and focus return',()=>{
 const dialogs=walk(sf,node=>ts.isJsxElement(node)&&node.openingElement.tagName.getText(sf)==='section'&&className(node).includes('practitioner-pin-modal'));
 assert.equal(dialogs.length,1);
 const dialog=dialogs[0].getText(sf);
 for(const marker of ['role="dialog"','aria-modal="true"','Novo PIN','Confirmar novo PIN','Cancelar','Confirmar','aria-describedby','onKeyDown={handlePractitionerPinDialogKeyDown}'])assert.ok(dialog.includes(marker),marker);
 assert.ok(page.includes('pinEditFirstInput.current?.focus()'));
 assert.ok(page.includes('pinEditOpener.current?.focus()'));
 assert.ok(page.includes('event.key === "Escape"'));
 assert.ok(page.includes('event.key !== "Tab"'));
 assert.ok(page.includes('setAdminStudents(current =>'));
 assert.ok(!nestedButtons(dialogs[0]));
});

test('shared registration modal retains fields in balanced desktop columns and mobile stack',()=>{
 for(const marker of ['practitioner-form-data','practitioner-form-identity','Nome completo *','Data de nascimento *','PIN *','Conselheiro vinculado','Classe *','avatar-choice','Início: Aprendiz','Salvar praticante'])assert.ok(page.includes(marker),marker);
 assert.match(css,/\.practitioner-form-grid\{display:grid;grid-template-columns:minmax\(0,\.9fr\) minmax\(0,1\.1fr\)/);
 assert.match(css,/@media\(max-width:720px\)\{\.practitioner-form-grid\{grid-template-columns:1fr/);
 assert.ok(css.includes('.practitioner-form>.form-actions{position:sticky'));
});

test('card and search layout wrap inside the card without absolute positioning or horizontal scroll',()=>{
 assert.match(css,/\.practitioner-row-actions,\.practitioner-row-action-group\{display:flex;flex-wrap:wrap/);
 assert.match(css,/@media\(max-width:900px\)\{\.practitioner-detail-row/);
 assert.match(css,/@media\(max-width:720px\)\{[^}]*\.practitioner-form-grid/);
 assert.ok(!/\.practitioner-row-actions\{[^}]*position:absolute/.test(css));
 assert.ok(!/\.practitioner-row-actions\{[^}]*overflow-x:auto/.test(css));
 for(const marker of ['Buscar praticantes por nome','type="search"','Limpar busca','Nenhum praticante encontrado','visibleAdminStudents.length'])assert.ok(page.includes(marker),marker);
});
