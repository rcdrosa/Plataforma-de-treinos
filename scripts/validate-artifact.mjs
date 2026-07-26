import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { exitWithError, projectRoot } from "./runtime.mjs";

try {
  const workerPath = path.join(projectRoot, "dist", "server", "index.js");
  const hostingPath = path.join(projectRoot, "dist", ".openai", "hosting.json");

  JSON.parse(await readFile(hostingPath, "utf8"));
  await readFile(workerPath);

  const workerUrl = pathToFileURL(workerPath);
  workerUrl.searchParams.set("sites-validation", `${process.pid}-${Date.now()}`);
  const worker = await import(workerUrl.href);
  if (!worker.default || typeof worker.default.fetch !== "function") {
    throw new Error(
      "dist/server/index.js must have an ESM default export with fetch(request, env, ctx).",
    );
  }

  console.log(
    "Validated Sites artifact: ESM Worker default.fetch and hosting manifest are present.",
  );
} catch (error) {
  if (error?.code === "ENOENT") {
    exitWithError(`Missing build artifact: ${error.path}`);
  } else {
    exitWithError(error);
  }
}
