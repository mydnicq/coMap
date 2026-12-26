import {
  currentMapTypePreset,
  edgeStyleCapabilitiesForMapType,
  MapEdgeId,
  MapNodeId,
  resolveEdgeStyle,
} from "@comap/shared";
import type {
  DiagramKindPreset,
  DiagramPosition,
  EdgeStyleCapabilities,
  MapDetail,
  MapEdge,
  MapEdgeInput,
  MapEditOperation,
  MapNode,
  MapNodeInput,
  MapType,
  ResolvedEdgeStyle,
  UpsertMapEdgeOperation,
  UpsertMapNodeOperation,
} from "@comap/shared";
import type { Schema } from "effect";

import type {
  DiagramEditorEdgeStyleField,
  DiagramEditorEdgeStyleValue,
} from "./diagram-editor-model.ts";
import type {
  DiagramScene,
  DiagramSceneBounds,
  DiagramSceneNode,
  DiagramScenePoint,
} from "./diagram-scene.ts";

/** Minimum width in world pixels kept when resizing a diagram selection. */
export const DIAGRAM_RESIZE_MIN_WIDTH = 40;
/** Minimum height in world pixels kept when resizing a diagram selection. */
export const DIAGRAM_RESIZE_MIN_HEIGHT = 32;
/** World offset in pixels applied when duplicating diagram elements. */
export const DIAGRAM_DUPLICATE_OFFSET: DiagramScenePoint = { x: 24, y: 24 };

/** Corner handle used to resize a diagram selection. */
export type DiagramResizeHandle = "nw" | "ne" | "se" | "sw";

/** Approved node or edge authoring tool metadata from the current map type preset. */
export interface DiagramAuthoringTool {
  readonly kind: string;
  readonly displayName: string;
  readonly defaultLabel: string | null;
  readonly defaultData: Schema.Json;
}

/** Input for creating a map node input at a world position. */
export interface CreateDiagramNodeInputOptions {
  readonly mapType: MapType;
  readonly kind: string;
  readonly position: DiagramPosition;
  readonly createdAt?: string;
}

/** Input for creating a map edge input between two node identifiers. */
export interface CreateDiagramEdgeInputOptions {
  readonly mapType: MapType;
  readonly kind: string;
  readonly sourceNodeId: MapNodeId;
  readonly targetNodeId: MapNodeId;
  readonly createdAt?: string;
}

/** Input for moving selected diagram nodes by a world delta. */
export interface MoveSelectedDiagramNodesInput {
  readonly scene: DiagramScene;
  readonly nodeIds: readonly MapNodeId[];
  readonly delta: DiagramScenePoint;
}

/** Input for resizing selected diagram nodes with one corner handle. */
export interface ResizeSelectedDiagramNodesInput {
  readonly scene: DiagramScene;
  readonly nodeIds: readonly MapNodeId[];
  readonly handle: DiagramResizeHandle;
  readonly delta: DiagramScenePoint;
}

/** Serializable snapshot of copied diagram nodes and their internal edges. */
export interface DiagramClipboardSnapshot {
  readonly nodes: readonly MapNodeInput[];
  readonly edges: readonly MapEdgeInput[];
}

/** Input for building a clipboard snapshot from selected diagram elements. */
export interface CopyDiagramSelectionInput {
  readonly scene: DiagramScene;
  readonly nodeIds: readonly MapNodeId[];
  readonly edgeIds?: readonly MapEdgeId[];
}

/** Input for pasting a diagram clipboard snapshot with a world offset. */
export interface PasteDiagramClipboardInput {
  readonly snapshot: DiagramClipboardSnapshot;
  readonly offset: DiagramScenePoint;
  readonly createdAt?: string;
}

/** Result of pasting or duplicating diagram clipboard contents. */
export interface PasteDiagramClipboardResult {
  readonly operations: readonly MapEditOperation[];
  readonly nodeIds: readonly MapNodeId[];
  readonly edgeIds: readonly MapEdgeId[];
}

