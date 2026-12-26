import type {
  AuthUser,
  MapDetail,
  MapEdge,
  MapEdgeId,
  MapEdgeInput,
  MapEditOperation,
  MapId,
  MapNode,
  MapNodeId,
  MapNodeInput,
  MapTypePreset,
} from "@comap/shared";
import {
  findEdgeKindPreset,
  findMapTypePreset,
  findNodeKindPreset,
  MapEditInvalid,
  MapNotFound,
} from "@comap/shared";
import { Effect, Result, Schema } from "effect";
import type { SqlClient } from "effect/sql";

import { PersistenceError } from "../errors.ts";
import type { MapsRepo } from "../repo.ts";
import { toPublicMap } from "../repo.ts";

/** Dependencies needed to edit a map authoring batch. */
export interface EditMapDeps {
  readonly sql: SqlClient.SqlClient;
  readonly repo: MapsRepo;
}

/** Input command to apply map edit operations to one owned map. */
export interface EditMapCommand {
  readonly actor: AuthUser;
  readonly mapId: MapId;
  readonly operations: readonly MapEditOperation[];
}

type PreparedMapEditAction =
  | { readonly _tag: "UpsertMapNode"; readonly node: MapNode }
  | { readonly _tag: "DeleteMapNode"; readonly nodeId: MapNodeId }
  | { readonly _tag: "UpsertMapEdge"; readonly edge: MapEdge }
  | { readonly _tag: "DeleteMapEdge"; readonly edgeId: MapEdgeId };

interface EditMapPlanningState {
  readonly mapId: MapId;
  readonly now: string;
  readonly workingNodes: Map<MapNodeId, MapNode>;
  readonly workingEdges: Map<MapEdgeId, MapEdge>;
  readonly actions: PreparedMapEditAction[];
}

const validateNodeInput = (
  preset: MapTypePreset,
  input: MapNodeInput
): MapEditInvalid | undefined => {
  const kindPreset = findNodeKindPreset(preset, input.kind);
  if (kindPreset === undefined) {
    return new MapEditInvalid({
      reason:
        "coMap edit map error: node kind is not approved for this map type",
    });
  }
  const validation = Schema.decodeResult(kindPreset.dataSchema)(input.data);
  if (Result.isFailure(validation)) {
    return new MapEditInvalid({
      reason: "coMap edit map error: node data is invalid for its kind",
    });
  }
  return undefined;
};

const validateEdgeInput = (
  preset: MapTypePreset,
  input: MapEdgeInput
): MapEditInvalid | undefined => {
  const kindPreset = findEdgeKindPreset(preset, input.kind);
  if (kindPreset === undefined) {
    return new MapEditInvalid({
      reason:
        "coMap edit map error: edge kind is not approved for this map type",
    });
  }
  const validation = Schema.decodeResult(kindPreset.dataSchema, {
    onExcessProperty: "error",
  })(input.data);
  if (Result.isFailure(validation)) {
    return new MapEditInvalid({
      reason: "coMap edit map error: edge data is invalid for its kind",
    });
  }
  return undefined;
};

const planNodeUpsert = (
  state: EditMapPlanningState,
  preset: MapTypePreset,
  input: MapNodeInput
): MapEditInvalid | undefined => {
  const invalid = validateNodeInput(preset, input);
  if (invalid !== undefined) {
    return invalid;
  }
  const existing = state.workingNodes.get(input.id);
  if (existing !== undefined && existing.mapId !== state.mapId) {
    return new MapEditInvalid({
      reason: "coMap edit map error: node map identifier does not match",
    });
  }
  const node: MapNode = {
    id: input.id,
    mapId: state.mapId,
    kind: input.kind,
    label: input.label,
    data: input.data,
    ordinal: input.ordinal,
    createdAt: existing?.createdAt ?? input.createdAt ?? state.now,
    updatedAt: state.now,
  };
  state.workingNodes.set(node.id, node);
  state.actions.push({ _tag: "UpsertMapNode", node });
  return undefined;
};

const planNodeDelete = (state: EditMapPlanningState, nodeId: MapNodeId) => {
  state.workingNodes.delete(nodeId);
  for (const [edgeId, edge] of state.workingEdges) {
    if (edge.sourceNodeId === nodeId || edge.targetNodeId === nodeId) {
      state.workingEdges.delete(edgeId);
    }
  }
  state.actions.push({ _tag: "DeleteMapNode", nodeId });
};

