// O script de teste contra o Supabase real (scripts/smoke-cloud.mjs) é rodado à mão pelo Ricardo
// ou pelo Vinicius. Aqui conferimos, sem rede, as garantias dele sobre senha e dados.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(new URL("../scripts/smoke-cloud.mjs", import.meta.url));
const source = await readFile(scriptPath, "utf8");
const code = source.replace(/^\s*\/\/.*$/gm, "");

test("senha só pelo teclado: nunca de argumento, variável de ambiente ou arquivo, e nunca impressa", () => {
  assert.doesNotMatch(code, /process\.argv/);
  assert.doesNotMatch(code, /process\.env\.[A-Z_]*(PASS|SENHA|EMAIL)/i);
  assert.match(code, /setRawMode\(true\)/);
  assert.match(code, /ask\("Senha \(não aparece ao digitar\): ", \{ hidden: true \}\)/);
  assert.match(code, /ask\("E-mail da equipe \(não aparece ao digitar\): ", \{ hidden: true \}\)/);
  assert.doesNotMatch(code, /console\.(log|error)\([^)]*password/);
  assert.doesNotMatch(code, /writeFile|appendFile|createWriteStream/);
  assert.match(code, /persistSession: false/);
});

test("mexe só no documento de teste e só com a chave publicável", () => {
  assert.match(code, /const TEST_KEY = "rpg-terra-teste-nuvem";/);
  const tables = [...code.matchAll(/from\("([^"]+)"\)/g)].map((match) => match[1]);
  assert.deepEqual([...new Set(tables)].sort(), ["app_documents", "team_members"]);
  for (const match of code.matchAll(/from\("app_documents"\)[^;]*/g)) assert.match(match[0], /eq\("key", TEST_KEY\)|insert\(\{ key: TEST_KEY/);
  assert.doesNotMatch(code, /\.delete\(|storage\.from|workout_history_entries|service_role|sb_secret_/);
  assert.match(code, /startsWith\("sb_publishable_"\)/);
});

test("sem terminal interativo o script recusa e não lê nada", () => {
  const run = spawnSync(process.execPath, [scriptPath], { input: "alguem@exemplo.com\nsenha\n", encoding: "utf8", timeout: 20000 });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /Rode no PowerShell/);
  assert.doesNotMatch(run.stdout + run.stderr, /senha\n|alguem@exemplo\.com/);
});
