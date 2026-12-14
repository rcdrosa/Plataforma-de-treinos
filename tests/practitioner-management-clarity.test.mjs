import test from 'node:test';
import assert from 'node:assert/strict';
import {filterAlunoEntries, prepareAlunoPinChange} from '../src/funcionalidades/alunos/cadastro-aluno.mjs';

const access={role:'guild-master',authenticated:true,panelAuthorized:true,hasManagementPermission:true};
const profile={id:'p1',name:'Ána de Souza',role:'practitioner',className:'Aprendiz',level:7,xpBalance:320,pin:'0000',birthDate:'2001-01-01',active:true,quarantined:false,avatarGender:'female',initials:'AS',color:'ember'};
const perfis=[profile,{...profile,id:'p2',name:'Beto',pin:'1234'}];
const change=(pin,confirmation,extra={})=>prepareAlunoPinChange({access,profiles: perfis,practitionerId:'p1',pin,confirmation,...extra});

test('PIN accepts four digits and leading zeros while changing only the selected field',()=>{
 const before=structuredClone(perfis);
 const result=change('0042','0042');
 assert.equal(result.ok,true);
 assert.equal(result.profiles[0].pin,'0042');
 assert.deepEqual({...result.profiles[0],pin:profile.pin},profile);
 assert.deepEqual(result.profiles[1],perfis[1]);
 assert.deepEqual(perfis,before);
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
 const quarentenado={item:{...profile,id:'q',name:'Ana Arquivada',quarantined:true},index:3};
 assert.deepEqual(filterAlunoEntries(current,'ANA').map(x=>x.item.id),['p1','p3']);
 assert.deepEqual(filterAlunoEntries(current,'ána').map(x=>x.item.id),['p1','p3']);
 assert.deepEqual(filterAlunoEntries(current,'').map(x=>x.item.id),['p2','p1','p3']);
 assert.deepEqual(filterAlunoEntries(current,'inexistente'),[]);
 assert.ok(!filterAlunoEntries(current,'ana').includes(quarentenado));
});
