/* eslint-disable no-redeclare */
import {
  DiagramArrowheads,
  DiagramArrowType,
  DiagramCardinality,
  DiagramStrokeColor,
  DiagramStrokeStyle,
  DiagramStrokeWidth,
  MapEdgeId,
  MapEdgeInput,
  MapEditOperation,
  MapNodeId,
  MapNodeInput,
} from "@comap/shared";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";

/** Active diagram editor tool: select, hand, node placement, or edge drawing. */
export const DiagramEditorTool = Schema.Literals([
  "select",
  "hand",
  "node",
  "edge",
]);
/** Type of the active diagram editor tool. */
export type DiagramEditorTool = typeof DiagramEditorTool.Type;

/** Corner handle used when resizing the current diagram node selection. */
export const DiagramEditorResizeHandle = Schema.Literals([
  "nw",
  "ne",
  "se",
  "sw",
]);
/** Type of a corner handle used when resizing a node selection. */
export type DiagramEditorResizeHandle = typeof DiagramEditorResizeHandle.Type;

/** Endpoint of a diagram edge changed while rewiring it on the canvas. */
export const DiagramEditorEdgeEndpoint = Schema.Literals(["source", "target"]);
/** Type of a diagram edge endpoint changed during rewiring. */
export type DiagramEditorEdgeEndpoint = typeof DiagramEditorEdgeEndpoint.Type;

/** Kind of local history transition applied after one edit command succeeds. */
export const DiagramEditorEditAction = Schema.Literals([
  "record",
  "undo",
  "redo",
]);
/** Type of a local history transition applied after an edit command succeeds. */
export type DiagramEditorEditAction = typeof DiagramEditorEditAction.Type;

/** Editable diagram edge style field changed from the floating edge style panel. */
export const DiagramEditorEdgeStyleField = Schema.Literals([
  "strokeColor",
  "strokeWidth",
  "strokeStyle",
  "arrowType",
  "arrowheads",
]);
/** Type of an editable diagram edge style field changed from the style panel. */
export type DiagramEditorEdgeStyleField =
  typeof DiagramEditorEdgeStyleField.Type;

/** Editable diagram edge style value changed from the floating edge style panel. */
export const DiagramEditorEdgeStyleValue = Schema.Union([
  DiagramStrokeColor,
  DiagramStrokeWidth,
  DiagramStrokeStyle,
  DiagramArrowType,
  DiagramArrowheads,
]);
/** Type of an editable diagram edge style value changed from the style panel. */
export type DiagramEditorEdgeStyleValue =
  typeof DiagramEditorEdgeStyleValue.Type;

/** Serializable node and edge snapshot stored for diagram copy and paste. */
export const DiagramEditorClipboardSnapshot = Schema.Struct({
  nodes: Schema.Array(MapNodeInput),
  edges: Schema.Array(MapEdgeInput),
});
/** Type of a serializable node and edge snapshot stored for copy and paste. */
export type DiagramEditorClipboardSnapshot =
  typeof DiagramEditorClipboardSnapshot.Type;

/** One node attribute row edited in the inline entity editor. */
export const DiagramInlineAttributeDraft = Schema.Struct({
  name: Schema.String,
  type: Schema.String,
});
/** Type of one node attribute row edited in the inline entity editor. */
export type DiagramInlineAttributeDraft =
  typeof DiagramInlineAttributeDraft.Type;

/** Inline editor draft for one diagram node or edge, including validation error copy. */
export const DiagramEditorEditingDraft = UiSchema.TaggedEnum({
  Node: {
    nodeId: MapNodeId,
    label: Schema.String,
    attributes: Schema.Array(DiagramInlineAttributeDraft),
    error: Schema.NullOr(Schema.String),
  },
  Edge: {
    edgeId: MapEdgeId,
    label: Schema.String,
    sourceCardinality: DiagramCardinality,
    targetCardinality: DiagramCardinality,
    error: Schema.NullOr(Schema.String),
  },
});
/** Type of an inline editor draft for one diagram node or edge. */
export type DiagramEditorEditingDraft = typeof DiagramEditorEditingDraft.Type;

