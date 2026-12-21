import type { AuthUser, MapDetail, MapId, MapTypePreset } from "@comap/shared";
import { findMapTypePreset, MapNotFound } from "@comap/shared";
import { Effect, Result, Schema } from "effect";

import { PersistenceError } from "../errors.ts";
import type { MapsRepo } from "../repo.ts";
import { toPublicMap } from "../repo.ts";

/** Dependencies needed to read a map. */
export interface GetMapDeps {
  readonly repo: MapsRepo;
}

/** Input command to read one owned map. */
export interface GetMapCommand {
  readonly actor: AuthUser;
  readonly mapId: MapId;
}

const validateNodeData = (
  preset: MapTypePreset,
  node: MapDetail["nodes"][number]
) => {
  if (preset.seedNode === null || node.kind !== preset.seedNode.kind) {
    return Effect.succeed(node);
  }
  const validation = Schema.decodeResult(preset.seedNode.dataSchema)(node.data);
  if (Result.isFailure(validation)) {
    return Effect.fail(
      new PersistenceError({
        operation: "getMapValidateNode",
        cause: validation.failure,
      })
    );
  }
  return Effect.succeed(node);
};

/** Loads one owned map with its nodes and edges. */
export const makeGetMap = ({ repo }: GetMapDeps) =>
  Effect.fn("Maps.getMap")(function* getMap(command: GetMapCommand) {
    const map = yield* repo.findMapById(command.mapId);
    if (map === undefined) {
      return yield* new MapNotFound({ mapId: command.mapId });
    }
    if (map.ownerId !== command.actor.id) {
      return yield* new MapNotFound({ mapId: command.mapId });
    }

    const preset = findMapTypePreset(map.mapType, map.schemaVersion);
    if (preset === undefined) {
      return yield* new PersistenceError({
        operation: "getMapPreset",
        cause: new Error(
          "coMap maps error: missing map type preset for stored schema version"
        ),
      });
    }

    const nodes = yield* repo.listMapNodes(command.mapId);
    const edges = yield* repo.listMapEdges(command.mapId);

    const validatedNodes = yield* Effect.all(
      nodes.map((node) => validateNodeData(preset, node))
    );

    return {
      map: toPublicMap(map),
      nodes: validatedNodes,
      edges,
    } satisfies MapDetail;
  });
