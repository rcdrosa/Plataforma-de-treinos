import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { estaNoEspelho, pastasLocaisDoPc } from "./dependencias-locais.mjs";
import { exitWithError, projectRoot, runLocalBin } from "./runtime.mjs";

const [tool, ...args] = process.argv.slice(2);
const packages = {
  vite: ["vite", "vite"],
  vinext: ["vinext", "vinext"],
  "drizzle-kit": ["drizzle-kit", "drizzle-kit"],
};

// No Windows, na pasta do Google Drive (sem node_modules, que não pode ficar no Drive):
// `npm.cmd run dev` roda na cópia de trabalho deste PC (ver scripts/local.mjs).
const script = process.env.npm_lifecycle_event;
if (
  script &&
  pastasLocaisDoPc() &&
  !estaNoEspelho(projectRoot) &&
  !existsSync(path.join(projectRoot, "node_modules"))
) {
  const local = fileURLToPath(new URL("./local.mjs", import.meta.url));
  process.exitCode = spawnSync(process.execPath, [local, script], { stdio: "inherit" }).status ?? 1;
} else if (!packages[tool]) {
  exitWithError(`Unsupported local tool: ${tool || "(missing)"}`);
} else {
  const [packageName, binName] = packages[tool];
  try {
    process.exitCode = await runLocalBin(packageName, binName, args);
  } catch (error) {
    exitWithError(error);
  }
}
