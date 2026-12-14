import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

// Uso local na academia: os dados do navegador dependem do endereço, então o servidor
// local só pode abrir em http://localhost:5173/ (com a porta ocupada, ele para com erro).

test("vite.config.ts trava o servidor local na porta 5173", async () => {
  const config = (await readFile(new URL("../vite.config.ts", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
  const server = /\n    server: \{\n([\s\S]*?)\n    \},\n/.exec(config);
  assert.ok(server, "bloco server encontrado");
  assert.match(server[1], /^      port: 5173,$/m);
  assert.match(server[1], /^      strictPort: true,$/m);
  assert.equal((config.match(/port: 5173/g) ?? []).length, 1, "uma única porta configurada");
});

test("o manual de operação local cita o endereço http://localhost:5173/", async () => {
  const manual = await readFile(new URL("../docs/MANUAL-OPERACAO-LOCAL-V1.0.md", import.meta.url), "utf8");
  assert.ok(manual.includes("http://localhost:5173/"));
  assert.ok(manual.includes("O servidor local agora está configurado para recusar outra porta"));
  assert.ok(!manual.includes("ainda não deve ser presumida"));
});
