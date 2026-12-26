import { resolveEdgeStyle } from "@comap/shared";
import type {
  DiagramArrowheads,
  DiagramArrowType,
  DiagramStrokeColor,
  DiagramStrokeStyle,
  DiagramStrokeWidth,
  EntityAttribute,
  MapDetail,
  MapEdge,
  MapNode,
  MapType,
  ResolvedEdgeStyle,
} from "@comap/shared";

import { mapTypeTone } from "../domain.ts";

/** Smallest zoom factor the diagram canvas allows. */
export const DIAGRAM_MIN_ZOOM = 0.5;
/** Largest zoom factor the diagram canvas allows. */
export const DIAGRAM_MAX_ZOOM = 2;
/** Zoom step used by the diagram canvas zoom buttons. */
export const DIAGRAM_ZOOM_STEP = 0.25;

/** Visual shape used to render one diagram node. */
export type DiagramNodeShape =
  | "freeform"
  | "participant"
  | "entity"
  | "start"
  | "end"
  | "process"
  | "decision"
  | "unknown";

/** Visual shape used to render one diagram edge. */
export type DiagramEdgeShape =
  | "link"
  | "message"
  | "relationship"
  | "transition"
  | "unknown";

/** Cardinality mark rendered near one end of a relationship edge. */
export type DiagramCardinalityMark = "1" | "N";

/** Point in diagram world pixels. */
export interface DiagramScenePoint {
  readonly x: number;
  readonly y: number;
}

/** Label placed near an edge in diagram world pixels. */
export interface DiagramSceneLabel {
  readonly text: string;
  /** Label lines split on newline for SVG line rendering. */
  readonly lines: readonly string[];
  /** Horizontal center of the label in world pixels. */
  readonly x: number;
  /** First-line text baseline in world pixels. */
  readonly y: number;
}

/** One renderable diagram node with its resolved center and box size in world pixels. */
export interface DiagramSceneNode {
  readonly node: MapNode;
  readonly shape: DiagramNodeShape;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly attributes: readonly EntityAttribute[];
  readonly tone: string;
}

/** One renderable diagram edge with its SVG path, anchor points, and label or cardinality positions in world pixels. */
export interface DiagramSceneEdge {
  readonly edge: MapEdge;
  readonly shape: DiagramEdgeShape;
  readonly path: string;
  /** Whether the edge renders a start arrowhead. */
  readonly markerStart: boolean;
  readonly markerEnd: boolean;
  /** Resolved theme-aware stroke color token name applied by the view. */
  readonly strokeColor: DiagramStrokeColor;
  /** Resolved stroke width in pixels applied by the view. */
  readonly strokeWidth: DiagramStrokeWidth;
  /** Resolved stroke dash style applied by the view. */
  readonly strokeStyle: DiagramStrokeStyle;
  /** Resolved edge path shape used for arrow rendering. */
  readonly arrowType: DiagramArrowType;
  readonly label: DiagramSceneLabel | null;
  /** Resolved source anchor point used by the edge path in world pixels. */
  readonly sourcePoint: DiagramScenePoint;
  /** Resolved target anchor point used by the edge path in world pixels. */
  readonly targetPoint: DiagramScenePoint;
  /** Label anchor in world pixels, or the edge path midpoint when no label exists. */
  readonly labelPoint: DiagramScenePoint;
  readonly sourceCardinality: DiagramCardinalityMark | null;
  readonly targetCardinality: DiagramCardinalityMark | null;
  readonly sourceCardinalityPosition: DiagramScenePoint | null;
  readonly targetCardinalityPosition: DiagramScenePoint | null;
}

/** Vertical sequence lifeline in diagram world pixels. */
export interface DiagramSceneLifeline {
  readonly x: number;
  readonly top: number;
  readonly bottom: number;
}

/** Bounding box of all diagram scene geometry in world pixels. */
export interface DiagramSceneBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Pure render model for one map diagram. */
export interface DiagramScene {
  readonly nodes: readonly DiagramSceneNode[];
  readonly edges: readonly DiagramSceneEdge[];
  readonly lifelines: readonly DiagramSceneLifeline[];
  readonly bounds: DiagramSceneBounds | null;
  readonly empty: boolean;
}

/** Fit scale and bounds center used by the diagram canvas viewport. */
export interface DiagramFitView {
  readonly scale: number;
  readonly centerX: number;
  readonly centerY: number;
}

interface OrderableRecord {
  readonly ordinal: number | null;
  readonly createdAt: string;
  readonly id: string;
}

interface OrderedNode {
  readonly node: MapNode;
  readonly shape: DiagramNodeShape;
  readonly position: DiagramScenePoint | null;
  readonly attributes: readonly EntityAttribute[];
  readonly width: number;
  readonly height: number;
}

interface OrderedEdge {
  readonly edge: MapEdge;
  readonly shape: DiagramEdgeShape;
  readonly style: ResolvedEdgeStyle;
}

interface ResolvedNode extends OrderedNode {
  readonly x: number;
  readonly y: number;
}

interface NodeSize {
  readonly width: number;
  readonly height: number;
}

interface BuiltEdge {
  readonly sceneEdge: DiagramSceneEdge;
  readonly points: readonly DiagramScenePoint[];
}

interface FlowGraph {
  readonly children: Map<string, string[]>;
  readonly incoming: Map<string, number>;
}

interface FlowDepthSummary {
  readonly hasDepth: boolean;
  readonly maxDepth: number;
}

