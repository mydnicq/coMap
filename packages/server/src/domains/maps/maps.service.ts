/* eslint-disable import/no-self-import, oxc/no-barrel-file */
import type {
  AuthUser,
  Map,
  MapDetail,
  MapEditInvalid,
  MapEditOperation,
  MapId,
  MapNotFound,
  MapType,
} from "@comap/shared";
import { Context, Effect, Layer } from "effect";
import { SqlClient } from "effect/sql";

import type { PersistenceError } from "./errors.ts";
import type { MapsRepo } from "./repo.ts";
import { makeMapsRepo } from "./repo.ts";
import { makeCreateMap } from "./use-cases/create-map.ts";
import { makeEditMap } from "./use-cases/edit-map.ts";
import { makeGetMap } from "./use-cases/get-map.ts";

/** Command to create a map for the current user. */
export interface CreateMapServiceCommand {
  readonly actor: AuthUser;
  readonly title: string;
  readonly mapType: MapType;
}

/** Command to read one owned map. */
export interface GetMapServiceCommand {
  readonly actor: AuthUser;
  readonly mapId: MapId;
}

/** Command to apply map edit operations to one owned map. */
export interface EditMapServiceCommand {
  readonly actor: AuthUser;
  readonly mapId: MapId;
  readonly operations: readonly MapEditOperation[];
}

/** Public capability boundary for the maps domain. */
export interface Interface {
  readonly createMap: (
    command: CreateMapServiceCommand
  ) => Effect.Effect<MapDetail, PersistenceError>;
  readonly listMaps: (
    actor: AuthUser
  ) => Effect.Effect<Map[], PersistenceError>;
  readonly getMap: (
    command: GetMapServiceCommand
  ) => Effect.Effect<MapDetail, MapNotFound | PersistenceError>;
  readonly editMap: (
    command: EditMapServiceCommand
  ) => Effect.Effect<
    MapDetail,
    MapNotFound | MapEditInvalid | PersistenceError
  >;
}

/** Context service tag for the maps domain. */
export class Service extends Context.Service<Service, Interface>()(
  "maps/Maps"
) {}

/** Provides the maps service with its repository and use cases. */
export const layer = Layer.effect(
  Service,
  Effect.gen(function* mapsService() {
    const sql = yield* SqlClient.SqlClient;
    const repo: MapsRepo = makeMapsRepo(sql);
    const createMap = makeCreateMap({ sql, repo });
    const getMap = makeGetMap({ repo });
    const editMap = makeEditMap({ sql, repo });
    const listMaps = Effect.fn("Maps.listMaps")(function* listMaps(
      actor: AuthUser
    ) {
      return yield* repo.listMapsByOwnerId(actor);
    });

    return Service.of({ createMap, listMaps, getMap, editMap });
  })
);

export * as Maps from "./maps.service.ts";
