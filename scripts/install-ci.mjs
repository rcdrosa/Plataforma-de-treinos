import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import {
  cp,
  mkdir,
  open,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { estaNoEspelho, pastasLocaisDoPc } from "./dependencias-locais.mjs";

// No Windows, rodado na pasta do Google Drive: instala na cópia de trabalho deste PC, em
// %LOCALAPPDATA%\PlataformaTerra\trabalho (o npm ci dentro do Drive quebra; ver scripts/local.mjs).
if (pastasLocaisDoPc() && !estaNoEspelho(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."))) {
  const local = fileURLToPath(new URL("./local.mjs", import.meta.url));
  const r = spawnSync(process.execPath, [local, "install:ci"], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}
import {
  duration,
  projectEnvironment,
  projectRoot,
} from "./runtime.mjs";

let lockHandle;
let lockPath;

try {
  const { environment, runtimeRoot } = await projectEnvironment();
  lockPath = path.join(runtimeRoot, "install.lock");
  await mkdir(runtimeRoot, { recursive: true });

  try {
    lockHandle = await open(lockPath, "wx");
  } catch (error) {
    if (error?.code === "EEXIST") {
      throw new Error(
        "Another dependency install may be running. Remove .sites-runtime/install.lock only after confirming it is stale.",
      );
    }
    throw error;
  }
  await lockHandle.writeFile(`${process.pid}\n`);

  const lockfilePath = path.join(projectRoot, "package-lock.json");
  const lockfileBytes = await readFile(lockfilePath);
  const lockfileHash = createHash("sha256").update(lockfileBytes).digest("hex");
  const lock = JSON.parse(lockfileBytes.toString("utf8"));
  const vinext = lock.packages?.["node_modules/vinext"];
  if (!vinext?.resolved || !vinext?.integrity) {
    throw new Error(
      "package-lock.json does not contain an integrity-pinned Vinext tarball.",
    );
  }

  const seedCache = process.env.SITES_NPM_CACHE_SEED;
  const expectedCache = environment.npm_config_cache;
  let preferOffline = false;
  if (seedCache) {
    try {
      const seedHash = (
        await readFile(path.join(seedCache, ".sites-lockfile-sha256"), "utf8")
      ).trim();
      if (seedHash === lockfileHash) {
        await mkdir(expectedCache, { recursive: true });
        await cp(seedCache, expectedCache, { recursive: true, force: true });
        preferOffline = true;
        console.log("[install] matching cache seed detected");
      }
    } catch {
      console.log("[install] cache seed unavailable or stale; using registry");
    }
  }

  if (!preferOffline) {
    console.log("[install] verifying the locked Vinext tarball");
    const response = await fetch(vinext.resolved, {
      signal: AbortSignal.timeout(120_000),
    });
    if (!response.ok) {
      throw new Error(`Vinext preflight download failed: HTTP ${response.status}`);
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    const separator = vinext.integrity.indexOf("-");
    const algorithm = vinext.integrity.slice(0, separator);
    const expected = vinext.integrity.slice(separator + 1);
    const actual = createHash(algorithm).update(bytes).digest("base64");
    if (actual !== expected) {
      throw new Error(`Vinext tarball integrity mismatch for ${algorithm}.`);
    }
  }

  const npmCli = process.env.npm_execpath;
  if (!npmCli) {
    throw new Error("Run this installer through npm run install:ci.");
  }

  console.log("[install] running one bounded npm ci");
  const npmArguments = [
    npmCli,
    "ci",
    "--cache",
    expectedCache,
    ...(preferOffline ? ["--prefer-offline"] : []),
  ];
  const installCode = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, npmArguments, {
      cwd: projectRoot,
      env: {
        ...environment,
        NPM_CONFIG_MAXSOCKETS: "1",
        NPM_CONFIG_FETCH_RETRIES: "0",
        NPM_CONFIG_FETCH_TIMEOUT: "30000",
      },
      stdio: "inherit",
    });
    const timeout = setTimeout(() => {
      console.error("[install] npm ci timed out");
      child.kill("SIGTERM");
    }, duration(process.env.SITES_INSTALL_TIMEOUT, 480_000));
    timeout.unref();
    child.once("error", reject);
    child.once("exit", (code) => {
      clearTimeout(timeout);
      resolve(code ?? 1);
    });
  });
  if (installCode !== 0) {
    const error = new Error(`npm ci failed with exit code ${installCode}.`);
    error.exitCode = installCode;
    throw error;
  }

  await writeFile(
    path.join(projectRoot, "node_modules", ".sites-install.json"),
    `${JSON.stringify({
      lockfile_sha256: lockfileHash,
      node: process.version,
      platform: `${process.platform}-${process.arch}`,
    }, null, 2)}\n`,
  );
  console.log("[install] npm ci passed and the lockfile was preserved");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = error?.exitCode ?? 1;
} finally {
  if (lockHandle) {
    await lockHandle.close();
    await rm(lockPath, { force: true });
  }
}