/** Pointer interaction currently active on the diagram canvas. */
export const DiagramEditorInteraction = UiSchema.TaggedEnum({
  Idle: {},
  Panning: {
    pointerId: Schema.Number,
    lastClientX: Schema.Number,
    lastClientY: Schema.Number,
  },
  Marquee: {
    pointerId: Schema.Number,
    startClientX: Schema.Number,
    startClientY: Schema.Number,
    currentClientX: Schema.Number,
    currentClientY: Schema.Number,
    additive: Schema.Boolean,
  },
  MovingNodes: {
    pointerId: Schema.Number,
    pressedNodeId: MapNodeId,
    collapseSelectionOnClick: Schema.Boolean,
    startWorldX: Schema.Number,
    startWorldY: Schema.Number,
    deltaX: Schema.Number,
    deltaY: Schema.Number,
  },
  ResizingNodes: {
    pointerId: Schema.Number,
    handle: DiagramEditorResizeHandle,
    startWorldX: Schema.Number,
    startWorldY: Schema.Number,
    deltaX: Schema.Number,
    deltaY: Schema.Number,
  },
  ConnectingEdge: {
    pointerId: Schema.Number,
    sourceNodeId: MapNodeId,
    startWorldX: Schema.Number,
    startWorldY: Schema.Number,
    currentWorldX: Schema.Number,
    currentWorldY: Schema.Number,
    dragged: Schema.Boolean,
  },
  RewiringEdge: {
    pointerId: Schema.Number,
    edgeId: MapEdgeId,
    endpoint: DiagramEditorEdgeEndpoint,
    currentWorldX: Schema.Number,
    currentWorldY: Schema.Number,
  },
});
/** Type of a pointer interaction active on the diagram canvas. */
export type DiagramEditorInteraction = typeof DiagramEditorInteraction.Type;

/** One undo/redo history entry with forward and inverse map edit operations. */
export const DiagramEditorHistoryEntry = Schema.Struct({
  id: Schema.Number,
  operations: Schema.Array(MapEditOperation),
  inverse: Schema.Array(MapEditOperation),
});
/** Type of one undo/redo history entry with forward and inverse operations. */
export type DiagramEditorHistoryEntry = typeof DiagramEditorHistoryEntry.Type;

/** Base camera fit computed once from the scene bounds and viewport size. */
export const DiagramEditorCameraFit = Schema.Struct({
  scale: Schema.Number,
  centerX: Schema.Number,
  centerY: Schema.Number,
});
/** Type of the stored base camera fit. */
export type DiagramEditorCameraFit = typeof DiagramEditorCameraFit.Type;

/** Failed diagram edit batch kept for an explicit retry. */
export const DiagramEditorRetryState = Schema.Struct({
  action: DiagramEditorEditAction,
  entryId: Schema.Number,
  operations: Schema.Array(MapEditOperation),
  inverse: Schema.Array(MapEditOperation),
  message: Schema.String,
});
/** Type of a failed diagram edit batch kept for an explicit retry. */
export type DiagramEditorRetryState = typeof DiagramEditorRetryState.Type;

/** Encodable editor model for selection, tools, interactions, history, and save state. */
export const DiagramEditorModelSchema = Schema.Struct({
  zoom: Schema.Number,
  panX: Schema.Number,
  panY: Schema.Number,
  viewportLeft: Schema.Number,
  viewportTop: Schema.Number,
  viewportWidth: Schema.Number,
  viewportHeight: Schema.Number,
  cameraFit: Schema.NullOr(DiagramEditorCameraFit),
  tool: DiagramEditorTool,
  selectedNodeToolKind: Schema.NullOr(Schema.String),
  selectedNodeIds: Schema.Array(MapNodeId),
  selectedEdgeIds: Schema.Array(MapEdgeId),
  interaction: DiagramEditorInteraction,
  editing: Schema.NullOr(DiagramEditorEditingDraft),
  clipboard: Schema.NullOr(DiagramEditorClipboardSnapshot),
  undoStack: Schema.Array(DiagramEditorHistoryEntry),
  redoStack: Schema.Array(DiagramEditorHistoryEntry),
  nextHistoryId: Schema.Number,
  pendingEditCount: Schema.Number,
  retry: Schema.NullOr(DiagramEditorRetryState),
  savedCountdownMs: Schema.Number,
});
/** Type of the encodable diagram editor model. */
export type DiagramEditorModel = typeof DiagramEditorModelSchema.Type;

