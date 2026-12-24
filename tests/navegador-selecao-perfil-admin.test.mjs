// Escolha de perfil ("Quem vai treinar hoje?"), relato de 22/12/2026 02:19: o cartão do administrador (RR) tem a mesma
// estrutura do cartão do aluno: o avatar inteiro (sem recorte em círculo), na mesma proporção, e o mesmo rodapé. Só o
// cartão do administrador muda; o do treinador fica como está. O destino é o mesmo de antes (link, aba nova).
// Navegador de verdade (modo local), medindo a tela (getBoundingClientRect e estilo calculado), não o código.
// Com TERRA_CAPTURAS=<pasta> grava selecao-perfil.png.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import { escreverRota } from "../src/app/rotas.mjs";
import { ABA_NOVA } from "../src/app/navegacao-perfis.mjs";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, startViteApp } = await import("./helpers/browser.mjs");

let appUrl;
let stopApp = async () => {};
let b;
before(async () => {
  const app = await startViteApp(); appUrl = app.url; stopApp = app.stop;
  b = await connectBrowser("terra-selecao-perfil-");
  await b.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
});
after(async () => { await b?.close(); await stopApp(); });

const SEMENTE = `(()=>{if(sessionStorage.getItem('__semeado'))return;sessionStorage.setItem('__semeado','1');localStorage.clear();
const base={role:'practitioner',className:'Forjador',classId:'forjador',level:3,xpBalance:0,xpTotal:0,color:'ember',pin:'0000',birthDate:'1990-01-01',active:true,quarantined:false,avatarGender:'female',isTestData:false};
localStorage.setItem('terra-alunos',JSON.stringify([{...base,id:'aluno-ana',name:'Ana Teste',initials:'AT'}]));
localStorage.setItem('terra-treinadores-v1',JSON.stringify([{id:'counselor-dai',name:'Dai Teste',role:'counselor',presentation:'Conselheira',pin:'0000',active:true,quarantined:false,practitionerIds:['aluno-ana']}]));
for(const key of ['terra-demo-atividades-v44','terra-pin-padrao-v1','terra-demo-ciclos-v44','terra-demo-alunos-v44'])localStorage.setItem(key,'1');})()`;

/** Medidas de um cartão achado pelo nome do rodapé: o link, a caixa do avatar e a imagem dentro dela. */
const medir = (nome) => b.evaluate(`(()=>{const c=[...document.querySelectorAll('.select-screen .student-card')].find(x=>x.querySelector('.student-copy strong')?.textContent.trim()===${JSON.stringify(nome)});if(!c)return null;
const caixa=c.querySelector('.game-avatar');const img=caixa.querySelector('img');const r=(e)=>{const q=e.getBoundingClientRect();return{x:Math.round(q.left),y:Math.round(q.top),w:Math.round(q.width),h:Math.round(q.height)}};
const est=getComputedStyle(caixa);return{href:c.getAttribute('href'),target:c.target,rel:c.rel,cartao:r(c),caixa:r(caixa),img:r(img),raio:est.borderTopLeftRadius,recorta:est.overflow,rodape:c.querySelector('.student-footer')?r(c.querySelector('.student-footer')):null,completa:img.complete&&img.naturalWidth>0}})()`);

async function capturar(nome) {
  const pasta = process.env.TERRA_CAPTURAS;
  if (!pasta) return;
  await mkdir(pasta, { recursive: true });
  const { data } = await b.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await writeFile(path.join(pasta, nome), Buffer.from(data, "base64"));
}

test("o cartão RR: avatar inteiro, sem círculo, mesma caixa e mesmo rodapé do aluno; mesmo destino (aba nova); o do treinador não muda", async () => {
  await b.send("Page.addScriptToEvaluateOnNewDocument", { source: SEMENTE });
  await b.navigate(appUrl);
  await b.waitFor("document.querySelectorAll('.select-screen .student-card').length>=3&&[...document.querySelectorAll('.select-screen .student-card img')].every(i=>i.complete)", 120000);
  const rr = await medir("RR");
  const aluno = await medir("Ana");
  const treinador = await medir("Dai Teste");
  assert.ok(rr && aluno && treinador, `achei os 3 cartões: ${JSON.stringify({ rr, aluno, treinador })}`);
  if (process.env.TERRA_CAPTURAS) await b.waitFor("document.getAnimations().every(a=>a.playState!=='running')", 15000).catch(() => {});
  await capturar("selecao-perfil.png");
  console.log(JSON.stringify({ rr, aluno, treinador }));

  // o destino não muda: o mesmo endereço do administrador, numa aba nova
  assert.equal(new URL(rr.href, appUrl).pathname, new URL(escreverRota({ papel: "guild-master" }, ""), appUrl).pathname);
  assert.equal(rr.target, ABA_NOVA.target);
  assert.equal(rr.rel, ABA_NOVA.rel);

  // mesma estrutura do aluno: caixa do avatar do mesmo tamanho, sem círculo; a imagem inteira dentro da caixa
  assert.equal(rr.raio, "0px", "sem recorte em círculo");
  assert.deepEqual([rr.caixa.w, rr.caixa.h], [aluno.caixa.w, aluno.caixa.h], "mesma caixa do avatar do aluno");
  assert.deepEqual([rr.cartao.w, rr.cartao.h], [aluno.cartao.w, aluno.cartao.h], "mesmo tamanho de cartão");
  assert.ok(rr.img.w <= rr.caixa.w && rr.img.h <= rr.caixa.h && rr.img.x >= rr.caixa.x && rr.img.y >= rr.caixa.y && rr.img.x + rr.img.w <= rr.caixa.x + rr.caixa.w + 1 && rr.img.y + rr.img.h <= rr.caixa.y + rr.caixa.h + 1, "a imagem inteira cabe na caixa (nada cortado)");
  assert.equal(rr.img.w, rr.img.h, "a arte (1024x1024) não é deformada: largura = altura");
  assert.ok(rr.rodape && aluno.rodape && Math.abs(rr.rodape.h - aluno.rodape.h) <= 2, `mesmo rodapé (altura) do aluno: ${rr.rodape?.h} x ${aluno.rodape?.h}`);
  assert.ok(rr.completa, "a imagem carregou");

  // o do treinador fica como está (linha larga com o avatar em círculo)
  assert.equal(treinador.raio, "50%", "o treinador continua com o círculo");
  assert.ok(treinador.caixa.w < aluno.caixa.w, "o treinador continua com o avatar pequeno");
});
