import path from "node:path";
import {
  exitWithError,
  projectRoot,
  runLocalBin,
  runNode,
} from "./runtime.mjs";

const stages = [
  {
    name: "official avatar asset integrity",
    run: () => runNode(path.join(projectRoot, "scripts", "validate-avatar-assets.mjs")),
  },
  {
    name: "dependency installation",
    run: () => runNode(
      path.join(projectRoot, "scripts", "check-install.mjs"),
    ),
  },
  {
    name: "TypeScript typecheck",
    run: () => runLocalBin("typescript", "tsc", ["--noEmit"]),
  },
  {
    name: "ESLint",
    run: () => runLocalBin("eslint", "eslint", [
      ".",
      "--ignore-pattern",
      "dist",
      "--ignore-pattern",
      ".next",
      "--ignore-pattern",
      ".sites-runtime",
      "--ignore-pattern",
      ".wrangler",
    ]),
  },
  {
    name: "production build and artifact validation",
    run: () => runNode(
      path.join(projectRoot, "scripts", "build-verified.mjs"),
    ),
  },
  {
    name: "automated tests",
    run: () => runNode("--test", [
      "--test-concurrency=1",
      "--test-timeout=120000",
      "tests/*.test.mjs",
    ]),
  },
];

try {
  for (const stage of stages) {
    console.log(`\n[validate] ${stage.name}`);
    const code = await stage.run();
    if (code !== 0) {
      console.error(`[validate] FAILED: ${stage.name}`);
      process.exit(code);
    }
    console.log(`[validate] PASSED: ${stage.name}`);
  }

  console.log("\nRPG TERRA validation completed successfully.");
} catch (error) {
  exitWithError(error);
}