const FREEFORM_COLUMN_SPACING = 260;
const FREEFORM_ROW_SPACING = 150;
const FREEFORM_MIN_WIDTH = 140;
const FREEFORM_MAX_WIDTH = 320;
const FREEFORM_HEIGHT = 52;
const FLOW_COLUMN_SPACING = 240;
const FLOW_ROW_SPACING = 180;
const FLOW_START_MIN_WIDTH = 140;
const FLOW_START_HEIGHT = 48;
const FLOW_PROCESS_MIN_WIDTH = 160;
const FLOW_PROCESS_HEIGHT = 56;
const FLOW_DECISION_WIDTH = 180;
const FLOW_DECISION_HEIGHT = 104;
const ER_COLUMN_GAP = 120;
const ER_ROW_GAP = 100;
const ER_MIN_WIDTH = 200;
const ER_MAX_WIDTH = 360;
const ER_HEADER_HEIGHT = 44;
const ER_ATTRIBUTE_HEIGHT = 28;
const ER_VERTICAL_PADDING = 8;
const SEQUENCE_SPACING = 240;
const SEQUENCE_MIN_WIDTH = 130;
const SEQUENCE_MAX_WIDTH = 300;
const SEQUENCE_HEIGHT = 52;
const SEQUENCE_HEADER_GAP = 56;
const SEQUENCE_MESSAGE_ROW_HEIGHT = 64;
const DIAGRAM_FIT_PADDING = 48;
const DIAGRAM_FIT_MAX_SCALE = 1.2;
const DIAGRAM_FIT_MIN_SCALE = 0.2;
const CARDINALITY_EDGE_OFFSET = 16;
const CARDINALITY_SIDE_OFFSET = 8;
const FLOW_TRANSITION_SEPARATION = 56;
const FLOW_CURVED_TRANSITION_BEND_RATIO = 0.16;
const FLOW_CURVED_TRANSITION_BEND_MIN = 16;
const FLOW_CURVED_TRANSITION_BEND_MAX = 48;
const DIAGRAM_NODE_LINE_HEIGHT = 24;
const DIAGRAM_EDGE_LABEL_LINE_HEIGHT = 14;
const DIAGRAM_EDGE_LABEL_SINGLE_LINE_OFFSET = 8;
const DECISION_LABEL_CHARACTER_WIDTH = 8;
const DECISION_LABEL_HORIZONTAL_PADDING = 24;

const clampNumber = (value: number, minimum: number, maximum: number): number =>
  Math.min(maximum, Math.max(minimum, value));

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const parseNodePosition = (data: unknown): DiagramScenePoint | null => {
  if (!isRecord(data)) {
    return null;
  }
  const { position } = data;
  if (!isRecord(position)) {
    return null;
  }
  const { x, y } = position;
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) {
    return null;
  }
  return { x, y };
};

const parseNodeSize = (data: unknown): NodeSize | null => {
  if (!isRecord(data)) {
    return null;
  }
  const { size } = data;
  if (!isRecord(size)) {
    return null;
  }
  const { width, height } = size;
  if (!isFiniteNumber(width) || !isFiniteNumber(height)) {
    return null;
  }
  if (width <= 0 || height <= 0) {
    return null;
  }
  return { width, height };
};

const parseNodeAttributes = (data: unknown): EntityAttribute[] => {
  if (!isRecord(data)) {
    return [];
  }
  const { attributes: rawAttributes } = data;
  if (!Array.isArray(rawAttributes)) {
    return [];
  }
  const attributes: EntityAttribute[] = [];
  for (const rawAttribute of rawAttributes) {
    if (!isRecord(rawAttribute)) {
      continue;
    }
    const { name } = rawAttribute;
    if (typeof name !== "string" || name.length === 0) {
      continue;
    }
    const { type: rawType } = rawAttribute;
    if (rawType !== undefined && typeof rawType !== "string") {
      continue;
    }
    if (rawType === undefined) {
      attributes.push({ name });
    } else {
      attributes.push({ name, type: rawType });
    }
  }
  return attributes;
};

const parseCardinality = (
  data: unknown,
  key: "sourceCardinality" | "targetCardinality"
): DiagramCardinalityMark | null => {
  if (!isRecord(data)) {
    return null;
  }
  if (data[key] === "one") {
    return "1";
  }
  if (data[key] === "many") {
    return "N";
  }
  return null;
};

const compareOrdinals = (left: number | null, right: number | null): number => {
  if (left === right) {
    return 0;
  }
  if (left === null) {
    return 1;
  }
  if (right === null) {
    return -1;
  }
  return left - right;
};

const compareOrder = (
  left: OrderableRecord,
  right: OrderableRecord
): number => {
  const ordinalOrder = compareOrdinals(left.ordinal, right.ordinal);
  if (ordinalOrder !== 0) {
    return ordinalOrder;
  }
  if (left.createdAt !== right.createdAt) {
    return left.createdAt < right.createdAt ? -1 : 1;
  }
  if (left.id === right.id) {
    return 0;
  }
  return left.id < right.id ? -1 : 1;
};

const nodeShapeFor = (mapType: MapType, kind: string): DiagramNodeShape => {
  if (mapType === "freeform") {
    return kind === "node" ? "freeform" : "unknown";
  }
  if (mapType === "sequence") {
    return kind === "participant" ? "participant" : "unknown";
  }
  if (mapType === "er") {
    return kind === "entity" ? "entity" : "unknown";
  }
  if (mapType === "flow") {
    if (kind === "start") {
      return "start";
    }
    if (kind === "end") {
      return "end";
    }
    if (kind === "process") {
      return "process";
    }
    if (kind === "decision") {
      return "decision";
    }
  }
  return "unknown";
};

const edgeShapeFor = (mapType: MapType, kind: string): DiagramEdgeShape => {
  if (mapType === "freeform") {
    return kind === "link" ? "link" : "unknown";
  }
  if (mapType === "sequence") {
    return kind === "message" ? "message" : "unknown";
  }
  if (mapType === "er") {
    return kind === "relationship" ? "relationship" : "unknown";
  }
  if (mapType === "flow") {
    return kind === "transition" ? "transition" : "unknown";
  }
  return "unknown";
};

const labelLinesFor = (label: string): readonly string[] => label.split("\n");

const longestLabelLineLength = (lines: readonly string[]): number => {
  let longest = 0;
  for (const line of lines) {
    longest = Math.max(longest, line.length);
  }
  return longest;
};

const extraLabelLineHeight = (lineCount: number): number =>
  Math.max(0, lineCount - 1) * DIAGRAM_NODE_LINE_HEIGHT;

