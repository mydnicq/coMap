import { Api, CurrentUser } from "@comap/shared";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";

import { Maps } from "../domains/maps/index.ts";

/** HTTP API handlers for the maps endpoints. */
export const MapsHttpHandlers = HttpApiBuilder.group(
  Api,
  "maps",
  Effect.fn(function* mapsHttpHandlers(handlers) {
    const maps = yield* Maps.Service;

    return handlers.handleAll({
      createMap: Effect.fn("MapsHttpHandlers.createMap")(
        function* createMapHandler({ payload }) {
          const actor = yield* CurrentUser;
          return yield* maps
            .createMap({
              actor,
              title: payload.title,
              mapType: payload.mapType,
            })
            .pipe(
              Effect.catchTag("Maps.PersistenceError", (error) =>
                Effect.die(error)
              )
            );
        }
      ),
      listMaps: Effect.fn("MapsHttpHandlers.listMaps")(
        function* listMapsHandler() {
          const actor = yield* CurrentUser;
          return yield* maps
            .listMaps(actor)
            .pipe(
              Effect.catchTag("Maps.PersistenceError", (error) =>
                Effect.die(error)
              )
            );
        }
      ),
      getMap: Effect.fn("MapsHttpHandlers.getMap")(function* getMapHandler({
        params,
      }) {
        const actor = yield* CurrentUser;
        return yield* maps
          .getMap({ actor, mapId: params.id })
          .pipe(
            Effect.catchTag("Maps.PersistenceError", (error) =>
              Effect.die(error)
            )
          );
      }),
      editMap: Effect.fn("MapsHttpHandlers.editMap")(function* editMapHandler({
        params,
        payload,
      }) {
        const actor = yield* CurrentUser;
        return yield* maps
          .editMap({
            actor,
            mapId: params.id,
            operations: payload.operations,
          })
          .pipe(
            Effect.catchTag("Maps.PersistenceError", (error) =>
              Effect.die(error)
            )
          );
      }),
    });
  })
);
