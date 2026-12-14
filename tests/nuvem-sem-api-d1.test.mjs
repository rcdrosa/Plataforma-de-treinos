import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

// Com a nuvem ligada, o app nunca chama a API antiga do histórico (/api/workout-history, Cloudflare D1):
// toda chamada passa por workoutHistoryApi (que responde vazio quando appStorageSyncedToCloud())
// ou por persistWorkoutHistory (que retorna antes do fetch quando a nuvem está ligada).
// Exceção documentada: em "Abrir com os dados deste computador" (sincronização ainda ligando) a leitura
// pode ir ao endereço uma vez; no GitHub Pages ele responde 404 e o app fica no cache local, sem gravar nada.

const root = new URL("../", import.meta.url);

async function sourceFiles(dir) {
  const out = [];
  for (const entry of await readdir(new URL(dir, root), { withFileTypes: true })) {
    const rel = `${dir}${entry.name}`;
    if (entry.isDirectory()) out.push(...await sourceFiles(`${rel}/`));
    else if (/\.(tsx?|mjs)$/.test(entry.name) && !entry.name.endsWith(".d.mts")) out.push(rel);
  }
  return out;
}

test("toda chamada a /api/workout-history no navegador passa pela porta que respeita a nuvem", async () => {
  const files = await sourceFiles("src/"); // Etapa 5: app/, components/, lib/ e types/ moram em src/
  let calls = 0;
  for (const file of files) {
    const text = (await readFile(new URL(file, root), "utf8")).replace(/\r\n/g, "\n");
    for (const match of text.matchAll(/[^\n]*\/api\/workout-history[^\n]*/g)) {
      const line = match[0];
      if (file === "src/compartilhado/armazenamento/armazenamento.ts") continue; // conferido no teste abaixo
      calls++;
      assert.match(line, /historicoTreinosApi\(\s*[`"]\/api\/workout-history/, `${file}: chamada fora de historicoTreinosApi: ${line.trim()}`);
    }
  }
  assert.ok(calls >= 3, "o controlador carrega e exclui pelo historicoTreinosApi");
});

test("src/compartilhado/armazenamento/armazenamento.ts: com a nuvem ligada, nem a leitura nem a gravação chegam ao fetch do D1", async () => {
  const text = (await readFile(new URL("src/compartilhado/armazenamento/armazenamento.ts", root), "utf8")).replace(/\r\n/g, "\n");
  assert.match(text, /export async function historicoTreinosApi\(input: string, init\?: RequestInit\): Promise<Response> \{\n  if \(appStorageSyncedToCloud\(\)\) \{\n    return new Response\(/);
  assert.match(text, /export async function persistHistoricoTreinos\(entries: RegistroTreino\[\]\) \{\n  if \(appStorageSyncedToCloud\(\)\) return;[^\n]*\n  const response = await fetch\("\/api\/workout-history"/);
  assert.equal((text.match(/fetch\("\/api\/workout-history"/g) ?? []).length, 1, "um único fetch direto, o de persistHistoricoTreinos");
  const app = await readFile(new URL("src/compartilhado/armazenamento/app-storage.ts", root), "utf8");
  assert.ok(app.includes("export function appStorageSyncedToCloud() {\n  return writeListener !== null;\n}".replace(/\n/g, app.includes("\r\n") ? "\r\n" : "\n")));
});