/** Input for setting one edge style field on selected diagram edges. */
export interface BuildDiagramEdgeStyleOperationsInput {
  readonly mapType: MapType;
  readonly edges: readonly MapEdge[];
  readonly field: DiagramEditorEdgeStyleField;
  readonly value: DiagramEditorEdgeStyleValue;
}

/** Input for duplicating selected diagram elements with a small offset. */
export interface DuplicateDiagramSelectionInput {
  readonly scene: DiagramScene;
  readonly nodeIds: readonly MapNodeId[];
  readonly edgeIds?: readonly MapEdgeId[];
  readonly offset?: DiagramScenePoint;
  readonly createdAt?: string;
}

const isJsonRecord = (
  value: Schema.Json
): value is Record<string, Schema.Json> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const jsonRecord = (value: Schema.Json): Record<string, Schema.Json> | null =>
  isJsonRecord(value) ? value : null;

const readDiagramPosition = (data: Schema.Json): DiagramPosition | null => {
  const record = jsonRecord(data);
  if (record === null) {
    return null;
  }
  const { position } = record;
  if (position === undefined) {
    return null;
  }
  const positionRecord = jsonRecord(position);
  if (positionRecord === null) {
    return null;
  }
  const { x, y } = positionRecord;
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    return null;
  }
  return { x, y };
};

const mergeDiagramData = (
  data: Schema.Json,
  patch: Readonly<Record<string, Schema.Json>>
): Schema.Json => {
  const record = jsonRecord(data);
  return record === null ? patch : { ...record, ...patch };
};

const withDiagramPosition = (
  data: Schema.Json,
  position: DiagramPosition
): Schema.Json =>
  mergeDiagramData(data, {
    position: { x: position.x, y: position.y },
  });

const materializeDiagramPosition = (
  data: Schema.Json,
  position: DiagramPosition
): Schema.Json =>
  readDiagramPosition(data) === null
    ? withDiagramPosition(data, position)
    : data;

const toDiagramAuthoringTool = (
  preset: DiagramKindPreset
): DiagramAuthoringTool => ({
  kind: preset.kind,
  displayName: preset.displayName,
  defaultLabel: preset.defaultLabel,
  defaultData: preset.defaultData,
});

const mapNodeToInput = (
  node: MapNode,
  data: Schema.Json = node.data
): MapNodeInput => ({
  id: node.id,
  kind: node.kind,
  label: node.label,
  data,
  ordinal: node.ordinal,
  createdAt: node.createdAt,
});

const mapEdgeToInput = (
  edge: MapEdge,
  data: Schema.Json = edge.data
): MapEdgeInput => ({
  id: edge.id,
  kind: edge.kind,
  label: edge.label,
  sourceNodeId: edge.sourceNodeId,
  targetNodeId: edge.targetNodeId,
  data,
  ordinal: edge.ordinal,
  createdAt: edge.createdAt,
});

const resolveSelectedSceneNodes = (
  scene: DiagramScene,
  nodeIds: readonly MapNodeId[]
): readonly DiagramSceneNode[] => {
  const byId = new Map<MapNodeId, DiagramSceneNode>(
    scene.nodes.map((sceneNode) => [sceneNode.node.id, sceneNode])
  );
  const seen = new Set<MapNodeId>();
  const selected: DiagramSceneNode[] = [];
  for (const nodeId of nodeIds) {
    if (seen.has(nodeId)) {
      continue;
    }
    seen.add(nodeId);
    const sceneNode = byId.get(nodeId);
    if (sceneNode !== undefined) {
      selected.push(sceneNode);
    }
  }
  return selected;
};

const boundsForSceneNodes = (
  sceneNodes: readonly DiagramSceneNode[]
): DiagramSceneBounds | null => {
  if (sceneNodes.length === 0) {
    return null;
  }
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const sceneNode of sceneNodes) {
    const bounds = diagramNodeWorldBounds(sceneNode);
    left = Math.min(left, bounds.x);
    top = Math.min(top, bounds.y);
    right = Math.max(right, bounds.x + bounds.width);
    bottom = Math.max(bottom, bounds.y + bounds.height);
  }
  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  };
};

