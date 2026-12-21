# Decisions

## Stack

| Area | Decision |
| --- | --- |
| Language | TypeScript |
| Runtime | Bun; Bun workspaces |
| Packages | `packages/shared`: Effect Schema types, `HttpApi` definitions, diagram types. `packages/server`: Bun HTTP server, Effect SQL, migrations, static files, MCP server. `packages/web`: Effect UI SPA, Vite, Tailwind CSS v4 |
| Backend | Effect v4 (`effect` 4.2.1). `HttpApi` for the browser. `McpServer` over remote HTTP MCP for the AI agent. Both call the same Effect services. The agent uses only MCP |
| Frontend | Effect UI (experimental public preview). Client-side SPA, no SSR. `effect/ui/kit` headless components. Tailwind CSS v4 |
| Diagram renderer | DOM-first (HTML/SVG). Canvas is an optional layer later. Camera transform for pan and zoom. Pointer capture for drag. Custom `Mount.makeStream` for `wheel` |
| Database | SQLite via `@effect/sql-sqlite-bun` |
| Data model | Normalized tables plus JSON `data` columns. Effect Schema validates JSON |
| ORM | None. Effect SQL, Effect Schema, `Model` |
| Migrations | `SqliteMigrator`. `<id>_<name>.ts` files. Schema and data migrations. Run automatically at server startup |
| Auth | WorkOS AuthKit. Google sign-in in the browser. WorkOS OAuth for MCP. VM is public. The app enforces auth |
| Live updates | SSE. Effect UI `Query.StreamService` |
| Verification | CI: backend tests only, `@effect/vitest`. Prefer the real server and SQLite; mocks are allowed when useful. CI auth: `AUTH=test` test session; the server refuses it in production. UI: local agent drives Chrome via the `use-my-browser` CDP skill |
| Design system | Tokens and CSS components in `packages/web/src/design-system/`. Project skill `.pi/skills/design-system/SKILL.md`. `design-system.html` is the visual reference |
| Deployment | exe.dev VM. Public GitHub repo. GitHub Actions release builds. Compiled Bun binary under systemd. SQLite file on the VM disk |

## Tooling

- Effect LSP rules through `@effect/tsgo` and Oxlint. Unstable and experimental API rules warn, not fail
- Lint and format with Oxlint and Oxfmt via the Ultracite core preset
- Extra lint: anti-slop Effect rules, `no-module-mocking`, and selected Effect Traits
- Typecheck with `tsrs` pinned through `@effect/tsgo`. Fall back to TypeScript 7 on conformance problems
- Agent docs: local `node_modules/effect/AGENTS.md` and `node_modules/effect/ai-docs`
- Effect UI DevTools MCP for local verification
- Agent skill: Kit Langton's `effect` skill (MIT) for core Effect v4 guidance. Local docs cover Effect UI, SQL, `HttpApi` server, and MCP

## Future

- Change timeline for maps. Do not build now.