const planEdgeUpsert = (
  state: EditMapPlanningState,
  preset: MapTypePreset,
  input: MapEdgeInput
): MapEditInvalid | undefined => {
  const invalid = validateEdgeInput(preset, input);
  if (invalid !== undefined) {
    return invalid;
  }
  if (!state.workingNodes.has(input.sourceNodeId)) {
    return new MapEditInvalid({
      reason: "coMap edit map error: edge source node is not in the map",
    });
  }
  if (!state.workingNodes.has(input.targetNodeId)) {
    return new MapEditInvalid({
      reason: "coMap edit map error: edge target node is not in the map",
    });
  }
  const existing = state.workingEdges.get(input.id);
  if (existing !== undefined && existing.mapId !== state.mapId) {
    return new MapEditInvalid({
      reason: "coMap edit map error: edge map identifier does not match",
    });
  }
  const edge: MapEdge = {
    id: input.id,
    mapId: state.mapId,
    kind: input.kind,
    label: input.label,
    sourceNodeId: input.sourceNodeId,
    targetNodeId: input.targetNodeId,
    data: input.data,
    ordinal: input.ordinal,
    createdAt: existing?.createdAt ?? input.createdAt ?? state.now,
    updatedAt: state.now,
  };
  state.workingEdges.set(edge.id, edge);
  state.actions.push({ _tag: "UpsertMapEdge", edge });
  return undefined;
};

const planEdgeDelete = (state: EditMapPlanningState, edgeId: MapEdgeId) => {
  state.workingEdges.delete(edgeId);
  state.actions.push({ _tag: "DeleteMapEdge", edgeId });
};

const planMapEditOperations = (
  state: EditMapPlanningState,
  preset: MapTypePreset,
  operations: readonly MapEditOperation[]
): MapEditInvalid | undefined => {
  for (const operation of operations) {
    let invalid: MapEditInvalid | undefined;
    switch (operation._tag) {
      case "UpsertMapNode": {
        invalid = planNodeUpsert(state, preset, operation.node);
        break;
      }
      case "DeleteMapNode": {
        planNodeDelete(state, operation.nodeId);
        break;
      }
      case "UpsertMapEdge": {
        invalid = planEdgeUpsert(state, preset, operation.edge);
        break;
      }
      case "DeleteMapEdge": {
        planEdgeDelete(state, operation.edgeId);
        break;
      }
      default: {
        break;
      }
    }
    if (invalid !== undefined) {
      return invalid;
    }
  }
  return undefined;
};

const persistMapEditActions = (
  repo: MapsRepo,
  mapId: MapId,
  actions: readonly PreparedMapEditAction[]
) =>
  Effect.gen(function* persistPreparedMapEditActions() {
    for (const action of actions) {
      switch (action._tag) {
        case "UpsertMapNode": {
          yield* repo.upsertMapNode(action.node);
          break;
        }
        case "DeleteMapNode": {
          yield* repo.deleteMapNode(mapId, action.nodeId);
          break;
        }
        case "UpsertMapEdge": {
          yield* repo.upsertMapEdge(action.edge);
          break;
        }
        case "DeleteMapEdge": {
          yield* repo.deleteMapEdge(mapId, action.edgeId);
          break;
        }
        default: {
          break;
        }
      }
    }
  });

const nextMapEditTimestamp = (previousUpdatedAt: string): string => {
  const nowMs = Date.now();
  const previousMs = Date.parse(previousUpdatedAt);
  const nextMs = Number.isNaN(previousMs)
    ? nowMs
    : Math.max(nowMs, previousMs + 1);
  return new Date(nextMs).toISOString();
};

/** Applies one validated map edit batch in a transaction and returns the updated map detail. */
export const makeEditMap = ({ sql, repo }: EditMapDeps) =>
  Effect.fn("Maps.editMap")(function* editMap(command: EditMapCommand) {
    const detail = yield* sql
      .withTransaction(
        Effect.gen(function* editMapTransaction() {
          const map = yield* repo.findMapById(command.mapId);
          if (map === undefined || map.ownerId !== command.actor.id) {
            return yield* new MapNotFound({ mapId: command.mapId });
          }

          const preset = findMapTypePreset(map.mapType, map.schemaVersion);
          if (preset === undefined) {
            return yield* new PersistenceError({
              operation: "editMapPreset",
              cause: new Error(
                "coMap maps error: missing map type preset for stored schema version"
              ),
            });
          }

          const now = nextMapEditTimestamp(map.updatedAt);
          const existingNodes = yield* repo.listMapNodes(command.mapId);
          const existingEdges = yield* repo.listMapEdges(command.mapId);
          const planningState: EditMapPlanningState = {
            mapId: command.mapId,
            now,
            workingNodes: new Map(existingNodes.map((node) => [node.id, node])),
            workingEdges: new Map(existingEdges.map((edge) => [edge.id, edge])),
            actions: [],
          };
          const invalid = planMapEditOperations(
            planningState,
            preset,
            command.operations
          );
          if (invalid !== undefined) {
            return yield* invalid;
          }

          yield* persistMapEditActions(
            repo,
            command.mapId,
            planningState.actions
          );
          yield* repo.updateMapUpdatedAt(command.mapId, now);

          const nodes = yield* repo.listMapNodes(command.mapId);
          const edges = yield* repo.listMapEdges(command.mapId);

          return {
            map: toPublicMap({ ...map, updatedAt: now }),
            nodes,
            edges,
          } satisfies MapDetail;
        })
      )
      .pipe(
        Effect.catchTag("SqlError", (cause) =>
          Effect.fail(new PersistenceError({ operation: "editMap", cause }))
        )
      );

    return detail;
  });