/** Lists approved node authoring tools for one map type from its current preset. */
export const listDiagramNodeTools = (
  mapType: MapType
): readonly DiagramAuthoringTool[] => {
  const preset = currentMapTypePreset(mapType);
  if (preset === undefined) {
    return [];
  }
  return preset.nodeKinds.map((nodeKind) => toDiagramAuthoringTool(nodeKind));
};

/** Returns the approved edge authoring tool for one map type from its current preset. */
export const getDiagramEdgeTool = (
  mapType: MapType
): DiagramAuthoringTool | null => {
  const preset = currentMapTypePreset(mapType);
  const [edgeKind] = preset?.edgeKinds ?? [];
  return edgeKind === undefined ? null : toDiagramAuthoringTool(edgeKind);
};

/** Creates a new map node input at a world point with approved preset metadata and a fresh UUID. */
export const createDiagramNodeInput = (
  options: CreateDiagramNodeInputOptions
): MapNodeInput => {
  const preset = currentMapTypePreset(options.mapType);
  const nodePreset = preset?.nodeKinds.find(
    (nodeKind) => nodeKind.kind === options.kind
  );
  if (nodePreset === undefined) {
    throw new Error(
      `Diagram node kind is not approved for this map type: ${options.kind}`
    );
  }
  const createdAt = options.createdAt ?? new Date().toISOString();
  const data = withDiagramPosition(nodePreset.defaultData, options.position);
  return {
    id: MapNodeId.make(crypto.randomUUID()),
    kind: nodePreset.kind,
    label: nodePreset.defaultLabel ?? nodePreset.displayName,
    data,
    ordinal: null,
    createdAt,
  };
};

/** Creates a new map edge input between two nodes with approved preset metadata and a fresh UUID. */
export const createDiagramEdgeInput = (
  options: CreateDiagramEdgeInputOptions
): MapEdgeInput => {
  const preset = currentMapTypePreset(options.mapType);
  const edgePreset = preset?.edgeKinds.find(
    (edgeKind) => edgeKind.kind === options.kind
  );
  if (edgePreset === undefined) {
    throw new Error(
      `Diagram edge kind is not approved for this map type: ${options.kind}`
    );
  }
  const createdAt = options.createdAt ?? new Date().toISOString();
  return {
    id: MapEdgeId.make(crypto.randomUUID()),
    kind: edgePreset.kind,
    label: edgePreset.defaultLabel,
    sourceNodeId: options.sourceNodeId,
    targetNodeId: options.targetNodeId,
    data: edgePreset.defaultData,
    ordinal: null,
    createdAt,
  };
};

/** Returns the world-pixel bounding box of one diagram scene node. */
export const diagramNodeWorldBounds = (
  sceneNode: DiagramSceneNode
): DiagramSceneBounds => ({
  x: sceneNode.x - sceneNode.width / 2,
  y: sceneNode.y - sceneNode.height / 2,
  width: sceneNode.width,
  height: sceneNode.height,
});

/** Returns the world-pixel bounding box of the selected scene nodes, or null when none exist. */
export const diagramSelectionBounds = (
  scene: DiagramScene,
  nodeIds: readonly MapNodeId[]
): DiagramSceneBounds | null => {
  const selectedNodes = resolveSelectedSceneNodes(scene, nodeIds);
  return boundsForSceneNodes(selectedNodes);
};

/** Builds node upsert operations that move selected nodes by a world delta, materializing scene positions. */
export const moveSelectedDiagramNodes = (
  input: MoveSelectedDiagramNodesInput
): readonly UpsertMapNodeOperation[] => {
  const selectedNodes = resolveSelectedSceneNodes(input.scene, input.nodeIds);
  const operations: UpsertMapNodeOperation[] = [];
  for (const sceneNode of selectedNodes) {
    const position = {
      x: sceneNode.x + input.delta.x,
      y: sceneNode.y + input.delta.y,
    };
    const data = withDiagramPosition(sceneNode.node.data, position);
    operations.push({
      _tag: "UpsertMapNode",
      node: mapNodeToInput(sceneNode.node, data),
    });
  }
  return operations;
};

