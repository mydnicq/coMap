import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { Layer } from "effect";

import { resolveAuthMode } from "./auth/auth-mode.ts";
import { makeComapServerLayer } from "./comap-server.ts";

resolveAuthMode(process.env);

const port = Number(process.env.PORT ?? "3000");
const databasePath = process.env.DATABASE_PATH ?? "comap.sqlite";

const serverLayer = makeComapServerLayer({ databasePath }).pipe(
  Layer.provide(BunHttpServer.layer({ port }))
);

BunRuntime.runMain(Layer.launch(serverLayer));
