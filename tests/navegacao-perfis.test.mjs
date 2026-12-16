// E1 (Vinicius, 17/12) e C1 (Ricardo): perfil aberto a partir do portal vai para uma ABA NOVA com link comum;
// "Voltar ao Acompanhamento" só existe quando o professor administrador abriu o aluno direto na MESMA aba.
import assert from "node:assert/strict";
import test from "node:test";
import { ABA_NOVA, AVISO_POPUP_BLOQUEADO, abrirAbaDaConsulta, enderecoDoPerfil, enderecoVoltarAoAcompanhamento } from "../src/app/navegacao-perfis.mjs";

test("E1: endereço do perfil para aluno, professor e professor administrador (com a base do Pages)", () => {
  assert.equal(enderecoDoPerfil({ id: "practitioner-ana", role: "practitioner" }), "/aluno/practitioner-ana");
  assert.equal(enderecoDoPerfil({ id: "practitioner-ana" }), "/aluno/practitioner-ana", "sem papel é aluno");
  assert.equal(enderecoDoPerfil({ id: "prof-1", role: "counselor" }), "/entrar/treinador/prof-1");
  assert.equal(enderecoDoPerfil({ id: "guild-master", role: "guild-master" }), "/entrar/administrador");
  assert.equal(enderecoDoPerfil({ id: "practitioner-ana" }, "/Plataforma-de-treinos"), "/Plataforma-de-treinos/aluno/practitioner-ana");
  assert.equal(enderecoDoPerfil({ id: "a b/c" }), "/aluno/a%20b%2Fc", "id vai codificado no endereço");
});

test("E1: perfil sem id ou com papel desconhecido não ganha link (nada de aluno montado pelo nome)", () => {
  assert.equal(enderecoDoPerfil({ name: "Ana" }), null);
  assert.equal(enderecoDoPerfil({ id: "", role: "practitioner" }), null);
  assert.equal(enderecoDoPerfil({ id: "x", role: "counselor" }) !== null, true);
  assert.equal(enderecoDoPerfil({ id: "c", role: "counselor", name: "" }), "/entrar/treinador/c");
  assert.equal(enderecoDoPerfil({ id: "x", role: "desconhecido" }), null);
  assert.equal(enderecoDoPerfil(null), null);
});

test("E1: o link abre aba nova sem dar acesso à aba do portal (noopener)", () => {
  assert.deepEqual({ ...ABA_NOVA }, { target: "_blank", rel: "noopener" });
  assert.equal(Object.isFrozen(ABA_NOVA), true);
});

test("D4: consulta aberta numa aba nova; se o navegador bloquear, avisa para permitir pop-up", () => {
  const chamadas = [];
  const filha = { postMessage() {} };
  const aberta = abrirAbaDaConsulta((url, alvo) => { chamadas.push([url, alvo]); return filha; }, "/treinador/alunos/ana/consulta?chave=n1");
  assert.deepEqual(chamadas, [["/treinador/alunos/ana/consulta?chave=n1", "_blank"]]);
  assert.deepEqual(aberta, { filha, aviso: "" });
  const bloqueada = abrirAbaDaConsulta(() => null, "/x");
  assert.deepEqual(bloqueada, { filha: null, aviso: "Permita janelas pop-up para abrir a consulta" });
  assert.equal(AVISO_POPUP_BLOQUEADO, "Permita janelas pop-up para abrir a consulta");
  const comErro = abrirAbaDaConsulta(() => { throw new Error("bloqueado"); }, "/x");
  assert.deepEqual(comErro, { filha: null, aviso: AVISO_POPUP_BLOQUEADO }, "erro ao abrir também vira o aviso");
});

test("C1 depois do E1: 'Voltar ao Acompanhamento' só com a sessão do administrador NESTA aba e na tela do aluno", () => {
  const administrador = { role: "guild-master", profileId: "guild-master" };
  assert.equal(enderecoVoltarAoAcompanhamento({ sessao: administrador, abaDoAluno: true }), "/treinador/acompanhamento?perfil=administrador");
  assert.equal(enderecoVoltarAoAcompanhamento({ sessao: administrador, abaDoAluno: true }, "/Plataforma-de-treinos"), "/Plataforma-de-treinos/treinador/acompanhamento?perfil=administrador");
  // aba nova (rel=noopener): o sessionStorage do portal não vem junto, então não há sessão e o botão não aparece
  assert.equal(enderecoVoltarAoAcompanhamento({ sessao: null, abaDoAluno: true }), null);
  assert.equal(enderecoVoltarAoAcompanhamento({ sessao: { role: "counselor", profileId: "prof-1" }, abaDoAluno: true }), null, "professor não tem Acompanhamento aqui");
  assert.equal(enderecoVoltarAoAcompanhamento({ sessao: { role: "guild-master", profileId: "outro" }, abaDoAluno: true }), null);
  assert.equal(enderecoVoltarAoAcompanhamento({ sessao: administrador, abaDoAluno: false }), null, "fora da tela do aluno não aparece");
});
