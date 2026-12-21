import { CreateMapInput, CurrentUser, MapDetail } from "@comap/shared";
import { Effect, Schema } from "effect";
import { Tool, Toolkit } from "effect/ai";

import { Maps } from "../domains/maps/index.ts";

/** MCP tool that creates one map and returns its seeded detail. */
const CreateMapTool = Tool.make("create_map", {
  description: "Creates a coMap map of type freeform, sequence, er, or flow.",
  parameters: CreateMapInput,
  success: MapDetail,
  failure: Schema.Struct({ message: Schema.String }),
  failureMode: "return",
  dependencies: [CurrentUser],
});

/** MCP toolkit that exposes only the create_map authoring tool. */
export const MapsMcpToolkit = Toolkit.make(CreateMapTool);

/** MCP tool handlers backed by the shared maps service. */
export const MapsMcpHandlers = MapsMcpToolkit.toLayer(
  Effect.gen(function* makeMapsMcpHandlers() {
    const maps = yield* Maps.Service;

    return MapsMcpToolkit.of({
      create_map: Effect.fn("Maps.create_map")(
        function* createMapToolHandler(input) {
          const actor = yield* CurrentUser;
          return yield* maps
            .createMap({
              actor,
              title: input.title,
              mapType: input.mapType,
            })
            .pipe(
              Effect.catchTag("Maps.PersistenceError", (error) =>
                Effect.logError(
                  "coMap maps error: create_map persistence failure",
                  { operation: error.operation, cause: error.cause }
                ).pipe(
                  Effect.andThen(
                    Effect.fail({ message: "Could not create the map." })
                  )
                )
              )
            );
        }
      ),
    });
  })
);
