import type { AuthUser, MapEdge, MapNode } from "@comap/shared";
import {
  Map,
  MapEdgeId,
  MapId,
  MapNodeId,
  MapSchemaVersion,
  MapType,
} from "@comap/shared";
import { Effect, Option, Schema } from "effect";
import type { SqlClient } from "effect/sql";
import { SqlSchema } from "effect/sql";

import { PersistenceError } from "./errors.ts";

/** Internal map record that includes the owner identifier. */
const MapRecordSchema = Schema.Struct({
  id: MapId,
  ownerId: Schema.String,
  title: Schema.String,
  mapType: MapType,
  schemaVersion: MapSchemaVersion,
  createdAt: Schema.String,
  updatedAt: Schema.String,
});

/** Internal map record that includes the owner identifier. */
export type MapRecord = typeof MapRecordSchema.Type;

const MapNodeRowSchema = Schema.Struct({
  id: MapNodeId,
  mapId: MapId,
  kind: Schema.String,
  label: Schema.String,
  data: Schema.fromJsonString(Schema.Json),
  ordinal: Schema.NullOr(Schema.Int),
  createdAt: Schema.String,
  updatedAt: Schema.String,
});

const MapEdgeRowSchema = Schema.Struct({
  id: MapEdgeId,
  mapId: MapId,
  kind: Schema.String,
  label: Schema.NullOr(Schema.String),
  sourceNodeId: MapNodeId,
  targetNodeId: MapNodeId,
  data: Schema.fromJsonString(Schema.Json),
  ordinal: Schema.NullOr(Schema.Int),
  createdAt: Schema.String,
  updatedAt: Schema.String,
});

const mapPersistenceError =
  (operation: string) =>
  (cause: unknown): PersistenceError =>
    new PersistenceError({ operation, cause });

const encodeJsonData = (data: Schema.Json): string =>
  JSON.stringify(data) ?? "null";

/** Removes the internal owner identifier from a map record. */
export const toPublicMap = (record: MapRecord): Map => ({
  id: record.id,
  title: record.title,
  mapType: record.mapType,
  schemaVersion: record.schemaVersion,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt,
});

/** Repository operations for the maps domain. */
export interface MapsRepo {
  readonly insertMap: (
    record: MapRecord
  ) => Effect.Effect<MapRecord, PersistenceError>;
  readonly insertMapNode: (
    node: MapNode
  ) => Effect.Effect<MapNode, PersistenceError>;
  readonly upsertMapNode: (
    node: MapNode
  ) => Effect.Effect<MapNode, PersistenceError>;
  readonly deleteMapNode: (
    mapId: MapId,
    nodeId: MapNodeId
  ) => Effect.Effect<void, PersistenceError>;
  readonly upsertMapEdge: (
    edge: MapEdge
  ) => Effect.Effect<MapEdge, PersistenceError>;
  readonly deleteMapEdge: (
    mapId: MapId,
    edgeId: MapEdgeId
  ) => Effect.Effect<void, PersistenceError>;
  readonly updateMapUpdatedAt: (
    mapId: MapId,
    updatedAt: string
  ) => Effect.Effect<void, PersistenceError>;
  readonly findMapById: (
    mapId: MapId
  ) => Effect.Effect<MapRecord | undefined, PersistenceError>;
  readonly listMapNodes: (
    mapId: MapId
  ) => Effect.Effect<MapNode[], PersistenceError>;
  readonly listMapEdges: (
    mapId: MapId
  ) => Effect.Effect<MapEdge[], PersistenceError>;
  readonly listMapsByOwnerId: (
    actor: AuthUser
  ) => Effect.Effect<Map[], PersistenceError>;
}