/** Computes resized selection bounds while keeping the opposite corner fixed and enforcing minimum size. */
export const resizeDiagramSelectionBounds = (
  bounds: DiagramSceneBounds,
  handle: DiagramResizeHandle,
  delta: DiagramScenePoint
): DiagramSceneBounds => {
  const originalLeft = bounds.x;
  const originalTop = bounds.y;
  const originalRight = bounds.x + bounds.width;
  const originalBottom = bounds.y + bounds.height;
  let left = originalLeft;
  let top = originalTop;
  let right = originalRight;
  let bottom = originalBottom;
  switch (handle) {
    case "nw": {
      left = Math.min(
        originalRight - DIAGRAM_RESIZE_MIN_WIDTH,
        originalLeft + delta.x
      );
      top = Math.min(
        originalBottom - DIAGRAM_RESIZE_MIN_HEIGHT,
        originalTop + delta.y
      );
      break;
    }
    case "ne": {
      right = Math.max(
        originalLeft + DIAGRAM_RESIZE_MIN_WIDTH,
        originalRight + delta.x
      );
      top = Math.min(
        originalBottom - DIAGRAM_RESIZE_MIN_HEIGHT,
        originalTop + delta.y
      );
      break;
    }
    case "se": {
      right = Math.max(
        originalLeft + DIAGRAM_RESIZE_MIN_WIDTH,
        originalRight + delta.x
      );
      bottom = Math.max(
        originalTop + DIAGRAM_RESIZE_MIN_HEIGHT,
        originalBottom + delta.y
      );
      break;
    }
    case "sw": {
      left = Math.min(
        originalRight - DIAGRAM_RESIZE_MIN_WIDTH,
        originalLeft + delta.x
      );
      bottom = Math.max(
        originalTop + DIAGRAM_RESIZE_MIN_HEIGHT,
        originalBottom + delta.y
      );
      break;
    }
    default: {
      break;
    }
  }
  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  };
};

/** Builds node upsert operations that resize selected nodes within resized selection bounds. */
export const resizeSelectedDiagramNodes = (
  input: ResizeSelectedDiagramNodesInput
): readonly UpsertMapNodeOperation[] => {
  const selectedNodes = resolveSelectedSceneNodes(input.scene, input.nodeIds);
  const beforeBounds = boundsForSceneNodes(selectedNodes);
  if (
    beforeBounds === null ||
    !Number.isFinite(beforeBounds.width) ||
    !Number.isFinite(beforeBounds.height) ||
    beforeBounds.width <= 0 ||
    beforeBounds.height <= 0
  ) {
    return [];
  }
  const afterBounds = resizeDiagramSelectionBounds(
    beforeBounds,
    input.handle,
    input.delta
  );
  const scaleX = afterBounds.width / beforeBounds.width;
  const scaleY = afterBounds.height / beforeBounds.height;
  const operations: UpsertMapNodeOperation[] = [];
  for (const sceneNode of selectedNodes) {
    const relativeX = sceneNode.x - beforeBounds.x;
    const relativeY = sceneNode.y - beforeBounds.y;
    const position = {
      x: afterBounds.x + relativeX * scaleX,
      y: afterBounds.y + relativeY * scaleY,
    };
    const size = {
      width: sceneNode.width * scaleX,
      height: sceneNode.height * scaleY,
    };
    const data = mergeDiagramData(sceneNode.node.data, {
      position: { x: position.x, y: position.y },
      size: { width: size.width, height: size.height },
    });
    operations.push({
      _tag: "UpsertMapNode",
      node: mapNodeToInput(sceneNode.node, data),
    });
  }
  return operations;
};

const edgeStyleValueAllowed = (
  capabilities: EdgeStyleCapabilities,
  field: DiagramEditorEdgeStyleField,
  value: DiagramEditorEdgeStyleValue
): boolean => {
  switch (field) {
    case "strokeColor": {
      return capabilities.strokeColors.some((option) => option === value);
    }
    case "strokeWidth": {
      return capabilities.strokeWidths.some((option) => option === value);
    }
    case "strokeStyle": {
      return capabilities.strokeStyles.some((option) => option === value);
    }
    case "arrowType": {
      return capabilities.arrowTypes.some((option) => option === value);
    }
    case "arrowheads": {
      return capabilities.arrowheads.some((option) => option === value);
    }
    default: {
      return false;
    }
  }
};

