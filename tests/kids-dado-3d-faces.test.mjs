// Planeta Terrinha, dado 3D: o aviso «THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed.» no
// console da tela do dado (M-20261230-02, Parte B). O icosaedro do three.js já vem sem índice; o agrupamento das faces
// pedia a versão sem índice de novo e o three avisava (e devolvia a mesma geometria). Executa o agrupamento de verdade.
import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { agruparFaces } from "../src/funcionalidades/kids/motor/dado-3d.ts";

test("dado 3D: o icosaedro vira 20 faces de 3 cantos, sem aviso do three no console", () => {
  const avisos = [];
  const original = console.warn;
  console.warn = (...args) => { avisos.push(args.join(" ")); };
  let resultado;
  try { resultado = agruparFaces(new THREE.IcosahedronGeometry(1.4)); } finally { console.warn = original; }
  assert.deepEqual(avisos, [], "nenhum aviso do three");
  assert.equal(resultado.fs.length, 20, "20 faces");
  for (const f of resultado.fs) { assert.equal(f.tris.length, 1); assert.equal(f.pts.length, 3); }
  assert.equal(resultado.geo.index, null, "a geometria usada é sem índice");
  assert.equal(resultado.geo.attributes.position.count, 60);
});

test("dado 3D: geometria COM índice continua sendo convertida (o mesmo resultado)", () => {
  const indexada = new THREE.BoxGeometry(1, 1, 1);
  assert.notEqual(indexada.index, null);
  const { geo, fs } = agruparFaces(indexada);
  assert.equal(geo.index, null);
  assert.equal(fs.length, 6, "o cubo tem 6 faces");
});
