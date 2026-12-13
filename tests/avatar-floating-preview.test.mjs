import assert from "node:assert/strict";
import test from "node:test";
import { connectBrowser as connectChrome, startViteApp } from "./helpers/browser.mjs";

let appUrl=process.env.TERRA_E2E_URL;

async function startApp(){
  if(appUrl)return()=>{};
  const app=await startViteApp();
  appUrl=app.url;
  return app.stop;
}

const connectBrowser=()=>connectChrome("terra-avatar-");

async function click(browser,expression){assert.equal(await browser.evaluate(`Boolean((()=>{const target=${expression};if(!target)return false;target.click();return true})())`),true,`missing click target: ${expression}`);}

async function mouse(browser,x,y){await browser.send("Input.dispatchMouseEvent",{type:"mousePressed",x,y,button:"left",clickCount:1});await browser.send("Input.dispatchMouseEvent",{type:"mouseReleased",x,y,button:"left",clickCount:1});}
async function key(browser,keyName,code){await browser.send("Input.dispatchKeyEvent",{type:"keyDown",key:keyName,code,windowsVirtualKeyCode:keyName==="Tab"?9:27});await browser.send("Input.dispatchKeyEvent",{type:"keyUp",key:keyName,code,windowsVirtualKeyCode:keyName==="Tab"?9:27});}

test("zoom de Mestre, Conselheiro e Praticante flutua na viewport e preserva interação",{timeout:300000},async()=>{
 const stop=await startApp();let browser;
 try{
  browser=await connectBrowser();
  const seed=await browser.send("Page.addScriptToEvaluateOnNewDocument",{source:"sessionStorage.setItem('rpg-terra-access-session-v1',JSON.stringify({role:'guild-master',profileId:'guild-master'}))"});
  await browser.navigate(new URL("?area=treinador&aba=avatares&papel=guild-master",appUrl).href);
  await browser.send("Page.removeScriptToEvaluateOnNewDocument",{identifier:seed.identifier});
  await browser.waitFor("document.querySelector('.admin-tabs')!==null",30000);
  await click(browser,"[...document.querySelectorAll('.admin-tabs button')].find(item=>item.textContent.includes('Avatares'))");
  await browser.waitFor("document.querySelector('.avatar-admin-gallery')!==null",30000);
  for(const [section,expected] of [["Avatares do Mestre","Mestre:"],["Avatares dos Conselheiros","Conselheiro:"],["Avatares dos Praticantes",", estágio"]]){
   const selector=section==="Avatares dos Praticantes"?".avatar-gallery-preview":".team-avatar-gallery[aria-label='"+section+"'] button";
   const before=await browser.evaluate(`(()=>{const trigger=document.querySelector(${JSON.stringify(selector)});trigger.scrollIntoView({block:'center'});trigger.focus({preventScroll:true});return {x:scrollX,y:scrollY}})()`);
   await click(browser,`document.querySelector(${JSON.stringify(selector)})`);
   await browser.waitFor("document.querySelector('.avatar-preview-modal')!==null");
   const state=await browser.evaluate(`(()=>{const overlay=document.querySelector('.avatar-preview-backdrop'),dialog=document.querySelector('.avatar-preview-modal'),img=dialog.querySelector('img'),r=dialog.getBoundingClientRect(),style=getComputedStyle(overlay),trigger=document.querySelector(${JSON.stringify(selector)});return{parent:overlay.parentElement===document.body,position:style.position,background:style.backgroundColor,centerX:r.left+r.width/2,centerY:r.top+r.height/2,viewportX:innerWidth/2,viewportY:innerHeight/2,width:r.width,imageFit:getComputedStyle(img).objectFit,focus:document.activeElement===dialog.querySelector('.modal-close'),scrollX,scrollY,label:dialog.getAttribute('aria-label'),role:dialog.getAttribute('role'),modal:dialog.getAttribute('aria-modal'),nested:!!trigger.querySelector('button')}})()`);
   assert.equal(state.parent,true);assert.equal(state.position,"fixed");assert.equal(state.background,"rgba(0, 0, 0, 0)");assert.ok(Math.abs(state.centerX-state.viewportX)<10,JSON.stringify(state));assert.ok(Math.abs(state.centerY-state.viewportY)<2,JSON.stringify(state));assert.ok(state.width>=550&&state.width<=620);assert.equal(state.imageFit,"contain");assert.equal(state.focus,true);assert.deepEqual([state.scrollX,state.scrollY],[before.x,before.y]);assert.ok(state.label.includes(expected));assert.equal(state.role,"dialog");assert.equal(state.modal,"true");assert.equal(state.nested,false);
   await key(browser,"Tab","Tab");assert.equal(await browser.evaluate("document.activeElement===document.querySelector('.avatar-preview-modal .modal-close')"),true);
   await browser.evaluate("document.querySelector('.avatar-preview-modal img').click()");assert.equal(await browser.evaluate("!!document.querySelector('.avatar-preview-modal')"),true);
   await key(browser,"Escape","Escape");await browser.waitFor("document.querySelector('.avatar-preview-modal')===null");assert.equal(await browser.evaluate(`document.activeElement===document.querySelector(${JSON.stringify(selector)})`),true);
  }
  await browser.evaluate("document.querySelector('.team-avatar-gallery button').focus({preventScroll:true})");await click(browser,"document.querySelector('.team-avatar-gallery button')");await browser.waitFor("document.querySelector('.avatar-preview-modal')!==null");await click(browser,"document.querySelector('.avatar-preview-modal .modal-close')");await browser.waitFor("document.querySelector('.avatar-preview-modal')===null");assert.equal(await browser.evaluate("document.activeElement===document.querySelector('.team-avatar-gallery button')"),true);
  await click(browser,"document.querySelector('.team-avatar-gallery button')");await browser.waitFor("document.querySelector('.avatar-preview-modal')!==null");const point={x:5,y:5};await mouse(browser,point.x,point.y);await browser.waitFor("document.querySelector('.avatar-preview-modal')===null");assert.equal(await browser.evaluate("document.querySelector('.team-avatar-confirm-backdrop')===null"),true);assert.equal(await browser.evaluate("document.querySelector('.avatar-admin-gallery')!==null"),true);
  await browser.send("Emulation.setDeviceMetricsOverride",{width:360,height:640,deviceScaleFactor:1,mobile:true});await click(browser,"document.querySelector('.team-avatar-gallery button')");await browser.waitFor("document.querySelector('.avatar-preview-modal')!==null");const mobile=await browser.evaluate("(()=>{const r=document.querySelector('.avatar-preview-modal').getBoundingClientRect(),x=document.querySelector('.modal-close').getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom,buttonTop:x.top,buttonRight:x.right,scrollWidth:document.documentElement.scrollWidth,width:innerWidth}})()");assert.ok(mobile.left>=0&&mobile.right<=mobile.width&&mobile.top>=0&&mobile.bottom<=640&&mobile.buttonTop>=0&&mobile.buttonRight<=mobile.width);assert.ok(mobile.scrollWidth<=mobile.width);
 }finally{await browser?.close();await stop();}
});