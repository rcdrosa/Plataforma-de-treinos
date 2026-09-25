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
      "tests/practitioner-experience-clarity.test.mjs",
      "tests/partial-workout-completion.test.mjs",
      "tests/seasonal-achievement-evaluator.test.mjs",
      "tests/practitioner-achievement-gallery.test.mjs",
      "tests/backup-restoration.test.mjs",
      "tests/practitioner-dashboard.test.mjs",
      "tests/annual-frequency.test.mjs",
      "tests/master-calendar-consultation.test.mjs",
      "tests/assisted-practitioner-access.test.mjs",
      "tests/backup-versioning.test.mjs",
      "tests/backup-verification.test.mjs",
      "tests/backup-export.test.mjs",
      "tests/data-security-clarity.test.mjs",
      "tests/avatar-assets.test.mjs",
      "tests/avatar-catalog.test.mjs",
      "tests/rendered-html.test.mjs",
      "tests/profile-pin.test.mjs",
      "tests/functional-adjustments.test.mjs",
      "tests/workout-operations.test.mjs",
      "tests/corrections-10-12.test.mjs",
      "tests/corrections-13-15.test.mjs",
      "tests/workout-library-edit-preview.test.mjs",
      "tests/source-load-removal.test.mjs",
      "tests/latest-executed-load.test.mjs",
      "tests/achievement-family-exercises.test.mjs",
      "tests/test-scenarios-stage-1-4-1.test.mjs",
      "tests/achievement-catalog-stage-1-4-1.test.mjs",
      "tests/load-history.test.mjs",
      "tests/demo-practitioner.test.mjs",
      "tests/tracking-alerts.test.mjs",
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