/** Messages sent by the diagram canvas editor view, subscriptions, and edit commands. */
export const DiagramEditorMessage = UiSchema.TaggedEnum({
  PressedDiagramBackground: {
    pointerId: Schema.Number,
    x: Schema.Number,
    y: Schema.Number,
    button: Schema.Number,
    shift: Schema.Boolean,
  },
  PressedDiagramNode: {
    pointerId: Schema.Number,
    x: Schema.Number,
    y: Schema.Number,
    button: Schema.Number,
    shift: Schema.Boolean,
    nodeId: MapNodeId,
  },
  PressedDiagramEdge: {
    pointerId: Schema.Number,
    x: Schema.Number,
    y: Schema.Number,
    button: Schema.Number,
    shift: Schema.Boolean,
    edgeId: MapEdgeId,
  },
  PressedDiagramResizeHandle: {
    pointerId: Schema.Number,
    x: Schema.Number,
    y: Schema.Number,
    button: Schema.Number,
    handle: DiagramEditorResizeHandle,
  },
  PressedDiagramEdgeHandle: {
    pointerId: Schema.Number,
    x: Schema.Number,
    y: Schema.Number,
    button: Schema.Number,
    edgeId: MapEdgeId,
    endpoint: DiagramEditorEdgeEndpoint,
  },
  PressedDiagramInlineControl: {},
  MovedDiagramPointer: {
    pointerId: Schema.Number,
    x: Schema.Number,
    y: Schema.Number,
  },
  ReleasedDiagramPointer: {
    pointerId: Schema.Number,
    x: Schema.Number,
    y: Schema.Number,
  },
  CancelledDiagramPointer: { pointerId: Schema.Number },
  DoubleClickedDiagramNode: { nodeId: MapNodeId },
  DoubleClickedDiagramEdge: { edgeId: MapEdgeId },
  SelectedSelectTool: {},
  SelectedHandTool: {},
  SelectedNodeTool: { kind: Schema.String },
  SelectedEdgeTool: {},
  ZoomedInCanvas: {},
  ZoomedOutCanvas: {},
  FittedCanvas: {},
  ScrolledCanvas: {
    deltaX: Schema.Number,
    deltaY: Schema.Number,
    ctrl: Schema.Boolean,
    meta: Schema.Boolean,
  },
  ResizedCanvas: {
    left: Schema.Number,
    top: Schema.Number,
    width: Schema.Number,
    height: Schema.Number,
  },
  PannedCanvasByKey: { key: Schema.String },
  UndoDiagramEdit: {},
  RedoDiagramEdit: {},
  DuplicateDiagramElements: {},
  DeleteDiagramElements: {},
  CopyDiagramElements: {},
  PasteDiagramElements: {},
  SelectAllDiagramElements: {},
  PressedEnter: {},
  PressedEscape: {},
  RetrySaveDiagramEdit: {},
  UpdatedDiagramInlineLabel: { value: Schema.String },
  UpdatedDiagramAttributeName: {
    index: Schema.Number,
    value: Schema.String,
  },
  UpdatedDiagramAttributeType: {
    index: Schema.Number,
    value: Schema.String,
  },
  AddedDiagramAttributeRow: {},
  RemovedDiagramAttributeRow: { index: Schema.Number },
  UpdatedDiagramEdgeSourceCardinality: { value: DiagramCardinality },
  UpdatedDiagramEdgeTargetCardinality: { value: DiagramCardinality },
  UpdatedDiagramEdgeStyle: {
    field: DiagramEditorEdgeStyleField,
    value: DiagramEditorEdgeStyleValue,
  },
  CommittedDiagramInlineEditor: { focusViewport: Schema.Boolean },
  SucceededDiagramEdit: {
    action: DiagramEditorEditAction,
    entryId: Schema.Number,
    operations: Schema.Array(MapEditOperation),
    inverse: Schema.Array(MapEditOperation),
  },
  FailedDiagramEdit: {
    action: DiagramEditorEditAction,
    entryId: Schema.Number,
    operations: Schema.Array(MapEditOperation),
    inverse: Schema.Array(MapEditOperation),
    message: Schema.String,
  },
  TickedSavedStatus: { delta: Schema.Number },
});

/** Creates the initial empty diagram editor model. */
export const makeInitialDiagramEditorModel = (): DiagramEditorModel => ({
  zoom: 1,
  panX: 0,
  panY: 0,
  viewportLeft: 0,
  viewportTop: 0,
  viewportWidth: 0,
  viewportHeight: 0,
  cameraFit: null,
  tool: "select",
  selectedNodeToolKind: null,
  selectedNodeIds: [],
  selectedEdgeIds: [],
  interaction: DiagramEditorInteraction.Idle(),
  editing: null,
  clipboard: null,
  undoStack: [],
  redoStack: [],
  nextHistoryId: 1,
  pendingEditCount: 0,
  retry: null,
  savedCountdownMs: 0,
});
