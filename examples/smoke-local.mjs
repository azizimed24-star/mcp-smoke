import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "dist", "cli.js");
const server = path.join(root, "examples", "minimal-stdio-server.mjs");

const output = execFileSync(
  process.execPath,
  [cli, "--strict", "--expect-tool", "ping", "--json", "--", process.execPath, server],
  { encoding: "utf8" }
);

const report = JSON.parse(output);
if (report.exitCode !== 0 || report.counts?.tools !== 1) {
  throw new Error(`Unexpected smoke report: ${output}`);
}
process.stdout.write(output);
