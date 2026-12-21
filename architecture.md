# Architecture: Domain Modules

Reference for code organization in `packages/shared`, `packages/server`, and `packages/web`.

This is a target architecture and a decision guide. Apply it incrementally.

> **Complexity drives the layer, not the pattern.**
> Start with the simplest shape that keeps domain rules in the domain, and extract a use case when the operation earns one.

## 1. Effect primitives

| Need | Use |
|---|---|
| Expected failure | `Schema.TaggedError` in the Effect error channel |
| Dependency | `Context.Service` tag, provided by a `Layer` |
| Validation and codec | Effect Schema |
| SQL query | `sql` tag, `SqlSchema`, `Model` |
| Transaction | `sql.withTransaction` |
| HTTP entry | `HttpApi` handler |
| MCP entry | `McpServer` tool |
| UI read | `UiHttpApi.QueryService`, `Query.StreamService` |
| UI write | `UiHttpApi.CommandService` |

No `Result` union. No numeric error registry. No Zod. No Drizzle.

## 2. Server layers

| Layer | Visibility | Responsibility | May call |
|---|---|---|---|
| Entry (`http/**`, `mcp/**`, `live/**`) | Public | Auth context, Schema validation, delegate | Domain `*.service`, shared schemas and errors |
| Service (`*.service.ts`) | Public to other domains | Capability boundary, orchestration, wiring | Own `use-cases`, own `repo` (trivial single-step only), own `domain`, own `ports`, other domains' `*.service`, shared |
| Use case (`use-cases/*.ts`) | Private | One atomic business operation, transaction, invariants, required side effects | Own `repo`, own `domain`, own `ports`, shared |
| Domain (`domain.ts`) | Private | Pure rules: ownership, state transitions, policies | Shared schemas, errors, types only |
| Repo (`repo.ts`) | Private | Effect SQL queries; decodes rows with Schema | `SqlClient`, own domain schemas, shared |
| Port (`ports.ts`) | Private contract | A capability the domain needs, with no mechanism | Types only |
| Adapter (`adapters/*.ts`) | Private | Implements a port with infrastructure | Port types and infrastructure services |

Call direction:

```
http handler / mcp tool / live stream
              ↓  public only
        domains/<domain>/*.service.ts
              ↓  when needed
        domains/<domain>/use-cases/*.ts
              ↓
        repo.ts  →  Effect SQL (SqlClient)
              ↓
        domain.ts (pure rules, when shared)
```

No neutral `workflows/` or `orchestrations/` folder. Cross-domain orchestration belongs to the domain that owns the outcome.

## 3. Service vs use case

Start with one public service per domain. Extract use cases on evidence.

| Situation | Where it lives |
|---|---|
| Single query or write, plus a pure domain check | Service method may call `repo` directly |
| More than one repo call or write | Use case |
| Needs a transaction | Use case |
| Required side effect | Use case with a port or outbox |
| Reused by multiple service methods | Use case |
| Nontrivial branching, state machine, or policy | Use case |
| Cross-domain orchestration or atomic cross-domain write | Owning domain's service |
| Method grows past ~20–30 lines | Extract a use case |

Trivial method in the service:

```ts
const get = Effect.fn("Maps.get")(function*(mapId: MapId) {
  const map = yield* repo.findById(mapId)
  if (map === undefined) return yield* new MapNotFound({ mapId })
  return map
})
```

Extracted use case:

```ts
// use-cases/create-map.ts
export const createMap = Effect.fn("Maps.createMap")(function*(input: {
  actor: AuthUser
  title: string
}) {
  const sql = yield* SqlClient.SqlClient
  return yield* sql.withTransaction(
    Effect.gen(function*() {
      const map = yield* repo.insertMap({ ownerId: input.actor.id, title: input.title })
      yield* repo.insertNode({ mapId: map.id, kind: "root" })
      return map
    })
  )
})
```

The service exposes it:

```ts
create: (input) => createMap(input),
```

## 4. One service first, split on evidence

Start with one `<domain>.service.ts`. Split read and write services only when one is true:

- Reads need different caching, projections, or pagination.
- Writes need transactions, orchestration, or required side effects.
- Reads and writes have different consumers or permissions.
- The file passes ~200–300 lines, or methods split naturally.
- Reads and writes need different data sources or scaling.