const entityWidth = (
  labelLines: readonly string[],
  attributes: readonly EntityAttribute[]
): number => {
  let widest = longestLabelLineLength(labelLines) * 8 + 60;
  for (const attribute of attributes) {
    const nameWidth = attribute.name.length * 7;
    const typeWidth =
      attribute.type === undefined ? 0 : attribute.type.length * 7 + 12;
    widest = Math.max(widest, nameWidth + typeWidth + 24);
  }
  return clampNumber(widest, ER_MIN_WIDTH, ER_MAX_WIDTH);
};

const entityHeight = (
  labelLineCount: number,
  attributes: readonly EntityAttribute[]
): number =>
  ER_HEADER_HEIGHT +
  extraLabelLineHeight(labelLineCount) +
  attributes.length * ER_ATTRIBUTE_HEIGHT +
  ER_VERTICAL_PADDING;

const decisionNodeSize = (labelLines: readonly string[]): NodeSize => {
  const lineCount = labelLines.length;
  if (lineCount <= 1) {
    return { width: FLOW_DECISION_WIDTH, height: FLOW_DECISION_HEIGHT };
  }
  const height = FLOW_DECISION_HEIGHT + extraLabelLineHeight(lineCount);
  const textWidth =
    longestLabelLineLength(labelLines) * DECISION_LABEL_CHARACTER_WIDTH +
    DECISION_LABEL_HORIZONTAL_PADDING;
  const textHeight = lineCount * DIAGRAM_NODE_LINE_HEIGHT;
  const availableWidthRatio = Math.max(0.2, 1 - textHeight / height);
  const width = Math.max(FLOW_DECISION_WIDTH, textWidth / availableWidthRatio);
  return { width, height };
};

const nodeSizeFor = (
  shape: DiagramNodeShape,
  label: string,
  attributes: readonly EntityAttribute[]
): NodeSize => {
  const labelLines = labelLinesFor(label);
  const longestLine = longestLabelLineLength(labelLines);
  const lineCount = labelLines.length;
  const extraHeight = extraLabelLineHeight(lineCount);
  if (shape === "start" || shape === "end") {
    return {
      width: Math.max(FLOW_START_MIN_WIDTH, longestLine * 9 + 88),
      height: FLOW_START_HEIGHT + extraHeight,
    };
  }
  if (shape === "process") {
    return {
      width: Math.max(FLOW_PROCESS_MIN_WIDTH, longestLine * 8 + 64),
      height: FLOW_PROCESS_HEIGHT + extraHeight,
    };
  }
  if (shape === "decision") {
    return decisionNodeSize(labelLines);
  }
  if (shape === "participant") {
    return {
      width: clampNumber(
        longestLine * 8 + 56,
        SEQUENCE_MIN_WIDTH,
        SEQUENCE_MAX_WIDTH
      ),
      height: SEQUENCE_HEIGHT + extraHeight,
    };
  }
  if (shape === "entity") {
    return {
      width: entityWidth(labelLines, attributes),
      height: entityHeight(lineCount, attributes),
    };
  }
  return {
    width: clampNumber(
      longestLine * 9 + 88,
      FREEFORM_MIN_WIDTH,
      FREEFORM_MAX_WIDTH
    ),
    height: FREEFORM_HEIGHT + extraHeight,
  };
};

const freeformFallbackCenters = (
  nodes: readonly OrderedNode[]
): Map<string, DiagramScenePoint> => {
  const centers = new Map<string, DiagramScenePoint>();
  const count = nodes.length;
  if (count === 0) {
    return centers;
  }
  const columns = Math.max(1, Math.ceil(Math.sqrt(count)));
  const rows = Math.max(1, Math.ceil(count / columns));
  for (const [index, item] of nodes.entries()) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    centers.set(item.node.id, {
      x: (column - (columns - 1) / 2) * FREEFORM_COLUMN_SPACING,
      y: (row - (rows - 1) / 2) * FREEFORM_ROW_SPACING,
    });
  }
  return centers;
};

const buildFlowGraph = (
  nodes: readonly OrderedNode[],
  edges: readonly OrderedEdge[]
): FlowGraph => {
  const nodeIds = new Set<string>(nodes.map((item) => item.node.id));
  const children = new Map<string, string[]>();
  const incoming = new Map<string, number>();
  for (const item of nodes) {
    children.set(item.node.id, []);
    incoming.set(item.node.id, 0);
  }
  for (const item of edges) {
    if (item.shape !== "transition") {
      continue;
    }
    const source = item.edge.sourceNodeId;
    const target = item.edge.targetNodeId;
    if (!nodeIds.has(source) || !nodeIds.has(target)) {
      continue;
    }
    children.get(source)?.push(target);
    incoming.set(target, (incoming.get(target) ?? 0) + 1);
  }
  return { children, incoming };
};

const assignFlowRootDepths = (
  nodes: readonly OrderedNode[],
  graph: FlowGraph,
  depths: Map<string, number>
): FlowDepthSummary => {
  const queue: string[] = [];
  for (const item of nodes) {
    if ((graph.incoming.get(item.node.id) ?? 0) !== 0) {
      continue;
    }
    depths.set(item.node.id, 0);
    queue.push(item.node.id);
  }
  let head = 0;
  let hasDepth = false;
  let maxDepth = 0;
  while (head < queue.length) {
    const id = queue[head];
    head += 1;
    if (id === undefined) {
      continue;
    }
    const depth = depths.get(id) ?? 0;
    if (!hasDepth || depth > maxDepth) {
      hasDepth = true;
      maxDepth = depth;
    }
    for (const childId of graph.children.get(id) ?? []) {
      if (depths.has(childId)) {
        continue;
      }
      depths.set(childId, depth + 1);
      queue.push(childId);
    }
  }
  return { hasDepth, maxDepth };
};

