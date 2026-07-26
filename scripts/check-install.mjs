import { readFile } from "node:fs/promises";
import path from "node:path";
import { exitWithError, projectRoot } from "./runtime.mjs";

try {
  const packageJson = JSON.parse(
    await readFile(path.join(projectRoot, "package.json"), "utf8"),
  );
  const lock = JSON.parse(
    await readFile(path.join(projectRoot, "package-lock.json"), "utf8"),
  );
  const declared = {
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  };
  const missing = [];
  const mismatched = [];

  for (const [name, expected] of Object.entries(declared)) {
    const locked = lock.packages?.[`node_modules/${name}`]?.version;
    let installed;
    try {
      installed = JSON.parse(
        await readFile(
          path.join(projectRoot, "node_modules", name, "package.json"),
          "utf8",
        ),
      ).version;
    } catch {
      missing.push(name);
      continue;
    }

    if (locked !== expected || installed !== locked) {
      mismatched.push(
        `${name}: package=${expected}, lock=${locked ?? "missing"}, installed=${installed}`,
      );
    }
  }

  if (missing.length || mismatched.length) {
    if (missing.length) console.error(`Missing packages: ${missing.join(", ")}`);
    if (mismatched.length) console.error(mismatched.join("\n"));
    throw new Error("Dependency installation does not match package-lock.json.");
  }

  console.log(
    `Dependency installation matches package-lock.json (${Object.keys(declared).length} direct packages).`,
  );
} catch (error) {
  exitWithError(error);
}
