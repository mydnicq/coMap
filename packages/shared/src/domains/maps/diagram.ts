/* eslint-disable no-redeclare */
import { Schema } from "effect";

/** Position of a diagram node in world pixels. */
export const DiagramPosition = Schema.Struct({
  x: Schema.Number,
  y: Schema.Number,
});
/** Type of a diagram node position in world pixels. */
export type DiagramPosition = typeof DiagramPosition.Type;

/** Stored size of a diagram node in world pixels with positive finite dimensions. */
export const DiagramNodeSize = Schema.Struct({
  width: Schema.Finite.check(Schema.isGreaterThan(0)),
  height: Schema.Finite.check(Schema.isGreaterThan(0)),
});
/** Type of a stored diagram node size in world pixels with positive finite dimensions. */
export type DiagramNodeSize = typeof DiagramNodeSize.Type;

/** Cardinality of one entity relationship end, one or many. */
export const DiagramCardinality = Schema.Literals(["one", "many"]);
/** Type of one entity relationship end cardinality. */
export type DiagramCardinality = typeof DiagramCardinality.Type;

/** One entity attribute row with a name and an optional type. */
export const EntityAttribute = Schema.Struct({
  name: Schema.NonEmptyString,
  type: Schema.optional(Schema.String),
});
/** Type of one entity attribute row with a name and an optional type. */
export type EntityAttribute = typeof EntityAttribute.Type;

/** Optional stored data for a standard diagram node kind. */
export const DiagramNodeData = Schema.Struct({
  position: Schema.optional(DiagramPosition),
  size: Schema.optional(DiagramNodeSize),
});
/** Type of optional stored data for a standard diagram node kind. */
export type DiagramNodeData = typeof DiagramNodeData.Type;

/** Optional stored data for an entity diagram node with attribute rows. */
export const EntityNodeData = Schema.Struct({
  position: Schema.optional(DiagramPosition),
  size: Schema.optional(DiagramNodeSize),
  attributes: Schema.optional(Schema.Array(EntityAttribute)),
});
/** Type of optional stored data for an entity diagram node with attribute rows. */
export type EntityNodeData = typeof EntityNodeData.Type;

/** Empty stored data for a standard diagram edge kind. */
export const DiagramEdgeData = Schema.Struct({});

/** Optional stored data for an entity relationship edge with end cardinalities. */
export const EntityRelationshipData = Schema.Struct({
  sourceCardinality: Schema.optional(DiagramCardinality),
  targetCardinality: Schema.optional(DiagramCardinality),
});
/** Type of optional stored data for an entity relationship edge with end cardinalities. */
export type EntityRelationshipData = typeof EntityRelationshipData.Type;

/** Approved diagram node kinds across current map type presets. */
export const DiagramNodeKind = Schema.Literals([
  "node",
  "participant",
  "entity",
  "start",
  "end",
  "process",
  "decision",
]);
/** Type of an approved diagram node kind across current map type presets. */
export type DiagramNodeKind = typeof DiagramNodeKind.Type;

/** Approved diagram edge kinds across current map type presets. */
export const DiagramEdgeKind = Schema.Literals([
  "link",
  "message",
  "relationship",
  "transition",
]);
/** Type of an approved diagram edge kind across current map type presets. */
export type DiagramEdgeKind = typeof DiagramEdgeKind.Type;
