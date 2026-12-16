// Builds the website and copies it into ./client, which this server serves.
//
//   node scripts/build-client.mjs ../Shree-Ganesh-Agro-Frontend
//   node scripts/build-client.mjs ../Shree-Ganesh-Agro-Frontend --skip-install
//
// Run it again after every change to the frontend, then commit and push the
// ./client folder.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const skipInstall = args.includes("--skip-install");
const frontendArg = args.find((arg) => !arg.startsWith("--"));

const fail = (message) => {
  console.error(`\nError: ${message}`);
  process.exit(1);
};

if (!frontendArg) {
  fail(
    "Tell me where the frontend folder is.\n" +
      "Example: node scripts/build-client.mjs ../Shree-Ganesh-Agro-Frontend"
  );
}

const frontendDir = path.resolve(process.cwd(), frontendArg);
const backendDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const clientDir = path.join(backendDir, "client");

const packageFile = path.join(frontendDir, "package.json");
if (!fs.existsSync(packageFile)) {
  fail(`No package.json found in ${frontendDir}`);
}

const packageManager = fs.existsSync(path.join(frontendDir, "pnpm-lock.yaml"))
  ? "pnpm"
  : "npm";

// On Windows pnpm and npm are .cmd files, which need a shell to start.
const run = (command, commandArgs, env = process.env) => {
  console.log(`\n> ${command} ${commandArgs.join(" ")}`);

  const result = spawnSync(command, commandArgs, {
    cwd: frontendDir,
    stdio: "inherit",
    shell: process.platform === "win32",
    env,
  });

  if (result.status !== 0) {
    fail(`"${command} ${commandArgs.join(" ")}" failed.`);
  }
};

console.log(`Frontend: ${frontendDir} (${packageManager})`);

if (!skipInstall) {
  run(
    packageManager,
    packageManager === "pnpm" ? ["install", "--frozen-lockfile"] : ["ci"]
  );
}

// The website and the API share one address, so the API is "/api/v1".
// NODE_ENV is removed: a leftover NODE_ENV=development would make a bigger,
// slower development build.
const buildEnv = { ...process.env, VITE_API_URL: "/api/v1" };
delete buildEnv.NODE_ENV;

run(packageManager, ["run", "build"], buildEnv);

const distDir = path.join(frontendDir, "dist");
if (!fs.existsSync(path.join(distDir, "index.html"))) {
  fail("The build did not produce dist/index.html.");
}

fs.rmSync(clientDir, { recursive: true, force: true });
fs.cpSync(distDir, clientDir, { recursive: true });

let bytes = 0;
let files = 0;
const count = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) count(full);
    else {
      files += 1;
      bytes += fs.statSync(full).size;
    }
  }
};
count(clientDir);

console.log(
  `\nDone: ${files} files, ${(bytes / 1024 / 1024).toFixed(1)} MB copied to ${clientDir}`
);
console.log("Next: git add client && git commit -m \"Update website\" && git push");