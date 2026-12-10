import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runCli } from "../src/cli.js";

function inlineNodeServer(scriptBody: string): string[] {
  return ["--", process.execPath, "-e", scriptBody];
}

const VALID_SERVER = `
const rl = require('readline').createInterface({ input: process.stdin });
console.error('debug log on stderr is allowed');
rl.on('line', (line) => {
  const msg = JSON.parse(line);
  if (msg.method === 'initialize') {
    process.stdout.write(JSON.stringify({
      jsonrpc: '2.0', id: msg.id,
      result: { protocolVersion: '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'stdio-ok', version: '0.1.0' } }
    }) + '\\n');
  } else if (msg.method === 'tools/list') {
    process.stdout.write(JSON.stringify({
      jsonrpc: '2.0', id: msg.id,
      result: { tools: [{ name: 'status', description: 'Check status', inputSchema: { type: 'object' } }] }
    }) + '\\n');
  }
});
`;

const NOISY_SERVER = `
console.log('Server booting on stdout...');
` + VALID_SERVER;

const HANGING_SERVER = `
setInterval(() => {}, 1000);
`;

const CRASHING_SERVER = `
console.error('boom');
process.exit(1);
`;

describe("stdio transport integration (offline local node)", () => {
  it("passes clean stdio server and tolerates stderr logs", async () => {
    const out: string[] = [];
    const code = await runCli(["--json", ...inlineNodeServer(VALID_SERVER)], {
      stdout: (s) => out.push(s),
      stderr: () => {},
    });
    assert.equal(code, 0);
    const parsed = JSON.parse(out.join("\n")) as { exitCode: number; counts: { tools: number } };
    assert.equal(parsed.exitCode, 0);
    assert.equal(parsed.counts.tools, 1);
  });

  it("flags non-JSON-RPC stdout noise with exit code 1", async () => {
    const out: string[] = [];
    const code = await runCli(["--json", ...inlineNodeServer(NOISY_SERVER)], {
      stdout: (s) => out.push(s),
      stderr: () => {},
    });
    assert.equal(code, 1);
    const parsed = JSON.parse(out.join("\n")) as { findings: Array<{ rule: string }> };
    assert.ok(parsed.findings.some((f) => f.rule === "hygiene/stdout-noise"));
  });

  it("enforces --timeout, tears down child process, and exits 2", async () => {
    const errs: string[] = [];
    const start = Date.now();
    const code = await runCli(["--timeout", "120", ...inlineNodeServer(HANGING_SERVER)], {
      stdout: () => {},
      stderr: (s) => errs.push(s),
    });
    assert.equal(code, 2);
    assert.ok(Date.now() - start < 2000);
    assert.match(errs.join("\n"), /Timed out/);
  });

  it("exits 2 when child exits non-zero before handshake", async () => {
    const errs: string[] = [];
    const code = await runCli(inlineNodeServer(CRASHING_SERVER), {
      stdout: () => {},
      stderr: (s) => errs.push(s),
    });
    assert.equal(code, 2);
    assert.match(errs.join("\n"), /exited with exit code 1/);
  });

  it("exits 2 when command cannot be spawned", async () => {
    const errs: string[] = [];
    const code = await runCli(["--", "nonexistent-mcp-binary-xyz-123"], {
      stdout: () => {},
      stderr: (s) => errs.push(s),
    });
    assert.equal(code, 2);
    assert.match(errs.join("\n"), /Failed to spawn/);
  });
});