Splitting is mechanical. Rename files, move methods, update imports. Entry points do not change.

## 5. Domain rules

Start with the rule inside the use case. Extract it to `domain.ts` when a second consumer needs it.

Domain functions are pure. They import shared schemas, errors, and types only. They use no SQL and no services.

```ts
// domain.ts
export function ownershipError(map: MapRecord, actor: AuthUser): MapError | null {
  return map.ownerId === actor.id ? null : new NotOwned({ mapId: map.id })
}

export function moveError(node: MapNode, nextParent: MapNode): MapError | null {
  return nextParent.id === node.id ? new CycleNotAllowed() : null
}
```

Do not duplicate these rules in services, adapters, or entries.

## 6. Ports and adapters

Use a port when at least one is true:

- The use case must be tested without the real mechanism.
- The mechanism may change (in-process events vs external queue).
- Multiple implementations exist.
- Payload or job-name mapping is nontrivial.
- You want the use case to read as business logic, not infrastructure.

In Effect, a port is a `Context.Service` tag. An adapter is a `Layer`.

```ts
// ports.ts
export class MapEvents extends Context.Service<MapEvents, {
  changed(change: MapChange): Effect.Effect<void>
}>()("maps/MapEvents") {}
```

```ts
// adapters/in-process-map-events.ts
export const layer: Layer.Layer<MapEvents> = Layer.effect(MapEvents, ...)
```

"Delete means notify" belongs to the use case. The mechanism (queue, retries, provider, payload) belongs to the adapter.

If the adapter would be a pure pass-through and the mechanism will never vary, call the infrastructure service directly from the use case.

## 7. Durable side effects: outbox

Not built now. Use this pattern when a side effect must not be lost.

- Write a durable row in the same `sql.withTransaction` as the business change.
- A dispatcher fiber reads pending rows, calls the port adapter, marks sent or failed with backoff.
- Delivery is at-least-once. Consumers must be idempotent.
- Use the business id or the outbox row id as the idempotency key.
- SQLite: use one dispatcher. Index `(status, next_attempt_at)`. Mark dead after N attempts.
- Do not perform network I/O inside a DB transaction.
- Best-effort live events: publish after commit with `sql.afterCommit`. Do not use them as a durable queue.

| Requirement | Option |
|---|---|
| Must not lose | Outbox row in the same transaction |
| Low volume, no new table | Reconciliation scan |
| Best effort | Direct port call after commit |
| Exactly once | Not achievable simply. At-least-once plus idempotent consumer |

## 8. Errors

- Expected business failures are `Schema.TaggedError` classes in `packages/shared/src/domains/<domain>/errors.ts`.
- Return them in the Effect error channel with `Effect.fail` or `yield* new MapNotFound(...)`.
- Set the HTTP status with the `httpApiStatus` annotation. Do not map statuses in services.
- Map infrastructure failures (SQL, decode, transport) to server-side tagged errors at the service boundary. Include an operation label and `Schema.Defect()` for the cause.
- Bugs and impossible states stay defects (`Effect.die`).
- `HttpApi` returns 400 for invalid input before the handler runs.
- No numeric error code registry. The tag is the stable code.
- The client receives declared errors unchanged. Transport and decode failures become `HttpApiClientError`.
- Catch only when the boundary has a truthful response. Preserve interruption.

```ts
// packages/server/src/domains/maps/errors.ts
export class PersistenceError extends Schema.TaggedError<PersistenceError>()(
  "Maps.PersistenceError",
  { operation: Schema.String, cause: Schema.Defect() }
) {}
```

```ts
// packages/shared/src/domains/maps/errors.ts
export class MapNotFound extends Schema.TaggedError<MapNotFound>()(
  "MapNotFound",
  { mapId: Schema.String },
  { httpApiStatus: 404 }
) {}
```

```ts
// packages/shared/src/api/maps.ts
HttpApiEndpoint.patch("rename", "/:id", {
  params: { id: Schema.String },
  payload: Schema.Struct({ title: Schema.NonEmptyString }),
  success: Map,
  error: MapNotFound
})
```