const assignFlowLeftoverDepths = (
  nodes: readonly OrderedNode[],
  graph: FlowGraph,
  depths: Map<string, number>,
  startDepth: number
): void => {
  let nextDepth = startDepth;
  for (const item of nodes) {
    if (depths.has(item.node.id)) {
      continue;
    }
    const componentQueue: string[] = [item.node.id];
    depths.set(item.node.id, nextDepth);
    let componentHead = 0;
    let componentMaxDepth = nextDepth;
    while (componentHead < componentQueue.length) {
      const current = componentQueue[componentHead];
      componentHead += 1;
      if (current === undefined) {
        continue;
      }
      const depth = depths.get(current) ?? nextDepth;
      if (depth > componentMaxDepth) {
        componentMaxDepth = depth;
      }
      for (const childId of graph.children.get(current) ?? []) {
        if (depths.has(childId)) {
          continue;
        }
        const childDepth = depth + 1;
        depths.set(childId, childDepth);
        componentQueue.push(childId);
        if (childDepth > componentMaxDepth) {
          componentMaxDepth = childDepth;
        }
      }
    }
    nextDepth = componentMaxDepth + 1;
  }
};

const assignFlowDepths = (
  nodes: readonly OrderedNode[],
  graph: FlowGraph
): Map<string, number> => {
  const depths = new Map<string, number>();
  const rootDepths = assignFlowRootDepths(nodes, graph, depths);
  assignFlowLeftoverDepths(
    nodes,
    graph,
    depths,
    rootDepths.hasDepth ? rootDepths.maxDepth + 1 : 0
  );
  return depths;
};

const placeFlowCenters = (
  nodes: readonly OrderedNode[],
  depths: Map<string, number>
): Map<string, DiagramScenePoint> => {
  const centers = new Map<string, DiagramScenePoint>();
  const rows = new Map<number, OrderedNode[]>();
  for (const item of nodes) {
    const depth = depths.get(item.node.id) ?? 0;
    const row = rows.get(depth);
    if (row === undefined) {
      rows.set(depth, [item]);
    } else {
      row.push(item);
    }
  }
  for (const [depth, row] of rows) {
    for (const [index, item] of row.entries()) {
      centers.set(item.node.id, {
        x: (index - (row.length - 1) / 2) * FLOW_COLUMN_SPACING,
        y: depth * FLOW_ROW_SPACING,
      });
    }
  }
  return centers;
};

const flowFallbackCenters = (
  nodes: readonly OrderedNode[],
  edges: readonly OrderedEdge[]
): Map<string, DiagramScenePoint> => {
  if (nodes.length === 0) {
    return new Map();
  }
  const graph = buildFlowGraph(nodes, edges);
  const depths = assignFlowDepths(nodes, graph);
  return placeFlowCenters(nodes, depths);
};

const sumNumbers = (values: readonly number[]): number => {
  let total = 0;
  for (const value of values) {
    total += value;
  }
  return total;
};

const erFallbackCenters = (
  nodes: readonly OrderedNode[]
): Map<string, DiagramScenePoint> => {
  const centers = new Map<string, DiagramScenePoint>();
  const count = nodes.length;
  if (count === 0) {
    return centers;
  }
  const columns = Math.min(3, count);
  const rows = Math.ceil(count / columns);
  const columnWidths = Array.from({ length: columns }, () => 0);
  const rowHeights = Array.from({ length: rows }, () => 0);
  for (const [index, item] of nodes.entries()) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    columnWidths[column] = Math.max(columnWidths[column] ?? 0, item.width);
    rowHeights[row] = Math.max(rowHeights[row] ?? 0, item.height);
  }
  const totalWidth = sumNumbers(columnWidths) + ER_COLUMN_GAP * (columns - 1);
  const totalHeight = sumNumbers(rowHeights) + ER_ROW_GAP * (rows - 1);
  const columnCenters: number[] = [];
  let cursorX = -totalWidth / 2;
  for (const width of columnWidths) {
    columnCenters.push(cursorX + width / 2);
    cursorX += width + ER_COLUMN_GAP;
  }
  const rowCenters: number[] = [];
  let cursorY = -totalHeight / 2;
  for (const height of rowHeights) {
    rowCenters.push(cursorY + height / 2);
    cursorY += height + ER_ROW_GAP;
  }
  for (const [index, item] of nodes.entries()) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    centers.set(item.node.id, {
      x: columnCenters[column] ?? 0,
      y: rowCenters[row] ?? 0,
    });
  }
  return centers;
};

const sequenceFallbackCenters = (
  nodes: readonly OrderedNode[]
): Map<string, DiagramScenePoint> => {
  const centers = new Map<string, DiagramScenePoint>();
  const count = nodes.length;
  for (const [index, item] of nodes.entries()) {
    centers.set(item.node.id, {
      x: (index - (count - 1) / 2) * SEQUENCE_SPACING,
      y: 0,
    });
  }
  return centers;
};

const fallbackCentersFor = (
  mapType: MapType,
  nodes: readonly OrderedNode[],
  edges: readonly OrderedEdge[]
): Map<string, DiagramScenePoint> => {
  if (mapType === "flow") {
    return flowFallbackCenters(nodes, edges);
  }
  if (mapType === "er") {
    return erFallbackCenters(nodes);
  }
  if (mapType === "sequence") {
    return sequenceFallbackCenters(nodes);
  }
  return freeformFallbackCenters(nodes);
};

const boxAnchor = (
  node: ResolvedNode,
  toward: DiagramScenePoint
): DiagramScenePoint => {
  const dx = toward.x - node.x;
  const dy = toward.y - node.y;
  if (dx === 0 && dy === 0) {
    return { x: node.x + node.width / 2, y: node.y };
  }
  const scaleX =
    dx === 0 ? Number.POSITIVE_INFINITY : node.width / 2 / Math.abs(dx);
  const scaleY =
    dy === 0 ? Number.POSITIVE_INFINITY : node.height / 2 / Math.abs(dy);
  const scale = Math.min(scaleX, scaleY);
  return { x: node.x + dx * scale, y: node.y + dy * scale };
};

const svgNumber = (value: number): string => {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? "0" : String(rounded);
};

const linePath = (start: DiagramScenePoint, end: DiagramScenePoint): string =>
  `M ${svgNumber(start.x)} ${svgNumber(start.y)} L ${svgNumber(end.x)} ${svgNumber(end.y)}`;

