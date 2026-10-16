// `npm start`: builds the web UI when needed, starts the server, opens the browser.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "web", "dist", "index.html");
const isWin = process.platform === "win32";

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 12)) {
  console.error(`Comfield needs Node.js 22.12 or newer (you have ${process.versions.node}). Get it from https://nodejs.org`);
  process.exit(1);
}

function newestMtime(dir) {
  let newest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) newest = Math.max(newest, newestMtime(p));
    else newest = Math.max(newest, statSync(p).mtimeMs);
  }
  return newest;
}

const sources = Math.max(newestMtime(join(root, "web", "src")), newestMtime(join(root, "shared")));
if (!existsSync(dist) || statSync(dist).mtimeMs < sources) {
  console.log("▸ Building the Comfield UI…");
  const res = spawnSync(isWin ? "npm.cmd" : "npm", ["run", "build"], { cwd: root, stdio: "inherit", shell: isWin });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

const port = process.env.COMFIELD_PORT || "5177";
const server = spawn(process.execPath, ["--import", "tsx", join(root, "server", "src", "index.ts")], {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});

if (!process.env.COMFIELD_NO_OPEN) {
  const url = `http://localhost:${port}`;
  setTimeout(() => {
    const cmd = isWin ? "cmd" : process.platform === "darwin" ? "open" : "xdg-open";
    const args = isWin ? ["/c", "start", "", url] : [url];
    try {
      spawn(cmd, args, { stdio: "ignore", detached: true }).unref();
    } catch {
      /* opening a browser is a convenience */
    }
  }, 1500);
}

server.on("exit", (code) => process.exit(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => server.kill(sig));