const resolvedEdgeStyleFieldValue = (
  style: ResolvedEdgeStyle,
  field: DiagramEditorEdgeStyleField
): DiagramEditorEdgeStyleValue => {
  switch (field) {
    case "strokeColor": {
      return style.strokeColor;
    }
    case "strokeWidth": {
      return style.strokeWidth;
    }
    case "strokeStyle": {
      return style.strokeStyle;
    }
    case "arrowType": {
      return style.arrowType;
    }
    case "arrowheads": {
      return style.arrowheads;
    }
    default: {
      return style.strokeColor;
    }
  }
};

/** Builds upsert operations that set one edge style field on every edge, skipping when all already match. */
export const buildDiagramEdgeStyleOperations = (
  input: BuildDiagramEdgeStyleOperationsInput
): readonly UpsertMapEdgeOperation[] => {
  const capabilities = edgeStyleCapabilitiesForMapType(input.mapType);
  if (
    input.edges.length === 0 ||
    !edgeStyleValueAllowed(capabilities, input.field, input.value)
  ) {
    return [];
  }
  const allAlreadyMatch = input.edges.every(
    (edge) =>
      resolvedEdgeStyleFieldValue(
        resolveEdgeStyle(input.mapType, edge.data),
        input.field
      ) === input.value
  );
  if (allAlreadyMatch) {
    return [];
  }
  const patch: Record<string, Schema.Json> = {
    [input.field]: input.value,
  };
  const operations: UpsertMapEdgeOperation[] = [];
  for (const edge of input.edges) {
    operations.push({
      _tag: "UpsertMapEdge",
      edge: mapEdgeToInput(edge, mergeDiagramData(edge.data, patch)),
    });
  }
  return operations;
};

/** Builds a serializable clipboard snapshot from selected nodes and edges with selected endpoints. */
export const copyDiagramSelection = (
  input: CopyDiagramSelectionInput
): DiagramClipboardSnapshot => {
  const selectedNodes = resolveSelectedSceneNodes(input.scene, input.nodeIds);
  const selectedNodeIds = new Set<MapNodeId>(
    selectedNodes.map((sceneNode) => sceneNode.node.id)
  );
  const selectedEdgeIds =
    input.edgeIds === undefined ? null : new Set<MapEdgeId>(input.edgeIds);
  const nodes = selectedNodes.map((sceneNode) =>
    mapNodeToInput(
      sceneNode.node,
      materializeDiagramPosition(sceneNode.node.data, {
        x: sceneNode.x,
        y: sceneNode.y,
      })
    )
  );
  const edges: MapEdgeInput[] = [];
  for (const sceneEdge of input.scene.edges) {
    const { edge } = sceneEdge;
    if (
      !selectedNodeIds.has(edge.sourceNodeId) ||
      !selectedNodeIds.has(edge.targetNodeId)
    ) {
      continue;
    }
    if (selectedEdgeIds !== null && !selectedEdgeIds.has(edge.id)) {
      continue;
    }
    edges.push(mapEdgeToInput(edge));
  }
  return { nodes, edges };
};

