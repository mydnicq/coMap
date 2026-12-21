import type { AuthUser, MapDetail, MapType } from "@comap/shared";
import {
  CURRENT_MAP_SCHEMA_VERSION,
  currentMapTypePreset,
  MapId,
  MapNodeId,
} from "@comap/shared";
import { Effect, Result, Schema } from "effect";
import type { SqlClient } from "effect/sql";

import { PersistenceError } from "../errors.ts";
import type { MapsRepo } from "../repo.ts";
import { toPublicMap } from "../repo.ts";

/** Dependencies needed to create a map. */
export interface CreateMapDeps {
  readonly sql: SqlClient.SqlClient;
  readonly repo: MapsRepo;
}

/** Input command to create a map for the current user. */
export interface CreateMapCommand {
  readonly actor: AuthUser;
  readonly title: string;
  readonly mapType: MapType;
}

/** Creates a map and its seed node in one transaction. */
export const makeCreateMap = ({ sql, repo }: CreateMapDeps) =>
  Effect.fn("Maps.createMap")(function* createMap(command: CreateMapCommand) {
    const preset = currentMapTypePreset(command.mapType);
    if (preset === undefined) {
      return yield* new PersistenceError({
        operation: "createMapPreset",
        cause: new Error("coMap maps error: missing current map type preset"),
      });
    }

    const now = new Date().toISOString();
    const mapId = MapId.make(crypto.randomUUID());

    const detail = yield* sql
      .withTransaction(
        Effect.gen(function* createMapTransaction() {
          const map = yield* repo.insertMap({
            id: mapId,
            ownerId: command.actor.id,
            title: command.title,
            mapType: command.mapType,
            schemaVersion: CURRENT_MAP_SCHEMA_VERSION,
            createdAt: now,
            updatedAt: now,
          });

          if (preset.seedNode === null) {
            return {
              map: toPublicMap(map),
              nodes: [],
              edges: [],
            } satisfies MapDetail;
          }

          const validation = Schema.decodeResult(preset.seedNode.dataSchema)(
            {}
          );
          if (Result.isFailure(validation)) {
            return yield* new PersistenceError({
              operation: "createMapSeed",
              cause: validation.failure,
            });
          }

          const seedNode = {
            id: MapNodeId.make(crypto.randomUUID()),
            mapId,
            kind: preset.seedNode.kind,
            label: command.title,
            data: {},
            ordinal: null,
            createdAt: now,
            updatedAt: now,
          };

          yield* repo.insertMapNode(seedNode);

          return {
            map: toPublicMap(map),
            nodes: [seedNode],
            edges: [],
          } satisfies MapDetail;
        })
      )
      .pipe(
        Effect.catchTag("SqlError", (cause) =>
          Effect.fail(new PersistenceError({ operation: "createMap", cause }))
        )
      );

    return detail;
  });
