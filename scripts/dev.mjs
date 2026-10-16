// Runs the API server (with reload) and the Vite dev server together.
import { spawn } from "node:child_process";

const isWin = process.platform === "win32";
const npm = isWin ? "npm.cmd" : "npm";
const procs = [
  ["server", ["run", "dev:server"], "\x1b[35m"],
  ["web", ["run", "dev:web"], "\x1b[33m"],
].map(([name, args, color]) => {
  const p = spawn(npm, args, { stdio: ["ignore", "pipe", "pipe"], shell: isWin });
  const tag = `${color}[${name}]\x1b[0m `;
  const pipe = (stream, out) =>
    stream.on("data", (buf) => {
      for (const line of buf.toString().split(/\r?\n/)) if (line.trim()) out.write(tag + line + "\n");
    });
  pipe(p.stdout, process.stdout);
  pipe(p.stderr, process.stderr);
  p.on("exit", (code) => {
    console.log(`${tag}exited (${code})`);
    shutdown();
  });
  return p;
});

let down = false;
function shutdown() {
  if (down) return;
  down = true;
  for (const p of procs) p.kill();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
