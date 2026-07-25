import {
  duration,
  exitWithError,
  projectRoot,
  runLocalBin,
  runNode,
} from "./runtime.mjs";
import path from "node:path";

try {
  console.log("Running bounded vinext build...");
  const buildCode = await runLocalBin("vinext", "vinext", ["build"], {
    timeoutMs: duration(process.env.SITES_BUILD_TIMEOUT, 180_000),
  });
  if (buildCode !== 0) process.exit(buildCode);

  const validationCode = await runNode(
    path.join(projectRoot, "scripts", "validate-artifact.mjs"),
  );
  process.exitCode = validationCode;
} catch (error) {
  exitWithError(error);
}
