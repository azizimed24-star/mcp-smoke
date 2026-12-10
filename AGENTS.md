# AGENTS.md — mcp-smoke

## Operating Model
- Founder-led, assistant-executed. Keep changes scoped to the active issue/spec.
- Preserve deterministic behavior, explicit error messages, and exit codes `0`, `1`, and `2`.

## Engineering Rules
- **Runtime:** TypeScript targeting modern LTS Node.js (`npx`-ready CLI). Avoid runtime bloat.
- **Size budget:** Keep core source files under 600 LOC total; split helpers cleanly without over-fragmentation.
- **No network in unit tests:** Mock transport/child streams in unit tests; keep live server checks isolated and deterministic.
- **Verification gate:** Run `npm run check` (typecheck, lint/self-check, and tests) before any commit or PR.
- **Docs sync:** Update `SPEC.md`, `README.md`, and `llms.txt` whenever CLI flags, rules, or exit codes change.