const curvePath = (
  start: DiagramScenePoint,
  control1: DiagramScenePoint,
  control2: DiagramScenePoint,
  end: DiagramScenePoint
): string =>
  `M ${svgNumber(start.x)} ${svgNumber(start.y)} C ${svgNumber(control1.x)} ${svgNumber(control1.y)} ${svgNumber(control2.x)} ${svgNumber(control2.y)} ${svgNumber(end.x)} ${svgNumber(end.y)}`;

const lineMidpoint = (
  start: DiagramScenePoint,
  end: DiagramScenePoint
): DiagramScenePoint => ({
  x: (start.x + end.x) / 2,
  y: (start.y + end.y) / 2,
});

const cubicMidpoint = (
  start: DiagramScenePoint,
  control1: DiagramScenePoint,
  control2: DiagramScenePoint,
  end: DiagramScenePoint
): DiagramScenePoint => ({
  x: (start.x + 3 * control1.x + 3 * control2.x + end.x) / 8,
  y: (start.y + 3 * control1.y + 3 * control2.y + end.y) / 8,
});

const resolvedSceneEdgeStyleFields = (
  style: ResolvedEdgeStyle
): Pick<
  DiagramSceneEdge,
  "strokeColor" | "strokeWidth" | "strokeStyle" | "arrowType"
> => ({
  strokeColor: style.strokeColor,
  strokeWidth: style.strokeWidth,
  strokeStyle: style.strokeStyle,
  arrowType: style.arrowType,
});

const freeformLinkMarkers = (
  arrowheads: DiagramArrowheads
): {
  readonly markerStart: boolean;
  readonly markerEnd: boolean;
} => ({
  markerStart: arrowheads === "start" || arrowheads === "both",
  markerEnd: arrowheads === "end" || arrowheads === "both",
});

const flowCurvedControls = (
  sourceAnchor: DiagramScenePoint,
  targetAnchor: DiagramScenePoint
): {
  readonly control1: DiagramScenePoint;
  readonly control2: DiagramScenePoint;
} => {
  const dx = targetAnchor.x - sourceAnchor.x;
  const dy = targetAnchor.y - sourceAnchor.y;
  const length = Math.hypot(dx, dy);
  const bend = clampNumber(
    length * FLOW_CURVED_TRANSITION_BEND_RATIO,
    FLOW_CURVED_TRANSITION_BEND_MIN,
    FLOW_CURVED_TRANSITION_BEND_MAX
  );
  if (Math.abs(dy) >= Math.abs(dx)) {
    const midX = (sourceAnchor.x + targetAnchor.x) / 2;
    return {
      control1: { x: midX + bend, y: sourceAnchor.y },
      control2: { x: midX - bend, y: targetAnchor.y },
    };
  }
  const midY = (sourceAnchor.y + targetAnchor.y) / 2;
  return {
    control1: { x: sourceAnchor.x, y: midY + bend },
    control2: { x: targetAnchor.x, y: midY - bend },
  };
};

const labelAbove = (
  text: string,
  point: DiagramScenePoint
): DiagramSceneLabel => {
  const lines = text.split("\n");
  if (lines.length <= 1) {
    return {
      text,
      lines,
      x: point.x,
      y: point.y - DIAGRAM_EDGE_LABEL_SINGLE_LINE_OFFSET,
    };
  }
  const blockHeight = lines.length * DIAGRAM_EDGE_LABEL_LINE_HEIGHT;
  return {
    text,
    lines,
    x: point.x,
    y: point.y - blockHeight / 2,
  };
};

const edgeLabelCenter = (label: DiagramSceneLabel): DiagramScenePoint => {
  if (label.lines.length <= 1) {
    return { x: label.x, y: label.y };
  }
  return {
    x: label.x,
    y:
      label.y + ((label.lines.length - 1) * DIAGRAM_EDGE_LABEL_LINE_HEIGHT) / 2,
  };
};

const edgeLabelBoundsPoints = (
  label: DiagramSceneLabel
): readonly DiagramScenePoint[] => {
  if (label.lines.length <= 1) {
    return [{ x: label.x, y: label.y }];
  }
  return [
    { x: label.x, y: label.y },
    {
      x: label.x,
      y: label.y + (label.lines.length - 1) * DIAGRAM_EDGE_LABEL_LINE_HEIGHT,
    },
  ];
};

const edgeLabelText = (label: string | null): string | null => {
  if (label === null) {
    return null;
  }
  const trimmed = label.trim();
  return trimmed.length === 0 ? null : trimmed;
};

const cardinalityPositions = (
  sourceAnchor: DiagramScenePoint,
  targetAnchor: DiagramScenePoint
): {
  readonly source: DiagramScenePoint;
  readonly target: DiagramScenePoint;
} => {
  const dx = targetAnchor.x - sourceAnchor.x;
  const dy = targetAnchor.y - sourceAnchor.y;
  const length = Math.hypot(dx, dy);
  const axis =
    length === 0 ? { x: 1, y: 0 } : { x: dx / length, y: dy / length };
  const perpendicular = { x: axis.y, y: -axis.x };
  return {
    source: {
      x:
        sourceAnchor.x +
        axis.x * CARDINALITY_EDGE_OFFSET +
        perpendicular.x * CARDINALITY_SIDE_OFFSET,
      y:
        sourceAnchor.y +
        axis.y * CARDINALITY_EDGE_OFFSET +
        perpendicular.y * CARDINALITY_SIDE_OFFSET,
    },
    target: {
      x:
        targetAnchor.x -
        axis.x * CARDINALITY_EDGE_OFFSET +
        perpendicular.x * CARDINALITY_SIDE_OFFSET,
      y:
        targetAnchor.y -
        axis.y * CARDINALITY_EDGE_OFFSET +
        perpendicular.y * CARDINALITY_SIDE_OFFSET,
    },
  };
};