/** Builds upsert operations for a clipboard snapshot with fresh ids, timestamp, and offset positions. */
export const pasteDiagramClipboard = (
  input: PasteDiagramClipboardInput
): PasteDiagramClipboardResult => {
  const createdAt = input.createdAt ?? new Date().toISOString();
  const nodeIdMap = new Map<MapNodeId, MapNodeId>();
  const operations: MapEditOperation[] = [];
  const nodeIds: MapNodeId[] = [];
  for (const node of input.snapshot.nodes) {
    const nextNodeId = MapNodeId.make(crypto.randomUUID());
    nodeIdMap.set(node.id, nextNodeId);
    nodeIds.push(nextNodeId);
    const currentPosition = readDiagramPosition(node.data) ?? { x: 0, y: 0 };
    const position = {
      x: currentPosition.x + input.offset.x,
      y: currentPosition.y + input.offset.y,
    };
    operations.push({
      _tag: "UpsertMapNode",
      node: {
        id: nextNodeId,
        kind: node.kind,
        label: node.label,
        data: withDiagramPosition(node.data, position),
        ordinal: node.ordinal,
        createdAt,
      },
    });
  }
  const edgeIds: MapEdgeId[] = [];
  for (const edge of input.snapshot.edges) {
    const sourceNodeId = nodeIdMap.get(edge.sourceNodeId);
    const targetNodeId = nodeIdMap.get(edge.targetNodeId);
    if (sourceNodeId === undefined || targetNodeId === undefined) {
      continue;
    }
    const nextEdgeId = MapEdgeId.make(crypto.randomUUID());
    edgeIds.push(nextEdgeId);
    operations.push({
      _tag: "UpsertMapEdge",
      edge: {
        id: nextEdgeId,
        kind: edge.kind,
        label: edge.label,
        sourceNodeId,
        targetNodeId,
        data: edge.data,
        ordinal: edge.ordinal,
        createdAt,
      },
    });
  }
  return { operations, nodeIds, edgeIds };
};

/** Copies and pastes selected diagram elements with a small default offset. */
export const duplicateDiagramSelection = (
  input: DuplicateDiagramSelectionInput
): PasteDiagramClipboardResult => {
  const snapshot = copyDiagramSelection({
    scene: input.scene,
    nodeIds: input.nodeIds,
    ...(input.edgeIds === undefined ? {} : { edgeIds: input.edgeIds }),
  });
  return pasteDiagramClipboard({
    snapshot,
    offset: input.offset ?? DIAGRAM_DUPLICATE_OFFSET,
    ...(input.createdAt === undefined ? {} : { createdAt: input.createdAt }),
  });
};

interface InvertMapEditState {
  readonly mapId: MapDetail["map"]["id"];
  readonly updatedAt: string;
  readonly nodes: Map<MapNodeId, MapNode>;
  readonly edges: Map<MapEdgeId, MapEdge>;
}

const invertUpsertMapNode = (
  state: InvertMapEditState,
  input: MapNodeInput
): MapEditOperation[] => {
  const existing = state.nodes.get(input.id);
  const inverse: MapEditOperation[] =
    existing === undefined
      ? [{ _tag: "DeleteMapNode", nodeId: input.id }]
      : [{ _tag: "UpsertMapNode", node: mapNodeToInput(existing) }];
  state.nodes.set(input.id, {
    id: input.id,
    mapId: state.mapId,
    kind: input.kind,
    label: input.label,
    data: input.data,
    ordinal: input.ordinal,
    createdAt: existing?.createdAt ?? input.createdAt ?? state.updatedAt,
    updatedAt: state.updatedAt,
  });
  return inverse;
};

const invertDeleteMapNode = (
  state: InvertMapEditState,
  nodeId: MapNodeId
): MapEditOperation[] => {
  const existingNode = state.nodes.get(nodeId);
  const connectedEdges: MapEdge[] = [];
  for (const edge of state.edges.values()) {
    if (edge.sourceNodeId === nodeId || edge.targetNodeId === nodeId) {
      connectedEdges.push(edge);
    }
  }
  const inverse: MapEditOperation[] = [];
  if (existingNode !== undefined) {
    inverse.push({ _tag: "UpsertMapNode", node: mapNodeToInput(existingNode) });
  }
  for (const edge of connectedEdges) {
    inverse.push({ _tag: "UpsertMapEdge", edge: mapEdgeToInput(edge) });
  }
  state.nodes.delete(nodeId);
  for (const edge of connectedEdges) {
    state.edges.delete(edge.id);
  }
  return inverse;
};

const invertUpsertMapEdge = (
  state: InvertMapEditState,
  input: MapEdgeInput
): MapEditOperation[] => {
  const existing = state.edges.get(input.id);
  const inverse: MapEditOperation[] =
    existing === undefined
      ? [{ _tag: "DeleteMapEdge", edgeId: input.id }]
      : [{ _tag: "UpsertMapEdge", edge: mapEdgeToInput(existing) }];
  state.edges.set(input.id, {
    id: input.id,
    mapId: state.mapId,
    kind: input.kind,
    label: input.label,
    sourceNodeId: input.sourceNodeId,
    targetNodeId: input.targetNodeId,
    data: input.data,
    ordinal: input.ordinal,
    createdAt: existing?.createdAt ?? input.createdAt ?? state.updatedAt,
    updatedAt: state.updatedAt,
  });
  return inverse;
};

