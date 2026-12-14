import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

const runtimeRoot = path.resolve(
  process.env.SITES_RUNTIME_ROOT || path.join(projectRoot, ".sites-runtime"),
);

export async function projectEnvironment() {
  const directories = {
    cache: path.join(runtimeRoot, "npm-cache"),
    config: path.join(runtimeRoot, "xdg-config"),
    temporary: path.join(runtimeRoot, "tmp"),
    wranglerLogs: path.join(runtimeRoot, "wrangler", "logs"),
  };

  await Promise.all(Object.values(directories).map((directory) =>
    mkdir(directory, { recursive: true })
  ));

  const environment = {
    ...process.env,
    SITES_PROJECT_ROOT: projectRoot,
    XDG_CONFIG_HOME: directories.config,
    TMPDIR: directories.temporary,
    WRANGLER_WRITE_LOGS: "false",
    WRANGLER_LOG_PATH: directories.wranglerLogs,
    MINIFLARE_REGISTRY_PATH: path.join(runtimeRoot, "wrangler", "registry"),
    npm_config_cache: directories.cache,
    npm_config_audit: "false",
    npm_config_fund: "false",
    npm_config_update_notifier: "false",
  };

  for (const name of [
    "NPM_CONFIG_CACHE",
    "npm_config_proxy",
    "npm_config_http_proxy",
    "npm_config_https_proxy",
    "NPM_CONFIG_PROXY",
    "NPM_CONFIG_HTTP_PROXY",
    "NPM_CONFIG_HTTPS_PROXY",
  ]) {
    delete environment[name];
  }

  return { environment, runtimeRoot };
}

export async function localBin(packageName, binName = packageName) {
  // Resolve pelo mecanismo do Node (funciona com node_modules e com Yarn PnP, sem pasta node_modules).
  let packageDirectory = path.join(projectRoot, "node_modules", packageName);
  const require = createRequire(path.join(projectRoot, "package.json"));
  try {
    packageDirectory = path.dirname(require.resolve(`${packageName}/package.json`));
  } catch {
    try { // pacote que não exporta o package.json: acha a pasta subindo a partir do ponto de entrada
      let directory = path.dirname(fileURLToPath(import.meta.resolve(packageName)));
      for (let i = 0; i < 8; i += 1, directory = path.dirname(directory)) {
        try {
          if (JSON.parse(await readFile(path.join(directory, "package.json"), "utf8")).name === packageName) { packageDirectory = directory; break; }
        } catch { /* sobe mais um nível */ }
      }
    } catch { /* fica o caminho clássico */ }
  }
  let manifest;

  try {
    manifest = JSON.parse(
      await readFile(path.join(packageDirectory, "package.json"), "utf8"),
    );
  } catch {
    throw new Error(
      `${packageName} is unavailable. Run npm run install:ci first.`,
    );
  }

  const relativeBin = typeof manifest.bin === "string"
    ? manifest.bin
    : manifest.bin?.[binName];
  if (!relativeBin) {
    throw new Error(`${packageName} does not expose the ${binName} command.`);
  }

  return path.resolve(packageDirectory, relativeBin);
}

export async function runNode(script, args = [], options = {}) {
  const { environment } = await projectEnvironment();
  const timeoutMs = options.timeoutMs ?? 0;

  return await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], {
      cwd: projectRoot,
      env: { ...environment, ...options.environment },
      stdio: "inherit",
    });

    let timer;
    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        console.error(`Command timed out after ${Math.ceil(timeoutMs / 1000)}s.`);
        child.kill("SIGTERM");
      }, timeoutMs);
      timer.unref();
    }

    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (timer) clearTimeout(timer);
      if (signal) {
        reject(new Error(`Command terminated by ${signal}.`));
      } else {
        resolve(code ?? 1);
      }
    });
  });
}

export async function runLocalBin(packageName, binName, args, options) {
  return await runNode(
    await localBin(packageName, binName),
    args,
    options,
  );
}

export function duration(value, fallbackMs) {
  if (!value) return fallbackMs;
  const match = /^(\d+)(ms|s|m)?$/i.exec(value.trim());
  if (!match) throw new Error(`Invalid duration: ${value}`);
  const factor = { ms: 1, s: 1_000, m: 60_000 }[match[2]?.toLowerCase() || "ms"];
  return Number(match[1]) * factor;
}

export function exitWithError(error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