const transitionSeparationFor = (
  edges: readonly OrderedEdge[]
): Map<string, number> => {
  const groups = new Map<string, OrderedEdge[]>();
  for (const item of edges) {
    if (item.shape !== "transition") {
      continue;
    }
    const key =
      item.edge.sourceNodeId < item.edge.targetNodeId
        ? `${item.edge.sourceNodeId}|${item.edge.targetNodeId}`
        : `${item.edge.targetNodeId}|${item.edge.sourceNodeId}`;
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, [item]);
    } else {
      group.push(item);
    }
  }
  const offsets = new Map<string, number>();
  for (const group of groups.values()) {
    if (group.length < 2) {
      continue;
    }
    for (const [index, item] of group.entries()) {
      offsets.set(
        item.edge.id,
        (index - (group.length - 1) / 2) * FLOW_TRANSITION_SEPARATION
      );
    }
  }
  return offsets;
};

const canonicalEdgeNormal = (
  source: ResolvedNode,
  target: ResolvedNode
): DiagramScenePoint => {
  const from = source.node.id <= target.node.id ? source : target;
  const to = from === source ? target : source;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) {
    return { x: 1, y: 0 };
  }
  return { x: -dy / length, y: dx / length };
};

const buildStraightEdge = (
  item: OrderedEdge,
  source: ResolvedNode,
  target: ResolvedNode,
  options: {
    readonly markerStart: boolean;
    readonly markerEnd: boolean;
    readonly cardinalities: boolean;
    readonly curveOffset?: number;
  }
): BuiltEdge => {
  const sourceAnchor = boxAnchor(source, { x: target.x, y: target.y });
  const targetAnchor = boxAnchor(target, { x: source.x, y: source.y });
  const curveOffset = options.curveOffset ?? 0;
  const normal = canonicalEdgeNormal(source, target);
  const control1: DiagramScenePoint = {
    x:
      sourceAnchor.x +
      (targetAnchor.x - sourceAnchor.x) / 3 +
      normal.x * curveOffset,
    y:
      sourceAnchor.y +
      (targetAnchor.y - sourceAnchor.y) / 3 +
      normal.y * curveOffset,
  };
  const control2: DiagramScenePoint = {
    x:
      sourceAnchor.x +
      ((targetAnchor.x - sourceAnchor.x) * 2) / 3 +
      normal.x * curveOffset,
    y:
      sourceAnchor.y +
      ((targetAnchor.y - sourceAnchor.y) * 2) / 3 +
      normal.y * curveOffset,
  };
  const midpoint =
    curveOffset === 0
      ? lineMidpoint(sourceAnchor, targetAnchor)
      : cubicMidpoint(sourceAnchor, control1, control2, targetAnchor);
  const labelText = edgeLabelText(item.edge.label);
  const label = labelText === null ? null : labelAbove(labelText, midpoint);
  const sourceCardinality = options.cardinalities
    ? parseCardinality(item.edge.data, "sourceCardinality")
    : null;
  const targetCardinality = options.cardinalities
    ? parseCardinality(item.edge.data, "targetCardinality")
    : null;
  const positions =
    sourceCardinality === null && targetCardinality === null
      ? null
      : cardinalityPositions(sourceAnchor, targetAnchor);
  const sceneEdge: DiagramSceneEdge = {
    edge: item.edge,
    shape: item.shape,
    path:
      curveOffset === 0
        ? linePath(sourceAnchor, targetAnchor)
        : curvePath(sourceAnchor, control1, control2, targetAnchor),
    markerStart: options.markerStart,
    markerEnd: options.markerEnd,
    ...resolvedSceneEdgeStyleFields(item.style),
    label,
    sourcePoint: sourceAnchor,
    targetPoint: targetAnchor,
    labelPoint: label === null ? midpoint : edgeLabelCenter(label),
    sourceCardinality,
    targetCardinality,
    sourceCardinalityPosition:
      sourceCardinality === null ? null : (positions?.source ?? null),
    targetCardinalityPosition:
      targetCardinality === null ? null : (positions?.target ?? null),
  };
  const points: DiagramScenePoint[] = [sourceAnchor, targetAnchor];
  if (curveOffset !== 0) {
    points.push(control1, control2);
  }
  if (label !== null) {
    points.push(...edgeLabelBoundsPoints(label));
  }
  if (sceneEdge.sourceCardinalityPosition !== null) {
    points.push(sceneEdge.sourceCardinalityPosition);
  }
  if (sceneEdge.targetCardinalityPosition !== null) {
    points.push(sceneEdge.targetCardinalityPosition);
  }
  return { sceneEdge, points };
};

const buildCurvedLink = (
  item: OrderedEdge,
  source: ResolvedNode,
  target: ResolvedNode,
  markers: {
    readonly markerStart: boolean;
    readonly markerEnd: boolean;
  }
): BuiltEdge => {
  const sourceAnchor = boxAnchor(source, { x: target.x, y: target.y });
  const targetAnchor = boxAnchor(target, { x: source.x, y: source.y });
  const midpoint = lineMidpoint(sourceAnchor, targetAnchor);
  const control1: DiagramScenePoint = {
    x: midpoint.x,
    y: sourceAnchor.y,
  };
  const control2: DiagramScenePoint = {
    x: midpoint.x,
    y: targetAnchor.y,
  };
  const labelText = edgeLabelText(item.edge.label);
  const curveMidpoint = cubicMidpoint(
    sourceAnchor,
    control1,
    control2,
    targetAnchor
  );
  const label =
    labelText === null ? null : labelAbove(labelText, curveMidpoint);
  const sceneEdge: DiagramSceneEdge = {
    edge: item.edge,
    shape: item.shape,
    path: curvePath(sourceAnchor, control1, control2, targetAnchor),
    markerStart: markers.markerStart,
    markerEnd: markers.markerEnd,
    ...resolvedSceneEdgeStyleFields(item.style),
    label,
    sourcePoint: sourceAnchor,
    targetPoint: targetAnchor,
    labelPoint: label === null ? curveMidpoint : edgeLabelCenter(label),
    sourceCardinality: null,
    targetCardinality: null,
    sourceCardinalityPosition: null,
    targetCardinalityPosition: null,
  };
  const points: DiagramScenePoint[] = [
    sourceAnchor,
    control1,
    control2,
    targetAnchor,
  ];
  if (label !== null) {
    points.push(...edgeLabelBoundsPoints(label));
  }
  return { sceneEdge, points };
};

