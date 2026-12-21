import { Api } from "@comap/shared";
import { Layer } from "effect";
import { McpProtocol, McpServer } from "effect/ai";
import { HttpRouter, HttpServer } from "effect/http";
import { HttpApiBuilder } from "effect/http-api";

import {
  testAuthorizationLayer,
  testMcpAuthMiddleware,
} from "./auth/test-auth.ts";
import { makeSqliteDatabaseLayer } from "./db/sqlite-database.ts";
import { Maps } from "./domains/maps/index.ts";
import { MapsHttpHandlers } from "./http/maps.ts";
import { MapsMcpHandlers, MapsMcpToolkit } from "./mcp/maps.ts";

/** Builds the coMap HTTP and MCP route layer over one shared SQLite database. */
export const makeComapServerLayer = (options: {
  readonly databasePath: string;
}) => {
  const mapsLayer = Maps.layer.pipe(
    Layer.provide(makeSqliteDatabaseLayer(options.databasePath))
  );

  const httpRoutes = HttpApiBuilder.layer(Api).pipe(
    Layer.provide(MapsHttpHandlers),
    Layer.provide(testAuthorizationLayer)
  );

  const mcpRegistrations = McpServer.toolkit(MapsMcpToolkit).pipe(
    Layer.provide(MapsMcpHandlers)
  );

  const mcpRoutes = McpServer.layerHttp({
    name: "coMap",
    version: "0.1.0",
    path: "/mcp",
    protocols: [McpProtocol.v2025_11_25],
    registrations: mcpRegistrations,
  }).pipe(Layer.provide(testMcpAuthMiddleware.layer));

  return HttpRouter.serve(Layer.mergeAll(httpRoutes, mcpRoutes)).pipe(
    Layer.provide(mapsLayer),
    Layer.provide(HttpServer.layerServices)
  );
};
