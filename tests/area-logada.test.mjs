import assert from "node:assert/strict";
import test from "node:test";
import { MODULO_KEY, enderecoDaRaiz, gravarModulo, irAoMenu, lerModulo, limparModulo } from "../src/funcionalidades/area-logada/modulo-ativo.mjs";

const memoria = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test("módulo ativo: grava, lê e limpa; valores estranhos não abrem; Kids abre (jogo da Temporada 1)", () => {
  const s = memoria();
  assert.equal(lerModulo(s), null);
  gravarModulo(s, "treinos"); assert.equal(lerModulo(s), "treinos");
  gravarModulo(s, "educacional"); assert.equal(lerModulo(s), "educacional");
  gravarModulo(s, "kids"); assert.equal(lerModulo(s), "kids", "o cartão Kids agora abre o jogo");
  s.setItem(MODULO_KEY, "<script>"); assert.equal(lerModulo(s), null);
  limparModulo(s); assert.equal(lerModulo(s), null);
  assert.equal(lerModulo(null), null);
});

test("D1: ir ao menu não pede PIN: limpa o módulo e a sessão desta aba e vai para a raiz (que mostra o menu)", () => {
  const s = memoria();
  gravarModulo(s, "treinos");
  s.setItem("terra-sessao-acesso-v1", JSON.stringify({ role: "guild-master", profileId: "guild-master" }));
  const destinos = [];
  irAoMenu({ sessionStorage: s, location: { assign: (url) => destinos.push(url) }, base: "/Plataforma-de-treinos" });
  assert.equal(lerModulo(s), null, "o menu aparece de novo");
  assert.equal(s.getItem("terra-sessao-acesso-v1"), null, "a sessão de acesso desta aba termina");
  assert.deepEqual(destinos, ["/Plataforma-de-treinos/"]);
  assert.equal(enderecoDaRaiz(destinos[0], "", "/Plataforma-de-treinos"), true, "o destino é a raiz, a única tela com o menu");
  const local = [];
  irAoMenu({ sessionStorage: memoria(), location: { assign: (url) => local.push(url) } });
  assert.deepEqual(local, ["/"]);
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