const invertDeleteMapEdge = (
  state: InvertMapEditState,
  edgeId: MapEdgeId
): MapEditOperation[] => {
  const existing = state.edges.get(edgeId);
  if (existing === undefined) {
    return [];
  }
  state.edges.delete(edgeId);
  return [{ _tag: "UpsertMapEdge", edge: mapEdgeToInput(existing) }];
};

const invertOneMapEditOperation = (
  state: InvertMapEditState,
  operation: MapEditOperation
): MapEditOperation[] => {
  switch (operation._tag) {
    case "UpsertMapNode": {
      return invertUpsertMapNode(state, operation.node);
    }
    case "DeleteMapNode": {
      return invertDeleteMapNode(state, operation.nodeId);
    }
    case "UpsertMapEdge": {
      return invertUpsertMapEdge(state, operation.edge);
    }
    case "DeleteMapEdge": {
      return invertDeleteMapEdge(state, operation.edgeId);
    }
    default: {
      return [];
    }
  }
};

/** Builds an inverse operation batch that restores the map detail state before the given operations. */
export const invertMapEditOperations = (
  beforeDetail: MapDetail,
  operations: readonly MapEditOperation[]
): readonly MapEditOperation[] => {
  const state: InvertMapEditState = {
    mapId: beforeDetail.map.id,
    updatedAt: beforeDetail.map.updatedAt,
    nodes: new Map<MapNodeId, MapNode>(
      beforeDetail.nodes.map((node) => [node.id, node])
    ),
    edges: new Map<MapEdgeId, MapEdge>(
      beforeDetail.edges.map((edge) => [edge.id, edge])
    ),
  };
  const inverseGroups: MapEditOperation[][] = operations.map((operation) =>
    invertOneMapEditOperation(state, operation)
  );
  const inverseOperations: MapEditOperation[] = [];
  for (let index = inverseGroups.length - 1; index >= 0; index -= 1) {
    const group = inverseGroups[index];
    if (group === undefined) {
      continue;
    }
    inverseOperations.push(...group);
  }
  return inverseOperations;
};

/** Selects node ids whose world bounds intersect a world rectangle. */
export const selectDiagramNodesInMarquee = (
  scene: DiagramScene,
  rectangle: DiagramSceneBounds
): readonly MapNodeId[] => {
  const left = Math.min(rectangle.x, rectangle.x + rectangle.width);
  const right = Math.max(rectangle.x, rectangle.x + rectangle.width);
  const top = Math.min(rectangle.y, rectangle.y + rectangle.height);
  const bottom = Math.max(rectangle.y, rectangle.y + rectangle.height);
  const selected: MapNodeId[] = [];
  for (const sceneNode of scene.nodes) {
    const bounds = diagramNodeWorldBounds(sceneNode);
    const nodeRight = bounds.x + bounds.width;
    const nodeBottom = bounds.y + bounds.height;
    if (
      nodeRight >= left &&
      bounds.x <= right &&
      nodeBottom >= top &&
      bounds.y <= bottom
    ) {
      selected.push(sceneNode.node.id);
    }
  }
  return selected;
};

/** Returns edge ids whose source and target nodes are both selected. */
export const selectDiagramEdgesBetweenNodes = (
  scene: DiagramScene,
  selectedNodeIds: readonly MapNodeId[]
): readonly MapEdgeId[] => {
  const selected = new Set<MapNodeId>(selectedNodeIds);
  const selectedEdges: MapEdgeId[] = [];
  for (const sceneEdge of scene.edges) {
    const { edge } = sceneEdge;
    if (selected.has(edge.sourceNodeId) && selected.has(edge.targetNodeId)) {
      selectedEdges.push(edge.id);
    }
  }
  return selectedEdges;
};
