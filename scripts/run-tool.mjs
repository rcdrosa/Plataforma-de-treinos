import { exitWithError, runLocalBin } from "./runtime.mjs";

const [tool, ...args] = process.argv.slice(2);
const packages = {
  vite: ["vite", "vite"],
  vinext: ["vinext", "vinext"],
  "drizzle-kit": ["drizzle-kit", "drizzle-kit"],
};

if (!packages[tool]) {
  exitWithError(`Unsupported local tool: ${tool || "(missing)"}`);
} else {
  const [packageName, binName] = packages[tool];
  try {
    process.exitCode = await runLocalBin(packageName, binName, args);
  } catch (error) {
    exitWithError(error);
  }
}
