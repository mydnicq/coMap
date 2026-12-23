/* eslint-disable no-redeclare */
import { Schema } from "effect";

import { MapEdgeId, MapNodeId } from "./schemas.ts";

/** Client-supplied node record for an upsert map edit with an optimistic identifier and creation time. */
export const MapNodeInput = Schema.Struct({
  id: MapNodeId,
  kind: Schema.String,
  label: Schema.String,
  data: Schema.Json,
  ordinal: Schema.NullOr(Schema.Int),
  createdAt: Schema.optional(Schema.String),
});
/** Type of a client-supplied node record for an upsert map edit. */
export type MapNodeInput = typeof MapNodeInput.Type;

/** Client-supplied edge record for an upsert map edit with an optimistic identifier and creation time. */
export const MapEdgeInput = Schema.Struct({
  id: MapEdgeId,
  kind: Schema.String,
  label: Schema.NullOr(Schema.String),
  sourceNodeId: MapNodeId,
  targetNodeId: MapNodeId,
  data: Schema.Json,
  ordinal: Schema.NullOr(Schema.Int),
  createdAt: Schema.optional(Schema.String),
});
/** Type of a client-supplied edge record for an upsert map edit. */
export type MapEdgeInput = typeof MapEdgeInput.Type;

/** Tagged edit operation that inserts or replaces one map node by identifier. */
export const UpsertMapNodeOperation = Schema.TaggedStruct("UpsertMapNode", {
  node: MapNodeInput,
});
/** Type of a tagged map edit operation that upserts one node. */
export type UpsertMapNodeOperation = typeof UpsertMapNodeOperation.Type;

/** Tagged edit operation that deletes one map node by identifier. */
export const DeleteMapNodeOperation = Schema.TaggedStruct("DeleteMapNode", {
  nodeId: MapNodeId,
});
/** Type of a tagged map edit operation that deletes one node. */
export type DeleteMapNodeOperation = typeof DeleteMapNodeOperation.Type;

/** Tagged edit operation that inserts or replaces one map edge by identifier. */
export const UpsertMapEdgeOperation = Schema.TaggedStruct("UpsertMapEdge", {
  edge: MapEdgeInput,
});
/** Type of a tagged map edit operation that upserts one edge. */
export type UpsertMapEdgeOperation = typeof UpsertMapEdgeOperation.Type;

/** Tagged edit operation that deletes one map edge by identifier. */
export const DeleteMapEdgeOperation = Schema.TaggedStruct("DeleteMapEdge", {
  edgeId: MapEdgeId,
});
/** Type of a tagged map edit operation that deletes one edge. */
export type DeleteMapEdgeOperation = typeof DeleteMapEdgeOperation.Type;

/** Tagged map edit operation union applied in order by one map edit request. */
export const MapEditOperation = Schema.Union([
  UpsertMapNodeOperation,
  DeleteMapNodeOperation,
  UpsertMapEdgeOperation,
  DeleteMapEdgeOperation,
]);
/** Type of a tagged map edit operation applied in order by one map edit request. */
export type MapEditOperation = typeof MapEditOperation.Type;

/** Input payload for one map edit batch with operations applied in order. */
export const EditMapInput = Schema.Struct({
  operations: Schema.Array(MapEditOperation),
});
/** Type of the map edit input payload with operations applied in order. */
export type EditMapInput = typeof EditMapInput.Type;
