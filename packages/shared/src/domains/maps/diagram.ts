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

/** Theme-aware stroke color token name for diagram edges. */
export const DiagramStrokeColor = Schema.Literals([
  "default",
  "blue",
  "violet",
  "mint",
  "amber",
  "danger",
]);
/** Type of a theme-aware stroke color token name for diagram edges. */
export type DiagramStrokeColor = typeof DiagramStrokeColor.Type;

/** Approved stroke width in pixels for diagram edges. */
export const DiagramStrokeWidth = Schema.Literals([1, 2, 4]);
/** Type of an approved stroke width in pixels for diagram edges. */
export type DiagramStrokeWidth = typeof DiagramStrokeWidth.Type;

/** Approved stroke dash style for diagram edges. */
export const DiagramStrokeStyle = Schema.Literals([
  "solid",
  "dashed",
  "dotted",
]);
/** Type of an approved stroke dash style for diagram edges. */
export type DiagramStrokeStyle = typeof DiagramStrokeStyle.Type;

/** Approved stroke dash style for diagram edges without dotted strokes. */
export const DiagramDashedStrokeStyle = Schema.Literals(["solid", "dashed"]);
/** Type of an approved stroke dash style for diagram edges without dotted strokes. */
export type DiagramDashedStrokeStyle = typeof DiagramDashedStrokeStyle.Type;

/** Approved path shape for a diagram edge arrow. */
export const DiagramArrowType = Schema.Literals(["straight", "curved"]);
/** Type of an approved path shape for a diagram edge arrow. */
export type DiagramArrowType = typeof DiagramArrowType.Type;

/** Approved arrowhead placement for a diagram edge. */
export const DiagramArrowheads = Schema.Literals([
  "none",
  "start",
  "end",
  "both",
]);
/** Type of an approved arrowhead placement for a diagram edge. */
export type DiagramArrowheads = typeof DiagramArrowheads.Type;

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
/** Type of empty stored data for a standard diagram edge kind. */
export type DiagramEdgeData = typeof DiagramEdgeData.Type;

/** Optional stored data for a freeform link edge with stroke and arrow styling. */
export const FreeformLinkData = Schema.Struct({
  strokeColor: Schema.optional(DiagramStrokeColor),
  strokeWidth: Schema.optional(DiagramStrokeWidth),
  strokeStyle: Schema.optional(DiagramStrokeStyle),
  arrowType: Schema.optional(DiagramArrowType),
  arrowheads: Schema.optional(DiagramArrowheads),
});
/** Type of optional stored data for a freeform link edge with stroke and arrow styling. */
export type FreeformLinkData = typeof FreeformLinkData.Type;

/** Optional stored data for a sequence message edge with stroke color and dash style. */
export const SequenceMessageData = Schema.Struct({
  strokeColor: Schema.optional(DiagramStrokeColor),
  strokeStyle: Schema.optional(DiagramDashedStrokeStyle),
});
/** Type of optional stored data for a sequence message edge with stroke color and dash style. */
export type SequenceMessageData = typeof SequenceMessageData.Type;

/** Optional stored data for an entity relationship edge with end cardinalities and stroke styling. */
export const EntityRelationshipData = Schema.Struct({
  sourceCardinality: Schema.optional(DiagramCardinality),
  targetCardinality: Schema.optional(DiagramCardinality),
  strokeColor: Schema.optional(DiagramStrokeColor),
  strokeStyle: Schema.optional(DiagramDashedStrokeStyle),
});
/** Type of optional stored data for an entity relationship edge with end cardinalities and stroke styling. */
export type EntityRelationshipData = typeof EntityRelationshipData.Type;

/** Optional stored data for a flowchart transition edge with stroke and arrow styling. */
export const FlowTransitionData = Schema.Struct({
  strokeColor: Schema.optional(DiagramStrokeColor),
  strokeWidth: Schema.optional(DiagramStrokeWidth),
  strokeStyle: Schema.optional(DiagramStrokeStyle),
  arrowType: Schema.optional(DiagramArrowType),
});
/** Type of optional stored data for a flowchart transition edge with stroke and arrow styling. */
export type FlowTransitionData = typeof FlowTransitionData.Type;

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