```ts
// packages/server/src/http/maps.ts
rename: ({ params, payload }) =>
  maps.rename({ mapId: params.id, title: payload.title })
```

Never ignore a failed Effect. Never catch a defect as a domain error.

## 9. Transactions

- A use case owns its transaction when it is the top-level call: `sql.withTransaction(effect)`.
- A service owns the transaction when it composes its own use cases and other domains' public services atomically.
- Use cases stay single-domain. They never call another use case or another domain.
- Effect SQL keeps the transaction connection in the fiber context. Any statement in the same effect joins it, across domains.
- Nested `sql.withTransaction` becomes a savepoint. Only the outermost owner commits or rolls back.
- `sql.afterCommit` runs after the outermost commit.
- Cross-domain atomicity is an explicit decision. Prefer one owning write, or an outbox plus idempotent retries.
- No domain writes another domain's tables. Cross-domain access goes through the public service or a port adapter.
- Repos read `SqlClient` from context inside the Effect. Never capture it at module scope.
- Keep transactions short. SQLite has one writer.
- No network I/O inside a transaction.

```ts
// domains/maps/maps.service.ts — owns the outcome
const history = yield* History.Service

const deleteMap = Effect.fn("Maps.deleteMap")(function*(command: {
  actor: AuthUser
  mapId: MapId
}) {
  const sql = yield* SqlClient.SqlClient
  return yield* sql.withTransaction(
    Effect.gen(function*() {
      const deleted = yield* deleteMapUseCase(command)  // own use case
      yield* history.recordDeleted(command.mapId)       // other domain's public service
      return deleted
    })
  )
})
```

## 10. File layout

```
packages/
  shared/src/
    domains/
      maps/
        schemas.ts              # Public. Wire schemas and brands
        errors.ts               # Public. Tagged errors
        rules.ts                # Public only when the web needs the rule
    api/
      api.ts                    # Root Api
      maps.ts                   # HttpApiGroup for maps
  server/
    migrations/
      0001_init.ts
    src/
      main.ts                   # Composition root: layers, server, MCP
      http/
        maps.ts                 # HttpApi handlers (entry)
      mcp/
        maps.ts                 # MCP toolkits (entry)
      live/
        stream.ts               # SSE entry
      domains/
        maps/
          index.ts              # Public barrel: relays Maps
          maps.service.ts       # Public to other domains
          domain.ts             # Private pure rules
          repo.ts               # Private Effect SQL
          ports.ts              # Private (optional)
          adapters/             # Private (optional)
          use-cases/            # Private (only when needed)
      auth/                     # WorkOS session and MCP OAuth middleware
      db/                       # SqliteClient and Migrator layers
  web/src/
    main.ts
    App.ts
    api/
      client.ts                 # HttpApi client layer
    domains/
      maps/
        MapsPage.ts             # Public component
        queries.ts              # UiHttpApi.QueryService, Query.StreamService
        commands.ts             # UiHttpApi.CommandService
        domain.ts               # Pure client-side helpers
        components/             # Internal components
    live/                       # SSE stream service
```

Rules:

- `migrations/` is the single source of table DDL.
- A service module uses file-local role names: `Interface`, `Service`, `layer`.
- It self-exports one namespace: `export * as Maps from "./maps.service.ts"`.
- Consumers import the namespace and access `Maps.Service` and `Maps.layer`.
- Other domains import through the domain `index.ts`. That barrel relays the leaf identity: `export { Maps } from "./maps.service.ts"`.
- Inside a domain, import siblings directly from their leaf files. Add no other re-export facades.
- No central schema registry.

```ts
// domains/maps/maps.service.ts
export interface Interface {
  readonly get: (mapId: MapId) => Effect.Effect<Map, MapNotFound>
  readonly rename: (command: { mapId: MapId; title: string }) => Effect.Effect<Map, MapNotFound>
}

export class Service extends Context.Service<Service, Interface>()("maps/Maps") {}

export const layer = Layer.effect(
  Service,
  Effect.gen(function*() {
    const get = Effect.fn("Maps.get")(function*(mapId: MapId) { /* ... */ })
    return Service.of({ get, rename })
  })
)

export * as Maps from "./maps.service.ts"
```