const buildMessageEdge = (
  item: OrderedEdge,
  source: ResolvedNode,
  target: ResolvedNode,
  rowY: number
): BuiltEdge => {
  const sourceX = source.x;
  const targetX = target.x;
  const labelText = edgeLabelText(item.edge.label);
  const selfMessage =
    item.edge.sourceNodeId === item.edge.targetNodeId ||
    Math.abs(targetX - sourceX) < 0.5;
  if (selfMessage) {
    const start: DiagramScenePoint = { x: sourceX, y: rowY };
    const control1: DiagramScenePoint = { x: sourceX + 56, y: rowY };
    const control2: DiagramScenePoint = { x: sourceX + 56, y: rowY + 28 };
    const end: DiagramScenePoint = { x: sourceX, y: rowY + 28 };
    const midpoint = cubicMidpoint(start, control1, control2, end);
    const label =
      labelText === null
        ? null
        : labelAbove(labelText, { x: sourceX + 28, y: rowY });
    const sceneEdge: DiagramSceneEdge = {
      edge: item.edge,
      shape: item.shape,
      path: curvePath(start, control1, control2, end),
      markerStart: false,
      markerEnd: true,
      ...resolvedSceneEdgeStyleFields(item.style),
      label,
      sourcePoint: start,
      targetPoint: end,
      labelPoint: label === null ? midpoint : edgeLabelCenter(label),
      sourceCardinality: null,
      targetCardinality: null,
      sourceCardinalityPosition: null,
      targetCardinalityPosition: null,
    };
    const points: DiagramScenePoint[] = [start, control1, control2, end];
    if (label !== null) {
      points.push(...edgeLabelBoundsPoints(label));
    }
    return { sceneEdge, points };
  }
  const start: DiagramScenePoint = { x: sourceX, y: rowY };
  const end: DiagramScenePoint = { x: targetX, y: rowY };
  const midpoint = lineMidpoint(start, end);
  const label = labelText === null ? null : labelAbove(labelText, midpoint);
  const sceneEdge: DiagramSceneEdge = {
    edge: item.edge,
    shape: item.shape,
    path: linePath(start, end),
    markerStart: false,
    markerEnd: true,
    ...resolvedSceneEdgeStyleFields(item.style),
    label,
    sourcePoint: start,
    targetPoint: end,
    labelPoint: label === null ? midpoint : edgeLabelCenter(label),
    sourceCardinality: null,
    targetCardinality: null,
    sourceCardinalityPosition: null,
    targetCardinalityPosition: null,
  };
  const points: DiagramScenePoint[] = [start, end];
  if (label !== null) {
    points.push(...edgeLabelBoundsPoints(label));
  }
  return { sceneEdge, points };
};

const buildCurvedTransition = (
  item: OrderedEdge,
  source: ResolvedNode,
  target: ResolvedNode
): BuiltEdge => {
  const sourceAnchor = boxAnchor(source, { x: target.x, y: target.y });
  const targetAnchor = boxAnchor(target, { x: source.x, y: source.y });
  const { control1, control2 } = flowCurvedControls(sourceAnchor, targetAnchor);
  const curveMidpoint = cubicMidpoint(
    sourceAnchor,
    control1,
    control2,
    targetAnchor
  );
  const labelText = edgeLabelText(item.edge.label);
  const label =
    labelText === null ? null : labelAbove(labelText, curveMidpoint);
  const sceneEdge: DiagramSceneEdge = {
    edge: item.edge,
    shape: item.shape,
    path: curvePath(sourceAnchor, control1, control2, targetAnchor),
    markerStart: false,
    markerEnd: true,
    ...resolvedSceneEdgeStyleFields(item.style),
    label,
    sourcePoint: sourceAnchor,
    targetPoint: targetAnchor,
    labelPoint: label === null ? curveMidpoint : edgeLabelCenter(label),
    sourceCardinality: null,
    targetCardinality: null,
    sourceCardinalityPosition: null,
    targetCardinalityPosition: null,
  };
  const points: DiagramScenePoint[] = [
    sourceAnchor,
    control1,
    control2,
    targetAnchor,
  ];
  if (label !== null) {
    points.push(...edgeLabelBoundsPoints(label));
  }
  return { sceneEdge, points };
};

const computeBounds = (
  points: readonly DiagramScenePoint[]
): DiagramSceneBounds | null => {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const point of points) {
    if (!isFiniteNumber(point.x) || !isFiniteNumber(point.y)) {
      continue;
    }
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return null;
  }
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
};

