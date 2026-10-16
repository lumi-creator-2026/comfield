// Installs comfy-api-proxy (Comfy API v2 in front of your local ComfyUI) into ./.venv.
// Usage: npm run setup:local
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const venv = join(root, ".venv");
const isWin = process.platform === "win32";
const venvPython = isWin ? join(venv, "Scripts", "python.exe") : join(venv, "bin", "python");

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, { stdio: "inherit", ...opts });
  return res.status === 0;
}

function findPython() {
  const candidates = isWin
    ? [["py", ["-3"]], ["python", []], ["python3", []]]
    : [["python3", []], ["python", []]];
  for (const [cmd, pre] of candidates) {
    const res = spawnSync(cmd, [...pre, "-c", "import sys; print(sys.version_info >= (3, 10))"], { encoding: "utf8" });
    if (res.status === 0 && res.stdout.trim() === "True") return [cmd, pre];
  }
  return null;
}

console.log("\n▸ Setting up comfy-api-proxy for local open-weights generation\n");

if (!existsSync(venvPython)) {
  const py = findPython();
  if (!py) {
    console.error("✗ Python 3.10+ was not found. Install it from https://www.python.org/downloads/ and run this again.");
    process.exit(1);
  }
  console.log(`  creating virtual environment in .venv (${py[0]} ${py[1].join(" ")})`);
  if (!run(py[0], [...py[1], "-m", "venv", venv])) {
    console.error("✗ Could not create the virtual environment.");
    process.exit(1);
  }
}

console.log("  installing comfy-api-proxy …");
if (!run(venvPython, ["-m", "pip", "install", "--disable-pip-version-check", "--upgrade", "comfy-api-proxy>=0.1.6"])) {
  console.error("✗ pip install failed. Check your internet connection and try again.");
  process.exit(1);
}

console.log("\n✓ comfy-api-proxy is installed. Comfield starts it automatically when ComfyUI is running.\n");
