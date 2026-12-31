// C1 (M-20261230-02): «Sair da conta» no menu dos módulos encerra o login da equipe SÓ neste computador (escopo local)
// e recarrega a página; os dados do navegador ficam. Executa a função com um cliente falso.
import assert from "node:assert/strict";
import test from "node:test";
import { sairDaContaEquipe } from "../src/funcionalidades/nuvem/autenticacao-nuvem.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const clienteFalso = (comportamento = async () => ({ error: null })) => {
  const chamadas = [];
  return { chamadas, auth: { signOut: async (opcoes) => { chamadas.push(opcoes); return comportamento(); } } };
};

test("C1: sai só deste computador (escopo local) e depois recarrega; não toca no armazenamento do navegador", async () => {
  const cliente = clienteFalso(), ordem = [];
  const armadilha = armarNavegador();
  try {
    const original = cliente.auth.signOut;
    cliente.auth.signOut = async (o) => { ordem.push("signOut"); return original(o); };
    await sairDaContaEquipe(cliente, () => ordem.push("recarregar"));
  } finally { armadilha.desarmar(); }
  assert.deepEqual(cliente.chamadas, [{ scope: "local" }]);
  assert.deepEqual(ordem, ["signOut", "recarregar"]);
  assert.deepEqual(armadilha.acessos, []);
});

test("C1: sem internet (o pedido ao servidor falha ou lança) a página recarrega mesmo assim", async () => {
  for (const comportamento of [async () => ({ error: new Error("Failed to fetch") }), async () => { throw new TypeError("Failed to fetch"); }]) {
    let recarregou = 0;
    await sairDaContaEquipe(clienteFalso(comportamento), () => { recarregou += 1; });
    assert.equal(recarregou, 1);
  }
  let semCliente = 0;
  await sairDaContaEquipe(null, () => { semCliente += 1; });
  assert.equal(semCliente, 1, "sem cliente (modo local) só recarrega");
});
