import assert from "node:assert/strict";
import test from "node:test";
import { MODULO_KEY, enderecoDaRaiz, gravarModulo, lerModulo, limparModulo } from "../src/funcionalidades/area-logada/modulo-ativo.mjs";

const memoria = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test("módulo ativo: grava, lê e limpa; valores estranhos e Kids não abrem", () => {
  const s = memoria();
  assert.equal(lerModulo(s), null);
  gravarModulo(s, "treinos"); assert.equal(lerModulo(s), "treinos");
  gravarModulo(s, "educacional"); assert.equal(lerModulo(s), "educacional");
  gravarModulo(s, "kids"); assert.equal(lerModulo(s), "educacional", "kids ainda não existe: não grava nem abre");
  s.setItem(MODULO_KEY, "<script>"); assert.equal(lerModulo(s), null);
  limparModulo(s); assert.equal(lerModulo(s), null);
  assert.equal(lerModulo(null), null);
});

test("só a raiz do site mostra o menu; qualquer rota ou parâmetro entra direto em Treinos", () => {
  assert.equal(enderecoDaRaiz("/", ""), true);
  assert.equal(enderecoDaRaiz("/Plataforma-de-treinos/", "", "/Plataforma-de-treinos"), true);
  assert.equal(enderecoDaRaiz("/Plataforma-de-treinos", "", "/Plataforma-de-treinos"), true);
  assert.equal(enderecoDaRaiz("/aluno/practitioner-ana", ""), false);
  assert.equal(enderecoDaRaiz("/treinador/treinos", ""), false);
  assert.equal(enderecoDaRaiz("/", "?perfil=ana"), false);
  assert.equal(enderecoDaRaiz("/Plataforma-de-treinos/aluno/x", "", "/Plataforma-de-treinos"), false);
});