## 11. Dependency rules

| From | Allowed |
|---|---|
| Entry (`http`, `mcp`, `live`) | Any domain's public `*.service`, shared schemas and errors |
| Service | Own `use-cases`, own `repo` (trivial only), own `domain`, own `ports`, other domains' `*.service`, shared |
| Use case | Own `repo`, own `domain`, own `ports`, shared |
| Domain | Shared schemas, errors, types only |
| Repo | `SqlClient`, own domain schemas, shared |
| Port | Types only |
| Adapter | Port types and infrastructure services |
| Web component | Own domain queries, commands, components, shared |
| Web query or command | Shared `HttpApi`, web `api/client.ts` |

Forbidden:

- Entry → repo, use case, or domain internals.
- Use case → another use case, another domain's service, or another domain's internals.
- Domain → repo or infrastructure.
- Cross-domain import of another domain's `repo`, `domain`, or `use-cases`.
- Web component → `fetch` or `HttpApiClient` directly.
- `shared` → `server` or `web`; `web` → `server`; `server` → `web`.
- Capturing `SqlClient` or request-scoped data in module-level state.
- Business logic in a neutral `workflows/` folder.
- Numeric error codes or `Result` unions.

## 12. Effect UI client

- A feature exposes one or more Components. Each Component owns its Model, Messages, update, and view.
- Reads come from `UiHttpApi.QueryService`. Live reads come from `Query.StreamService`. Writes come from `UiHttpApi.CommandService`.
- These derive from the shared `HttpApi`. No hand-written request types.
- Views never call `fetch`. Views read Queries and send Messages.
- Side effects live in Commands and Subscriptions. `update` stays pure.
- Share state with Providers. Provide services with `Component.provide`.
- Keep a collection as one stream query entry per scope. Fold pushed changes into it.
- Rules needed on both sides live in shared `rules.ts`. Client-only helpers live in `web/.../domain.ts`.
- Match errors by tag. Map tags to UI copy in the component or a local helper.

## 13. Verification

- Prefer the real server, real SQLite, and real HTTP in tests.
- Mocks and fakes are allowed when they make a test cheaper.
- CI runs backend tests with `@effect/vitest`.
- Tests start the real server with a temp SQLite file. Migrations run at startup.
- Tests call the real `HttpApi` and `/mcp` endpoints.
- `AUTH=test` provides a fixed test session. The server refuses it in production.
- The local coding agent verifies UI with the `use-my-browser` CDP skill on a real browser.
- Effect UI DevTools MCP can inspect Component state, Messages, and Commands.
- Infrastructure failures map to tagged errors at the service boundary. Backend tests check the response.

## 14. Enforcement (planned)

- `check:boundaries`: allowed imports per layer and domain.
- `check:circular`: no import cycles.
- Extend boundary checks to `http/`, `mcp/`, and `live/`.

## 15. Anti-patterns

- Entry with SQL, ownership checks, or multi-step business logic.
- Service owning an invariant that a use case should enforce.
- Use case calling another use case or another domain's service.
- Service reaching into another domain's repo or use case.
- Web component calling `fetch` or `HttpApiClient` directly.
- Service or use case that exists only to satisfy a naming rule.
- Network I/O inside a DB transaction.
- Ignoring a failed Effect.
- Catching a defect as a domain error.
- Editing an applied migration.
- Module-level mutable state for request-scoped data.

## 16. coMap constraints

- `packages/shared` uses Effect Schema only. It imports neither `server` nor `web`.
- `HttpApi` definitions live in shared. Server and web derive types from them.
- HTTP handlers and MCP tools call the same services. MCP tools never call HTTP endpoints over the network.
- Repos decode rows with Schema. A raw `sql<Row>` needs a decoder. Use it only for primitive aggregates.
- JSON `data` columns decode with Effect Schema on read. Encode on write.
- Live updates use SSE. Publish after commit. Delivery is best effort.
- Migrations are forward-only. Never edit an applied file. They run at server startup.
- Future: change timeline. Do not build now. When built, write changes in the same transaction as the business change.
- Auth: WorkOS middleware provides the current user for HTTP and MCP. `AUTH=test` is test-only.
