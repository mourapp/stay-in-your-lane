import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";

const env = { ...process.env, VITE_PORTAL: "1" };

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit", env, shell: false });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

rmSync("dist-portal", { recursive: true, force: true });
rmSync("stay-in-your-lane-portal.zip", { force: true });

run("npx", ["tsc", "-b"]);
run("npx", ["vite", "build"]);
run("zip", ["-r", "-q", "stay-in-your-lane-portal.zip", "dist-portal"]);

console.log("Portal build ready: dist-portal/ and stay-in-your-lane-portal.zip");
