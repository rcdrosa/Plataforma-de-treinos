// Contrato da API de histórico (worker/api-historico.ts → db/workout-history.ts → drizzle → SQLite de verdade).
// Foco: DELETE /api/workout-history?id=… apaga SÓ o registro pedido, e nunca "tudo" por causa de um id estranho.
import assert from "node:assert/strict";
import test from "node:test";
import { criarD1, permitirImportarTs } from "./helpers/d1-sqlite.mjs";

permitirImportarTs();
const { handleWorkoutHistoryApi } = await import("../worker/api-historico.ts");

const registro = (id, extra = {}) => ({ id, studentName: "Ana", workoutId: "w1", workoutName: "Treino A", letter: "A", date: "2026-09-01", completedAt: `2026-09-01T10:00:0${id.length % 10}.000Z`, ...extra });
const chamar = (d1, metodo, caminho = "", corpo) => handleWorkoutHistoryApi(new Request(`https://terra.test/api/workout-history${caminho}`, { method: metodo, ...(corpo ? { headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) } : {}) }), d1);
const ids = async (d1) => (await (await chamar(d1, "GET")).json()).entries.map(item => item.id).sort();
async function banco(...lista) {
  const { d1, sqlite, chamadas } = criarD1();
  const resposta = await chamar(d1, "POST", "", { entries: lista.map(item => registro(item)) });
  assert.equal(resposta.status, 201);
  return { d1, sqlite, chamadas };
}

test("DELETE apaga só o registro pedido", async () => {
  const { d1 } = await banco("a", "b", "c");
  const resposta = await chamar(d1, "DELETE", "?id=b");
  assert.equal(resposta.status, 200);
  assert.deepEqual(await resposta.json(), { deleted: "b" });
  assert.deepEqual(await ids(d1), ["a", "c"]);
});

test("DELETE de id que não existe não apaga nada", async () => {
  const { d1 } = await banco("a", "b");
  const resposta = await chamar(d1, "DELETE", "?id=nao-existe");
  assert.equal(resposta.status, 200, "contrato atual: responde 200 mesmo sem registro (apagar duas vezes é inofensivo)");
  assert.deepEqual(await ids(d1), ["a", "b"]);
});

test("DELETE sem id, com id vazio ou só espaços é recusado e não apaga nada", async () => {
  const { d1 } = await banco("a", "b");
  for (const caminho of ["", "?id=", "?id=%20%20", "?outro=a"]) {
    const resposta = await chamar(d1, "DELETE", caminho);
    assert.equal(resposta.status, 400, caminho || "(sem consulta)");
    assert.match((await resposta.json()).error, /obrigat/i);
  }
  assert.deepEqual(await ids(d1), ["a", "b"]);
});

test("DELETE com aspas, curinga, comentário ou OR no id não apaga mais do que o id literal", async () => {
  const { d1, sqlite } = await banco("a", "b", "c%", "d'e");
  for (const perigoso of ["' OR '1'='1", "%", "_", "a' --", "a\"; DELETE FROM workout_history_records; --", "*", "a OR 1=1", "a%", "../a"]) {
    const resposta = await chamar(d1, "DELETE", `?id=${encodeURIComponent(perigoso)}`);
    assert.equal(resposta.status, 200, perigoso);
    assert.deepEqual(await ids(d1), ["a", "b", "c%", "d'e"], `id ${JSON.stringify(perigoso)} não pode apagar nada`);
  }
  // O id literal com caractere especial apaga exatamente aquele registro.
  await chamar(d1, "DELETE", `?id=${encodeURIComponent("c%")}`);
  assert.deepEqual(await ids(d1), ["a", "b", "d'e"]);
  await chamar(d1, "DELETE", `?id=${encodeURIComponent("d'e")}`);
  assert.deepEqual(await ids(d1), ["a", "b"]);
  assert.equal(sqlite.prepare("select count(*) as n from workout_history_records").get().n, 2);
});

test("o id vai como parâmetro do SQL, nunca colado no texto", async () => {
  const { d1, chamadas } = await banco("a");
  await chamar(d1, "DELETE", `?id=${encodeURIComponent("x' OR '1'='1")}`);
  const exclusao = chamadas.filter(item => /^delete/i.test(item.sql));
  assert.equal(exclusao.length, 1);
  assert.doesNotMatch(exclusao[0].sql, /OR '1'/);
  assert.deepEqual(exclusao[0].argumentos, ["x' OR '1'='1"]);
});

test("DELETE tira espaços das pontas do id (contrato atual)", async () => {
  const { d1 } = await banco("a", "b");
  await chamar(d1, "DELETE", "?id=%20a%20");
  assert.deepEqual(await ids(d1), ["b"]);
});

test("método fora de GET, POST e DELETE é recusado com 405 e não mexe nos dados", async () => {
  const { d1 } = await banco("a", "b");
  for (const metodo of ["PUT", "PATCH"]) {
    const resposta = await chamar(d1, metodo, "?id=a", { entries: [registro("z")] });
    assert.equal(resposta.status, 405, metodo);
    assert.equal(resposta.headers.get("allow"), "GET, POST, DELETE");
  }
  assert.deepEqual(await ids(d1), ["a", "b"]);
});

test("POST grava só registro válido e ignora repetido; GET lista do mais recente ao mais antigo", async () => {
  const { d1 } = criarD1();
  const vazio = await chamar(d1, "POST", "", { entries: [{ id: "sem-campos" }] });
  assert.equal(vazio.status, 400);
  await chamar(d1, "POST", "", { entries: [registro("x", { completedAt: "2026-09-01T10:00:00.000Z" }), registro("y", { completedAt: "2026-09-02T10:00:00.000Z" })] });
  await chamar(d1, "POST", "", { entries: [registro("x", { workoutName: "Outro nome" })] });
  const { entries } = await (await chamar(d1, "GET")).json();
  assert.deepEqual(entries.map(item => item.id), ["y", "x"]);
  assert.equal(entries.find(item => item.id === "x").workoutName, "Treino A", "registro repetido não sobrescreve o primeiro");
});