/** Builds the pure diagram scene and fallback layout for one map detail. */
export const buildDiagramScene = (detail: MapDetail): DiagramScene => {
  const { mapType } = detail.map;
  const tone = mapTypeTone(mapType);
  const sortedNodes = detail.nodes.toSorted(compareOrder);
  const sortedEdges = detail.edges.toSorted(compareOrder);

  const orderedNodes: OrderedNode[] = sortedNodes.map((node) => {
    const shape = nodeShapeFor(mapType, node.kind);
    const attributes = parseNodeAttributes(node.data);
    const explicitSize = parseNodeSize(node.data);
    const contentSize = nodeSizeFor(shape, node.label, attributes);
    const size =
      explicitSize === null
        ? contentSize
        : {
            width: Math.max(explicitSize.width, contentSize.width),
            height: Math.max(explicitSize.height, contentSize.height),
          };
    return {
      node,
      shape,
      position: parseNodePosition(node.data),
      attributes,
      width: size.width,
      height: size.height,
    };
  });
  const orderedEdges: OrderedEdge[] = sortedEdges.map((edge) => ({
    edge,
    shape: edgeShapeFor(mapType, edge.kind),
    style: resolveEdgeStyle(mapType, edge.data),
  }));

  const fallbackCenters = fallbackCentersFor(
    mapType,
    orderedNodes,
    orderedEdges
  );
  const resolvedNodes: ResolvedNode[] = orderedNodes.map((item) => {
    const center = item.position ??
      fallbackCenters.get(item.node.id) ?? { x: 0, y: 0 };
    return { ...item, x: center.x, y: center.y };
  });
  const nodeById = new Map<string, ResolvedNode>(
    resolvedNodes.map((item) => [item.node.id, item])
  );

  const validEdges = orderedEdges.filter(
    (item) =>
      nodeById.has(item.edge.sourceNodeId) &&
      nodeById.has(item.edge.targetNodeId)
  );
  const messageRowCount = validEdges.filter(
    (item) => item.shape === "message"
  ).length;

  const participants = resolvedNodes.filter(
    (item) => item.shape === "participant"
  );
  const [firstParticipant] = participants;
  let maxHeaderBottom =
    firstParticipant === undefined
      ? 0
      : firstParticipant.y + firstParticipant.height / 2;
  for (const item of participants) {
    maxHeaderBottom = Math.max(maxHeaderBottom, item.y + item.height / 2);
  }
  const sequenceBottom =
    maxHeaderBottom +
    SEQUENCE_HEADER_GAP +
    messageRowCount * SEQUENCE_MESSAGE_ROW_HEIGHT;
  const lifelines: DiagramSceneLifeline[] = participants.map((item) => ({
    x: item.x,
    top: item.y + item.height / 2,
    bottom: sequenceBottom,
  }));

  const boundsPoints: DiagramScenePoint[] = [];
  for (const item of resolvedNodes) {
    boundsPoints.push(
      { x: item.x - item.width / 2, y: item.y - item.height / 2 },
      { x: item.x + item.width / 2, y: item.y + item.height / 2 }
    );
  }
  for (const lifeline of lifelines) {
    boundsPoints.push(
      { x: lifeline.x, y: lifeline.top },
      { x: lifeline.x, y: lifeline.bottom }
    );
  }

  const transitionOffsets = transitionSeparationFor(validEdges);
  const sceneEdges: DiagramSceneEdge[] = [];
  let messageRowIndex = 0;
  for (const item of validEdges) {
    const source = nodeById.get(item.edge.sourceNodeId);
    const target = nodeById.get(item.edge.targetNodeId);
    if (source === undefined || target === undefined) {
      continue;
    }
    let built: BuiltEdge;
    if (item.shape === "message") {
      const rowY =
        maxHeaderBottom +
        SEQUENCE_HEADER_GAP +
        messageRowIndex * SEQUENCE_MESSAGE_ROW_HEIGHT;
      messageRowIndex += 1;
      built = buildMessageEdge(item, source, target, rowY);
    } else if (item.shape === "link") {
      const markers = freeformLinkMarkers(item.style.arrowheads);
      built =
        item.style.arrowType === "straight"
          ? buildStraightEdge(item, source, target, {
              markerStart: markers.markerStart,
              markerEnd: markers.markerEnd,
              cardinalities: false,
            })
          : buildCurvedLink(item, source, target, markers);
    } else if (item.shape === "transition") {
      built =
        item.style.arrowType === "curved"
          ? buildCurvedTransition(item, source, target)
          : buildStraightEdge(item, source, target, {
              markerStart: false,
              markerEnd: true,
              cardinalities: false,
              curveOffset: transitionOffsets.get(item.edge.id) ?? 0,
            });
    } else if (item.shape === "relationship") {
      built = buildStraightEdge(item, source, target, {
        markerStart: false,
        markerEnd: false,
        cardinalities: true,
      });
    } else {
      built = buildStraightEdge(item, source, target, {
        markerStart: false,
        markerEnd: false,
        cardinalities: false,
      });
    }
    sceneEdges.push(built.sceneEdge);
    boundsPoints.push(...built.points);
  }

  const nodes: DiagramSceneNode[] = resolvedNodes.map((item) => ({
    node: item.node,
    shape: item.shape,
    x: item.x,
    y: item.y,
    width: item.width,
    height: item.height,
    attributes: item.attributes,
    tone,
  }));

  return {
    nodes,
    edges: sceneEdges,
    lifelines,
    bounds: computeBounds(boundsPoints),
    empty: nodes.length === 0 && sceneEdges.length === 0,
  };
};

/** Viewport, camera, and screen point inputs for converting screen coordinates to world coordinates. */
export interface DiagramScreenPointToWorldInput {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly fit: DiagramFitView;
  readonly zoom: number;
  readonly panX: number;
  readonly panY: number;
  readonly screenX: number;
  readonly screenY: number;
}

/** Computes the fit scale and bounds center for a diagram scene in a viewport. */
export const diagramFitView = (
  scene: DiagramScene,
  viewportWidth: number,
  viewportHeight: number
): DiagramFitView => {
  if (
    scene.empty ||
    scene.bounds === null ||
    !Number.isFinite(viewportWidth) ||
    !Number.isFinite(viewportHeight) ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  ) {
    return { scale: 1, centerX: 0, centerY: 0 };
  }
  const { bounds } = scene;
  const availableWidth = viewportWidth - DIAGRAM_FIT_PADDING * 2;
  const availableHeight = viewportHeight - DIAGRAM_FIT_PADDING * 2;
  const widthScale =
    bounds.width > 0 ? availableWidth / bounds.width : Number.POSITIVE_INFINITY;
  const heightScale =
    bounds.height > 0
      ? availableHeight / bounds.height
      : Number.POSITIVE_INFINITY;
  const rawScale = Math.min(widthScale, heightScale);
  const scale = Number.isFinite(rawScale)
    ? clampNumber(rawScale, DIAGRAM_FIT_MIN_SCALE, DIAGRAM_FIT_MAX_SCALE)
    : DIAGRAM_FIT_MAX_SCALE;
  return {
    scale,
    centerX: bounds.x + bounds.width / 2,
    centerY: bounds.y + bounds.height / 2,
  };
};

/** Converts a viewport-local screen point in pixels to diagram world coordinates. */
export const diagramScreenPointToWorld = (
  input: DiagramScreenPointToWorldInput
): DiagramScenePoint => {
  const scale = input.fit.scale * input.zoom;
  const translateX = input.panX - input.fit.centerX * scale;
  const translateY = input.panY - input.fit.centerY * scale;
  return {
    x: (input.screenX - input.viewportWidth / 2 - translateX) / scale,
    y: (input.screenY - input.viewportHeight / 2 - translateY) / scale,
  };
};
