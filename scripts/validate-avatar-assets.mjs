import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { AVATAR_ASSET_AGGREGATE_SHA256 } from "../src/funcionalidades/gamificacao/hashes-arquivos-avatar.mjs";
import { AVATAR_ASSET_HASHES, AVATAR_CLASSES } from "../src/funcionalidades/gamificacao/catalogo-avatares.mjs";

export const AVATAR_AGGREGATE_SHA256 = AVATAR_ASSET_AGGREGATE_SHA256;
export const avatarRoot = path.resolve("public/avatars/season-1");
async function files(dir) { return (await Promise.all((await readdir(dir,{withFileTypes:true})).map(entry => entry.isDirectory() ? files(path.join(dir,entry.name)) : path.join(dir,entry.name)))).flat(); }
export async function validateAvatarAssets() {
  const allFiles=await files(avatarRoot),pngs=allFiles.filter(file=>file.endsWith(".png"));assert.equal(pngs.length,135);assert.deepEqual(allFiles.filter(file=>!file.endsWith(".png")).map(file=>path.basename(file)),["manifesto.csv"]);const relativePngs=pngs.map(file=>path.relative(avatarRoot,file).replaceAll("\\","/")).sort();assert.deepEqual(relativePngs,Object.keys(AVATAR_ASSET_HASHES).sort());const seen=new Set(),aggregate=[];
  for(const relative of relativePngs){const file=path.join(avatarRoot,...relative.split("/")),bytes=await readFile(file),hash=createHash("sha256").update(bytes).digest("hex");assert.equal(hash,AVATAR_ASSET_HASHES[relative],`${relative}: hash divergente`);assert.equal(seen.has(hash),false,`${relative}: duplicado`);seen.add(hash);aggregate.push(`${hash}  ${relative}\n`);const image=sharp(bytes,{failOn:"error"}),metadata=await image.metadata();assert.deepEqual([metadata.format,metadata.width,metadata.height,metadata.channels,metadata.hasAlpha,metadata.space,Boolean(metadata.icc)],["png",1024,1024,4,true,"srgb",true],`${relative}: metadados`);const {data,info}=await image.ensureAlpha().raw().toBuffer({resolveWithObject:true});let transparent=false,visible=false,minX=1024,minY=1024,maxX=-1,maxY=-1;for(let y=0;y<1024;y++)for(let x=0;x<1024;x++){const alpha=data[(y*1024+x)*info.channels+info.channels-1];if(alpha<255)transparent=true;if(alpha>0){visible=true;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}}assert.equal(transparent,true,`${relative}: transparência`);assert.equal(visible,true,`${relative}: vazio`);assert.ok(maxX-minX+1<=936&&maxY-minY+1<=936,`${relative}: área`);}
  assert.equal(createHash("sha256").update(aggregate.join(""),"utf8").digest("hex"),AVATAR_AGGREGATE_SHA256);assert.equal(AVATAR_CLASSES.length,14);return {pngs:pngs.length,classes:AVATAR_CLASSES.length,hashes:seen.size};
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(new URL(import.meta.url).pathname.replace(/^\/(.:)/,"$1"))){const result=await validateAvatarAssets();console.log(`Avatares oficiais validados: ${result.pngs} PNGs, ${result.classes} classes, ${result.hashes} hashes únicos.`);}