/** Creates a maps repository bound to one SQLite client. */
export const makeMapsRepo = (sql: SqlClient.SqlClient): MapsRepo => {
  const insertMap = (record: MapRecord) =>
    sql`
      INSERT INTO maps (id, owner_id, title, map_type, schema_version, created_at, updated_at)
      VALUES (${record.id}, ${record.ownerId}, ${record.title}, ${record.mapType}, ${record.schemaVersion}, ${record.createdAt}, ${record.updatedAt})
    `.pipe(
      Effect.as(record),
      Effect.mapError(mapPersistenceError("insertMap"))
    );

  const insertMapNode = (node: MapNode) =>
    sql`
      INSERT INTO map_nodes (id, map_id, kind, label, data, ordinal, created_at, updated_at)
      VALUES (${node.id}, ${node.mapId}, ${node.kind}, ${node.label}, ${encodeJsonData(node.data)}, ${node.ordinal}, ${node.createdAt}, ${node.updatedAt})
    `.pipe(
      Effect.as(node),
      Effect.mapError(mapPersistenceError("insertMapNode"))
    );

  const upsertMapNode = (node: MapNode) =>
    sql`
      INSERT INTO map_nodes (id, map_id, kind, label, data, ordinal, created_at, updated_at)
      VALUES (${node.id}, ${node.mapId}, ${node.kind}, ${node.label}, ${encodeJsonData(node.data)}, ${node.ordinal}, ${node.createdAt}, ${node.updatedAt})
      ON CONFLICT(id) DO UPDATE SET
        kind = excluded.kind,
        label = excluded.label,
        data = excluded.data,
        ordinal = excluded.ordinal,
        updated_at = excluded.updated_at
    `.pipe(
      Effect.as(node),
      Effect.mapError(mapPersistenceError("upsertMapNode"))
    );

  const deleteMapNode = (mapId: MapId, nodeId: MapNodeId) =>
    sql`
      DELETE FROM map_nodes
      WHERE map_id = ${mapId} AND id = ${nodeId}
    `.pipe(
      Effect.asVoid,
      Effect.mapError(mapPersistenceError("deleteMapNode"))
    );

  const upsertMapEdge = (edge: MapEdge) =>
    sql`
      INSERT INTO map_edges (id, map_id, kind, label, source_node_id, target_node_id, data, ordinal, created_at, updated_at)
      VALUES (${edge.id}, ${edge.mapId}, ${edge.kind}, ${edge.label}, ${edge.sourceNodeId}, ${edge.targetNodeId}, ${encodeJsonData(edge.data)}, ${edge.ordinal}, ${edge.createdAt}, ${edge.updatedAt})
      ON CONFLICT(id) DO UPDATE SET
        kind = excluded.kind,
        label = excluded.label,
        source_node_id = excluded.source_node_id,
        target_node_id = excluded.target_node_id,
        data = excluded.data,
        ordinal = excluded.ordinal,
        updated_at = excluded.updated_at
    `.pipe(
      Effect.as(edge),
      Effect.mapError(mapPersistenceError("upsertMapEdge"))
    );

  const deleteMapEdge = (mapId: MapId, edgeId: MapEdgeId) =>
    sql`
      DELETE FROM map_edges
      WHERE map_id = ${mapId} AND id = ${edgeId}
    `.pipe(
      Effect.asVoid,
      Effect.mapError(mapPersistenceError("deleteMapEdge"))
    );

  const updateMapUpdatedAt = (mapId: MapId, updatedAt: string) =>
    sql`
      UPDATE maps
      SET updated_at = ${updatedAt}
      WHERE id = ${mapId}
    `.pipe(
      Effect.asVoid,
      Effect.mapError(mapPersistenceError("updateMapUpdatedAt"))
    );

  const selectMapById = SqlSchema.findOneOption({
    Request: Schema.Struct({ id: MapId }),
    Result: MapRecordSchema,
    execute: (request) => sql`
      SELECT
        id,
        owner_id AS "ownerId",
        title,
        map_type AS "mapType",
        schema_version AS "schemaVersion",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM maps
      WHERE id = ${request.id}
    `,
  });

  const findMapById = (mapId: MapId) =>
    selectMapById({ id: mapId }).pipe(
      Effect.map(Option.getOrUndefined),
      Effect.mapError(mapPersistenceError("findMapById"))
    );

  const selectMapNodes = SqlSchema.findAll({
    Request: Schema.Struct({ mapId: MapId }),
    Result: MapNodeRowSchema,
    execute: (request) => sql`
      SELECT
        id,
        map_id AS "mapId",
        kind,
        label,
        data,
        ordinal,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM map_nodes
      WHERE map_id = ${request.mapId}
      ORDER BY created_at ASC
    `,
  });

  const listMapNodes = (mapId: MapId) =>
    selectMapNodes({ mapId }).pipe(
      Effect.mapError(mapPersistenceError("listMapNodes"))
    );

  const selectMapEdges = SqlSchema.findAll({
    Request: Schema.Struct({ mapId: MapId }),
    Result: MapEdgeRowSchema,
    execute: (request) => sql`
      SELECT
        id,
        map_id AS "mapId",
        kind,
        label,
        source_node_id AS "sourceNodeId",
        target_node_id AS "targetNodeId",
        data,
        ordinal,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM map_edges
      WHERE map_id = ${request.mapId}
      ORDER BY created_at ASC
    `,
  });

  const listMapEdges = (mapId: MapId) =>
    selectMapEdges({ mapId }).pipe(
      Effect.mapError(mapPersistenceError("listMapEdges"))
    );

  const selectMapsByOwnerId = SqlSchema.findAll({
    Request: Schema.Struct({ ownerId: Schema.String }),
    Result: Map,
    execute: (request) => sql`
      SELECT
        id,
        title,
        map_type AS "mapType",
        schema_version AS "schemaVersion",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM maps
      WHERE owner_id = ${request.ownerId}
      ORDER BY created_at DESC
    `,
  });

  const listMapsByOwnerId = (actor: AuthUser) =>
    selectMapsByOwnerId({ ownerId: actor.id }).pipe(
      Effect.mapError(mapPersistenceError("listMapsByOwnerId"))
    );

  return {
    insertMap,
    insertMapNode,
    upsertMapNode,
    deleteMapNode,
    upsertMapEdge,
    deleteMapEdge,
    updateMapUpdatedAt,
    findMapById,
    listMapNodes,
    listMapEdges,
    listMapsByOwnerId,
  };
};
