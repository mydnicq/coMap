/* eslint-disable no-redeclare */
import { Schema } from "effect";

/** Branded identifier for a map. */
export const MapId = Schema.String.pipe(Schema.brand("MapId"));
/** Type of a branded map identifier. */
export type MapId = typeof MapId.Type;

/** Branded identifier for a map node. */
export const MapNodeId = Schema.String.pipe(Schema.brand("MapNodeId"));
/** Type of a branded map node identifier. */
export type MapNodeId = typeof MapNodeId.Type;

/** Branded identifier for a map edge. */
export const MapEdgeId = Schema.String.pipe(Schema.brand("MapEdgeId"));
/** Type of a branded map edge identifier. */
export type MapEdgeId = typeof MapEdgeId.Type;

/** Supported map types on the wire. */
export const MapType = Schema.Literals(["freeform", "sequence", "er", "flow"]);
/** Type of a supported map type. */
export type MapType = typeof MapType.Type;

/** Positive integer schema version stored on each map. */
export const MapSchemaVersion = Schema.Int.check(Schema.isGreaterThan(0));
/** Type of a map schema version number. */
export type MapSchemaVersion = typeof MapSchemaVersion.Type;

/** Public wire shape of a map without its owner identifier. */
export const Map = Schema.Struct({
  id: MapId,
  title: Schema.String,
  mapType: MapType,
  schemaVersion: MapSchemaVersion,
  createdAt: Schema.String,
  updatedAt: Schema.String,
});
/** Type of the public map wire shape. */
export type Map = typeof Map.Type;

/** Public wire shape of one node inside a map. */
export const MapNode = Schema.Struct({
  id: MapNodeId,
  mapId: MapId,
  kind: Schema.String,
  label: Schema.String,
  data: Schema.Json,
  ordinal: Schema.NullOr(Schema.Int),
  createdAt: Schema.String,
  updatedAt: Schema.String,
});
/** Type of the public map node wire shape. */
export type MapNode = typeof MapNode.Type;

/** Public wire shape of one edge between two map nodes. */
export const MapEdge = Schema.Struct({
  id: MapEdgeId,
  mapId: MapId,
  kind: Schema.String,
  label: Schema.NullOr(Schema.String),
  sourceNodeId: MapNodeId,
  targetNodeId: MapNodeId,
  data: Schema.Json,
  ordinal: Schema.NullOr(Schema.Int),
  createdAt: Schema.String,
  updatedAt: Schema.String,
});
/** Type of the public map edge wire shape. */
export type MapEdge = typeof MapEdge.Type;

/** Public wire shape of a map with its nodes and edges. */
export const MapDetail = Schema.Struct({
  map: Map,
  nodes: Schema.Array(MapNode),
  edges: Schema.Array(MapEdge),
});
/** Type of the public map detail wire shape. */
export type MapDetail = typeof MapDetail.Type;

/** Input payload to create a map with a title and map type. */
export const CreateMapInput = Schema.Struct({
  title: Schema.NonEmptyString,
  mapType: MapType,
});
/** Type of the create map input payload. */
export type CreateMapInput = typeof CreateMapInput.Type;
