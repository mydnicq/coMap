import {
  applyMapEditOperations,
  diagramStrokeColorPalette,
  edgeStyleCapabilitiesForMapType,
  MapDetail,
  resolveEdgeStyle,
} from "@comap/shared";
import type {
  DiagramArrowheads,
  DiagramArrowType,
  DiagramStrokeColor,
  DiagramStrokeStyle,
  DiagramStrokeWidth,
  EdgeStyleCapabilities,
  MapEdgeId,
  MapEdgeInput,
  MapEditOperation,
  MapNodeId,
  ResolvedEdgeStyle,
} from "@comap/shared";
import { Schema } from "effect";
import { Command, Component, Mount, UiStruct } from "effect/ui";
import { Html, HtmlCommand, HtmlSubscription } from "effect/ui/html";

import type { IconName } from "../../../design-system/icons.ts";
import { Icon } from "../../../design-system/icons.ts";
import { EditMap } from "../commands.ts";
import { mapTypeDisplayName, nodeKindIcon } from "../domain.ts";
import {
  ListenDiagramWheel,
  ObserveDiagramCanvas,
} from "./diagram-canvas-mounts.ts";
import {
  buildDiagramEdgeStyleOperations,
  copyDiagramSelection,
  createDiagramEdgeInput,
  createDiagramNodeInput,
  diagramSelectionBounds,
  duplicateDiagramSelection,
  getDiagramEdgeTool,
  invertMapEditOperations,
  listDiagramNodeTools,
  moveSelectedDiagramNodes,
  pasteDiagramClipboard,
  resizeSelectedDiagramNodes,
  selectDiagramEdgesBetweenNodes,
  selectDiagramNodesInMarquee,
} from "./diagram-editing.ts";
import {
  diagramEditorFallbackFit,
  diagramEditorLinePath,
  diagramEditorNodeAnchorPoint,
  diagramEditorNodeAtWorldPoint,
  diagramEditorWorldFromClientPoint,
} from "./diagram-editor-geometry.ts";
import type { DiagramEditorViewport } from "./diagram-editor-geometry.ts";
import {
  buildDiagramEdgeEditingDraft,
  buildDiagramInlineCommitOperations,
  buildDiagramNodeEditingDraft,
} from "./diagram-editor-inline.ts";
import type {
  DiagramEditorEditAction,
  DiagramEditorModel,
} from "./diagram-editor-model.ts";
import {
  DiagramEditorEditingDraft,
  DiagramEditorInteraction,
  DiagramEditorMessage,
  DiagramEditorModelSchema,
  makeInitialDiagramEditorModel,
} from "./diagram-editor-model.ts";
import type {
  DiagramCardinalityMark,
  DiagramScene,
  DiagramSceneBounds,
  DiagramSceneEdge,
  DiagramSceneNode,
  DiagramScenePoint,
} from "./diagram-scene.ts";
import {
  buildDiagramScene,
  DIAGRAM_MAX_ZOOM,
  DIAGRAM_MIN_ZOOM,
  DIAGRAM_ZOOM_STEP,
  diagramFitView,
} from "./diagram-scene.ts";

const DIAGRAM_KEY_PAN_STEP = 24;
const DIAGRAM_WHEEL_ZOOM_SENSITIVITY = 0.0015;
const DIAGRAM_MARQUEE_MIN_PIXELS = 3;
const DIAGRAM_SAVED_VISIBLE_MS = 2000;
const DIAGRAM_EDGE_LABEL_LINE_HEIGHT = 14;
const DIAGRAM_CONNECT_DRAG_MIN_DISTANCE = 12;

const diagramEdgeStrokeByColor: Record<DiagramStrokeColor, string> = {
  default: "var(--connector)",
  blue: "var(--blue)",
  violet: "var(--violet)",
  mint: "var(--mint)",
  amber: "var(--amber)",
  danger: "var(--danger)",
};

const diagramEdgeArrowMarkerIdByColor: Record<DiagramStrokeColor, string> = {
  default: "diagram-arrow-default",
  blue: "diagram-arrow-blue",
  violet: "diagram-arrow-violet",
  mint: "diagram-arrow-mint",
  amber: "diagram-arrow-amber",
  danger: "diagram-arrow-danger",
};

const diagramEdgeArrowMarkerUrlByColor: Record<DiagramStrokeColor, string> = {
  default: "url(#diagram-arrow-default)",
  blue: "url(#diagram-arrow-blue)",
  violet: "url(#diagram-arrow-violet)",
  mint: "url(#diagram-arrow-mint)",
  amber: "url(#diagram-arrow-amber)",
  danger: "url(#diagram-arrow-danger)",
};

const DIAGRAM_BRAND_ARROW_MARKER_ID = "diagram-arrow-brand";
const DIAGRAM_BRAND_ARROW_MARKER_URL = "url(#diagram-arrow-brand)";

const diagramStrokeColorLabelByColor: Record<DiagramStrokeColor, string> = {
  default: "Default",
  blue: "Blue",
  violet: "Violet",
  mint: "Mint",
  amber: "Amber",
  danger: "Danger",
};

const diagramEdgeDashArrayByStyle: Record<
  DiagramStrokeStyle,
  string | undefined
> = {
  solid: undefined,
  dashed: "8 6",
  dotted: "1 5",
};

const diagramStrokeWidthClassByWidth: Record<DiagramStrokeWidth, string> = {
  1: "w1",
  2: "w2",
  4: "w4",
};

const diagramStrokeWidthLabelByWidth: Record<DiagramStrokeWidth, string> = {
  1: "Width 1",
  2: "Width 2",
  4: "Width 4",
};

const diagramStrokeStyleLabelByStyle: Record<DiagramStrokeStyle, string> = {
  solid: "Solid",
  dashed: "Dashed",
  dotted: "Dotted",
};

interface DiagramEdgeStyleOption {
  readonly label: string;
  readonly icon: IconName;
}

const diagramEdgeArrowTypeOptionByType: Record<
  DiagramArrowType,
  DiagramEdgeStyleOption
> = {
  straight: { label: "Straight", icon: "edgeArrowStraight" },
  curved: { label: "Curved", icon: "edgeArrowCurved" },
};

const diagramEdgeArrowheadsOptionByArrowheads: Record<
  DiagramArrowheads,
  DiagramEdgeStyleOption
> = {
  none: { label: "No arrowheads", icon: "edgeArrowheadNone" },
  start: { label: "Start", icon: "edgeArrowheadStart" },
  end: { label: "End", icon: "edgeArrowheadEnd" },
  both: { label: "Both ends", icon: "edgeArrowheadBoth" },
};

const DiagramInlineLabelTextarea = Html.ref(
  "DiagramCanvas.inlineLabel",
  "textarea"
);
const DiagramCanvasViewport = Html.ref("DiagramCanvas.viewport", "div");

const DiagramCanvasPropsSchema = Schema.Struct({ detail: MapDetail });
type DiagramCanvasProps = typeof DiagramCanvasPropsSchema.Type;
type DiagramCanvasMessageType = typeof DiagramEditorMessage.Type;
type DiagramCanvasUpdate = Component.Update<
  DiagramEditorModel,
  typeof DiagramEditorMessage.Type,
  never,
  DiagramCanvasProps
>;

interface DiagramEditIssue {
  readonly operations: readonly MapEditOperation[];
  readonly inverse?: readonly MapEditOperation[];
  readonly action: DiagramEditorEditAction;
  readonly entryId: number;
}

const clampDiagramZoom = (zoom: number): number =>
  Number.isFinite(zoom)
    ? Math.min(DIAGRAM_MAX_ZOOM, Math.max(DIAGRAM_MIN_ZOOM, zoom))
    : 1;

const diagramEditFailureMessage = (error: {
  readonly _tag: string;
}): string => {
  if (error._tag === "MapNotFound") {
    return "This map is no longer available.";
  }
  if (error._tag === "MapEditInvalid") {
    return "Some changes are not valid for this map.";
  }
  return "Could not save changes.";
};

const diagramEditorViewportOf = (
  model: DiagramEditorModel
): DiagramEditorViewport => ({
  left: model.viewportLeft,
  top: model.viewportTop,
  width: model.viewportWidth,
  height: model.viewportHeight,
  zoom: model.zoom,
  panX: model.panX,
  panY: model.panY,
  fit: model.cameraFit ?? diagramEditorFallbackFit,
});

const diagramPointerWorldPoint = (
  model: DiagramEditorModel,
  clientX: number,
  clientY: number
): DiagramScenePoint =>
  diagramEditorWorldFromClientPoint({
    ...diagramEditorViewportOf(model),
    clientX,
    clientY,
  });

const diagramEffectiveSelection = (
  scene: DiagramScene,
  model: DiagramEditorModel
): {
  readonly nodeIds: readonly MapNodeId[];
  readonly edgeIds: readonly MapEdgeId[];
} => {
  const nodeIds = new Set(scene.nodes.map((sceneNode) => sceneNode.node.id));
  const edgeIds = new Set(scene.edges.map((sceneEdge) => sceneEdge.edge.id));
  return {
    nodeIds: model.selectedNodeIds.filter((id) => nodeIds.has(id)),
    edgeIds: model.selectedEdgeIds.filter((id) => edgeIds.has(id)),
  };
};

const expandDiagramSelectionNodeIds = (
  scene: DiagramScene,
  nodeIds: readonly MapNodeId[],
  edgeIds: readonly MapEdgeId[]
): readonly MapNodeId[] => {
  const expanded = new Set(nodeIds);
  const selectedEdgeIds = new Set(edgeIds);
  for (const sceneEdge of scene.edges) {
    if (!selectedEdgeIds.has(sceneEdge.edge.id)) {
      continue;
    }
    expanded.add(sceneEdge.edge.sourceNodeId);
    expanded.add(sceneEdge.edge.targetNodeId);
  }
  return [...expanded];
};

const previewDiagramDetail = (
  detail: MapDetail,
  baseScene: DiagramScene,
  model: DiagramEditorModel
): MapDetail => {
  const { interaction } = model;
  const effective = diagramEffectiveSelection(baseScene, model);
  if (interaction._tag === "MovingNodes") {
    if (
      (interaction.deltaX === 0 && interaction.deltaY === 0) ||
      effective.nodeIds.length === 0
    ) {
      return detail;
    }
    const operations = moveSelectedDiagramNodes({
      scene: baseScene,
      nodeIds: effective.nodeIds,
      delta: { x: interaction.deltaX, y: interaction.deltaY },
    });
    return operations.length === 0
      ? detail
      : applyMapEditOperations(detail, operations);
  }
  if (interaction._tag === "ResizingNodes") {
    if (
      (interaction.deltaX === 0 && interaction.deltaY === 0) ||
      effective.nodeIds.length === 0
    ) {
      return detail;
    }
    const operations = resizeSelectedDiagramNodes({
      scene: baseScene,
      nodeIds: effective.nodeIds,
      handle: interaction.handle,
      delta: { x: interaction.deltaX, y: interaction.deltaY },
    });
    return operations.length === 0
      ? detail
      : applyMapEditOperations(detail, operations);
  }
  return detail;
};

const diagramEditCommand = (
  $: DiagramCanvasUpdate,
  issue: DiagramEditIssue
) => {
  const operations = [...issue.operations];
  const inverse = [
    ...(issue.inverse ??
      invertMapEditOperations($.props.detail, issue.operations)),
  ];
  const { action, entryId } = issue;
  return EditMap.make({
    params: { id: $.props.detail.map.id },
    payload: { operations },
  }).pipe(
    Command.match({
      onSuccess: () =>
        DiagramEditorMessage.SucceededDiagramEdit({
          action,
          entryId,
          operations,
          inverse,
        }),
      onFailure: (error) =>
        DiagramEditorMessage.FailedDiagramEdit({
          action,
          entryId,
          operations,
          inverse,
          message: diagramEditFailureMessage(error),
        }),
    })
  );
};

const recordDiagramEditStep = (
  $: DiagramCanvasUpdate,
  operations: readonly MapEditOperation[]
) => {
  const entryId = $.model.nextHistoryId;
  return $.evolve({
    pendingEditCount: $.model.pendingEditCount + 1,
    nextHistoryId: entryId + 1,
    savedCountdownMs: 0,
  }).run(diagramEditCommand($, { operations, action: "record", entryId }));
};

const focusDiagramViewportCommand = () =>
  HtmlCommand.focus(DiagramCanvasViewport, () => Component.noop, {
    preventScroll: true,
  });

const startDiagramNodeEditingStep = (
  $: DiagramCanvasUpdate,
  sceneNode: DiagramSceneNode
) =>
  $.evolve({
    editing: buildDiagramNodeEditingDraft(sceneNode),
    interaction: DiagramEditorInteraction.Idle(),
  }).run(
    HtmlCommand.focus(DiagramInlineLabelTextarea, () => Component.noop, {
      preventScroll: true,
    })
  );

const startDiagramEdgeEditingStep = (
  $: DiagramCanvasUpdate,
  sceneEdge: DiagramSceneEdge
) =>
  $.evolve({
    editing: buildDiagramEdgeEditingDraft(sceneEdge),
    interaction: DiagramEditorInteraction.Idle(),
  }).run(
    HtmlCommand.focus(DiagramInlineLabelTextarea, () => Component.noop, {
      preventScroll: true,
    })
  );

const commitDiagramInlineEditingStep = (
  $: DiagramCanvasUpdate,
  focusViewport: boolean
) => {
  const { model } = $;
  const { editing } = model;
  if (editing === null) {
    return model;
  }
  const result = buildDiagramInlineCommitOperations($.props.detail, editing);
  if (!result.ok) {
    return $.evolve({
      editing: DiagramEditorEditingDraft.match(editing, {
        Node: UiStruct.evolve({ error: result.message }),
        Edge: UiStruct.evolve({ error: result.message }),
      }),
    });
  }
  const nextStep =
    result.operations.length === 0
      ? $.evolve({ editing: null })
      : recordDiagramEditStep($, result.operations).evolve({ editing: null });
  return focusViewport ? nextStep.run(focusDiagramViewportCommand()) : nextStep;
};

const diagramNodePlacementKind = (
  detail: MapDetail,
  selectedNodeToolKind: string | null
): string | null => {
  const tools = listDiagramNodeTools(detail.map.mapType);
  if (
    selectedNodeToolKind !== null &&
    tools.some((tool) => tool.kind === selectedNodeToolKind)
  ) {
    return selectedNodeToolKind;
  }
  return tools[0]?.kind ?? null;
};

const placeDiagramNodeStep = (
  $: DiagramCanvasUpdate,
  clientX: number,
  clientY: number
) => {
  const { detail } = $.props;
  const kind = diagramNodePlacementKind(detail, $.model.selectedNodeToolKind);
  if (kind === null) {
    return $.evolve({ tool: "select", selectedNodeToolKind: null });
  }
  const world = diagramPointerWorldPoint($.model, clientX, clientY);
  const node = createDiagramNodeInput({
    mapType: detail.map.mapType,
    kind,
    position: world,
  });
  return recordDiagramEditStep($, [{ _tag: "UpsertMapNode", node }])
    .evolve({
      tool: "select",
      selectedNodeToolKind: null,
      selectedNodeIds: [node.id],
      selectedEdgeIds: [],
      interaction: DiagramEditorInteraction.Idle(),
    })
    .run(focusDiagramViewportCommand());
};

const startDiagramPanStep = (
  $: DiagramCanvasUpdate,
  pointerId: number,
  clientX: number,
  clientY: number
) =>
  $.evolve({
    interaction: DiagramEditorInteraction.Panning({
      pointerId,
      lastClientX: clientX,
      lastClientY: clientY,
    }),
  });

const lastDiagramHistoryIndex = (
  entries: readonly { readonly id: number }[],
  entryId: number
): number => {
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    if (entries[index]?.id === entryId) {
      return index;
    }
  }
  return -1;
};

const renderDiagramCardinalityMark = (
  h: Html.H<DiagramCanvasMessageType>,
  key: string,
  cardinality: DiagramCardinalityMark | null,
  position: DiagramScenePoint | null
) =>
  cardinality === null || position === null
    ? null
    : h.svgText
        .key(key)
        .class("diagram-cardinality")
        .attrs({
          x: String(position.x),
          y: String(position.y),
          "text-anchor": "middle",
        })
        .children(cardinality);

/** Splits an edge label into rendered lines, preferring scene-computed line breaks. */
const diagramEdgeLabelLines = (
  sceneEdge: DiagramSceneEdge
): readonly string[] => {
  const { label } = sceneEdge;
  if (label === null) {
    return [];
  }
  const { lines, text } = label;
  return lines.length > 0 ? lines : text.split("\n");
};

const renderDiagramEdgeLabel = (
  h: Html.H<DiagramCanvasMessageType>,
  sceneEdge: DiagramSceneEdge
) => {
  const { label } = sceneEdge;
  if (label === null) {
    return null;
  }
  const lines = diagramEdgeLabelLines(sceneEdge);
  return h.svgText
    .key(`edge-label:${sceneEdge.edge.id}`)
    .class("diagram-edge-label")
    .attrs({
      x: String(label.x),
      y: String(label.y),
      "text-anchor": "middle",
    })
    .children(
      lines.map((line, index) =>
        h.tspan
          .key(`line:${index}`)
          .attrs({
            x: String(label.x),
            y: String(label.y + index * DIAGRAM_EDGE_LABEL_LINE_HEIGHT),
          })
          .children(line)
      )
    );
};

const renderDiagramConnectPreview = (
  h: Html.H<DiagramCanvasMessageType>,
  scene: DiagramScene,
  interaction: DiagramEditorInteraction
) => {
  let path: string | null = null;
  if (interaction._tag === "ConnectingEdge") {
    const sourceNode = scene.nodes.find(
      (sceneNode) => sceneNode.node.id === interaction.sourceNodeId
    );
    if (sourceNode !== undefined) {
      const pointerPoint = {
        x: interaction.currentWorldX,
        y: interaction.currentWorldY,
      };
      path = diagramEditorLinePath(
        diagramEditorNodeAnchorPoint(sourceNode, pointerPoint),
        pointerPoint
      );
    }
  } else if (interaction._tag === "RewiringEdge") {
    const sceneEdge = scene.edges.find(
      (item) => item.edge.id === interaction.edgeId
    );
    if (sceneEdge !== undefined) {
      const fixedPoint =
        interaction.endpoint === "source"
          ? sceneEdge.targetPoint
          : sceneEdge.sourcePoint;
      path = diagramEditorLinePath(fixedPoint, {
        x: interaction.currentWorldX,
        y: interaction.currentWorldY,
      });
    }
  }
  return path === null
    ? null
    : h.path
        .key("connect-preview")
        .class("diagram-connect-preview")
        .attr("d", path)
        .attr("marker-end", DIAGRAM_BRAND_ARROW_MARKER_URL);
};

interface DiagramArrowMarkerOptions {
  readonly key: string;
  readonly id: string;
  readonly colorClass: string;
}

const renderDiagramArrowMarker = (
  h: Html.H<DiagramCanvasMessageType>,
  options: DiagramArrowMarkerOptions
) =>
  h.marker
    .key(options.key)
    .id(options.id)
    .class("diagram-arrow", options.colorClass)
    .attrs({
      viewBox: "0 0 10 10",
      refX: "9",
      refY: "5",
      markerWidth: "16",
      markerHeight: "16",
      markerUnits: "userSpaceOnUse",
      orient: "auto-start-reverse",
    })
    .children(h.path.attr("d", "M0 0 L10 5 L0 10 Z"));

const renderDiagramArrowLayer = (
  h: Html.H<DiagramCanvasMessageType>,
  scene: DiagramScene,
  selectedEdgeIds: ReadonlySet<MapEdgeId>
) =>
  h.svg
    .key("diagram-arrow-layer")
    .class("wires", "diagram-arrow-layer")
    .attr("aria-hidden", "true")
    .children(
      h.defs(
        diagramStrokeColorPalette.map((color) =>
          renderDiagramArrowMarker(h, {
            key: `diagram-arrow:${color}`,
            id: diagramEdgeArrowMarkerIdByColor[color],
            colorClass: color,
          })
        ),
        renderDiagramArrowMarker(h, {
          key: "diagram-arrow:brand",
          id: DIAGRAM_BRAND_ARROW_MARKER_ID,
          colorClass: "brand",
        })
      ),
      scene.edges.flatMap((sceneEdge) => {
        if (!sceneEdge.markerStart && !sceneEdge.markerEnd) {
          return [];
        }
        const selected = selectedEdgeIds.has(sceneEdge.edge.id);
        const arrowMarkerUrl = selected
          ? DIAGRAM_BRAND_ARROW_MARKER_URL
          : diagramEdgeArrowMarkerUrlByColor[sceneEdge.strokeColor];
        return [
          h.path
            .key(`edge-arrows:${sceneEdge.edge.id}`)
            .class("diagram-edge-arrows")
            .attr("d", sceneEdge.path)
            .attr(
              "marker-start",
              sceneEdge.markerStart ? arrowMarkerUrl : undefined
            )
            .attr(
              "marker-end",
              sceneEdge.markerEnd ? arrowMarkerUrl : undefined
            ),
        ];
      })
    );

const renderDiagramWires = (
  h: Html.H<DiagramCanvasMessageType>,
  scene: DiagramScene,
  selectedEdgeIds: ReadonlySet<MapEdgeId>,
  interaction: DiagramEditorInteraction,
  editingEdgeId: MapEdgeId | null
) =>
  h.svg
    .key("diagram-wires")
    .class("wires", "diagram-wires")
    .attr("aria-hidden", "true")
    .children(
      scene.lifelines.map((lifeline, index) =>
        h.line
          .key(`lifeline:${index}`)
          .class("diagram-lifeline")
          .attrs({
            x1: String(lifeline.x),
            y1: String(lifeline.top),
            x2: String(lifeline.x),
            y2: String(lifeline.bottom),
          })
      ),
      scene.edges.map((sceneEdge) => {
        const selected = selectedEdgeIds.has(sceneEdge.edge.id);
        return h.path
          .key(`edge:${sceneEdge.edge.id}`)
          .class("diagram-edge")
          .attr("d", sceneEdge.path)
          .style({
            "--edge-stroke": diagramEdgeStrokeByColor[sceneEdge.strokeColor],
            strokeWidth: String(sceneEdge.strokeWidth),
          })
          .attr(
            "stroke-dasharray",
            diagramEdgeDashArrayByStyle[sceneEdge.strokeStyle]
          )
          .attr("data-selected", selected ? "true" : undefined);
      }),
      scene.edges.map((sceneEdge) =>
        h.path
          .key(`edge-hit:${sceneEdge.edge.id}`)
          .class("diagram-edge-hit")
          .attr("d", sceneEdge.path)
          .on(
            "pointerdown",
            ({ pointerId, x, y, button, shift }) =>
              button === 0 || button === 1
                ? DiagramEditorMessage.PressedDiagramEdge({
                    pointerId,
                    x,
                    y,
                    button,
                    shift,
                    edgeId: sceneEdge.edge.id,
                  })
                : undefined,
            { capturePointer: true }
          )
          .on("dblclick", () =>
            DiagramEditorMessage.DoubleClickedDiagramEdge({
              edgeId: sceneEdge.edge.id,
            })
          )
      ),
      scene.edges.map((sceneEdge) =>
        editingEdgeId === sceneEdge.edge.id
          ? null
          : renderDiagramEdgeLabel(h, sceneEdge)
      ),
      scene.edges.map((sceneEdge) =>
        editingEdgeId === sceneEdge.edge.id
          ? null
          : renderDiagramCardinalityMark(
              h,
              `source-cardinality:${sceneEdge.edge.id}`,
              sceneEdge.sourceCardinality,
              sceneEdge.sourceCardinalityPosition
            )
      ),
      scene.edges.map((sceneEdge) =>
        editingEdgeId === sceneEdge.edge.id
          ? null
          : renderDiagramCardinalityMark(
              h,
              `target-cardinality:${sceneEdge.edge.id}`,
              sceneEdge.targetCardinality,
              sceneEdge.targetCardinalityPosition
            )
      ),
      scene.edges.flatMap((sceneEdge) =>
        selectedEdgeIds.has(sceneEdge.edge.id)
          ? [
              h.circle
                .key(`edge-handle:source:${sceneEdge.edge.id}`)
                .class("diagram-edge-handle")
                .attrs({
                  cx: String(sceneEdge.sourcePoint.x),
                  cy: String(sceneEdge.sourcePoint.y),
                  r: "6",
                })
                .on(
                  "pointerdown",
                  ({ pointerId, x, y, button }) =>
                    button === 0 || button === 1
                      ? DiagramEditorMessage.PressedDiagramEdgeHandle({
                          pointerId,
                          x,
                          y,
                          button,
                          edgeId: sceneEdge.edge.id,
                          endpoint: "source",
                        })
                      : undefined,
                  { capturePointer: true }
                ),
              h.circle
                .key(`edge-handle:target:${sceneEdge.edge.id}`)
                .class("diagram-edge-handle")
                .attrs({
                  cx: String(sceneEdge.targetPoint.x),
                  cy: String(sceneEdge.targetPoint.y),
                  r: "6",
                })
                .on(
                  "pointerdown",
                  ({ pointerId, x, y, button }) =>
                    button === 0 || button === 1
                      ? DiagramEditorMessage.PressedDiagramEdgeHandle({
                          pointerId,
                          x,
                          y,
                          button,
                          edgeId: sceneEdge.edge.id,
                          endpoint: "target",
                        })
                      : undefined,
                  { capturePointer: true }
                ),
            ]
          : []
      ),
      renderDiagramConnectPreview(h, scene, interaction)
    );

type DiagramNodeEditingDraft = Extract<
  DiagramEditorEditingDraft,
  { readonly _tag: "Node" }
>;
type DiagramEdgeEditingDraft = Extract<
  DiagramEditorEditingDraft,
  { readonly _tag: "Edge" }
>;

const diagramNodeEditingDraft = (
  model: DiagramEditorModel
): DiagramNodeEditingDraft | null =>
  model.editing !== null && model.editing._tag === "Node"
    ? model.editing
    : null;

const diagramEdgeEditingDraft = (
  model: DiagramEditorModel
): DiagramEdgeEditingDraft | null =>
  model.editing !== null && model.editing._tag === "Edge"
    ? model.editing
    : null;

/** Returns editing node width and minimum height, keeping room inside a decision diamond. */
const diagramNodeEditingSize = (
  sceneNode: DiagramSceneNode,
  draft: DiagramNodeEditingDraft
): { readonly width: number; readonly minHeight: number } => {
  if (sceneNode.shape !== "decision") {
    return { width: sceneNode.width, minHeight: sceneNode.height };
  }
  const lines = draft.label.split("\n");
  const lineCount = lines.length;
  if (lineCount <= 1) {
    return {
      width: Math.max(sceneNode.width, 180),
      minHeight: Math.max(sceneNode.height, 104),
    };
  }
  let longestLine = 0;
  for (const line of lines) {
    longestLine = Math.max(longestLine, line.length);
  }
  const height = 104 + (lineCount - 1) * 24;
  const textWidth = longestLine * 8 + 24;
  const textHeight = lineCount * 24;
  const availableWidthRatio = Math.max(0.2, 1 - textHeight / height);
  return {
    width: Math.max(sceneNode.width, textWidth / availableWidthRatio),
    minHeight: Math.max(sceneNode.height, height),
  };
};

interface DiagramNodeConnectHighlight {
  readonly source: boolean;
  readonly target: boolean;
}

interface DiagramConnectionHighlightState {
  readonly sourceNodeId: MapNodeId | null;
  readonly targetNodeId: MapNodeId | null;
}

const diagramConnectionHighlightState = (
  scene: DiagramScene,
  interaction: DiagramEditorInteraction
): DiagramConnectionHighlightState => {
  if (interaction._tag !== "ConnectingEdge") {
    return { sourceNodeId: null, targetNodeId: null };
  }
  return {
    sourceNodeId: interaction.sourceNodeId,
    targetNodeId: interaction.dragged
      ? diagramEditorNodeAtWorldPoint(scene, {
          x: interaction.currentWorldX,
          y: interaction.currentWorldY,
        })
      : null,
  };
};

const diagramNodeConnectHighlight = (
  sceneNode: DiagramSceneNode,
  mapType: MapDetail["map"]["mapType"],
  state: DiagramConnectionHighlightState
): DiagramNodeConnectHighlight | null => {
  const source = state.sourceNodeId === sceneNode.node.id;
  const target =
    state.targetNodeId === sceneNode.node.id &&
    (state.targetNodeId !== state.sourceNodeId || mapType === "sequence");
  return source || target ? { source, target } : null;
};

const renderDiagramNode = (
  h: Html.H<DiagramCanvasMessageType>,
  detail: MapDetail,
  sceneNode: DiagramSceneNode,
  selected: boolean,
  nodeDraft: DiagramNodeEditingDraft | null,
  connectHighlight: DiagramNodeConnectHighlight | null
) => {
  const isEditing = nodeDraft !== null;
  const isEntity = detail.map.mapType === "er" && sceneNode.shape === "entity";
  const isFlow = detail.map.mapType === "flow";
  let content;
  if (nodeDraft !== null) {
    if (isEntity) {
      content = renderDiagramEntityEditorContent(h, nodeDraft);
    } else if (isFlow) {
      content = renderDiagramFlowEditorContent(h, nodeDraft);
    } else {
      content = renderDiagramLabelEditorContent(h, nodeDraft);
    }
  } else if (sceneNode.shape === "entity") {
    const attributes =
      sceneNode.attributes.length === 0
        ? null
        : h.ul.class("diagram-attributes").children(
            sceneNode.attributes.map((attribute, index) =>
              h.li
                .key(`${sceneNode.node.id}:attribute:${index}`)
                .class("diagram-attribute")
                .children(
                  h.span(attribute.name),
                  attribute.type !== undefined && h.small(attribute.type)
                )
            )
          );
    content = [
      h.header.class("row").children(h.span(sceneNode.node.label)),
      attributes,
    ];
  } else {
    content = h.span(sceneNode.node.label);
  }
  const editingSize =
    nodeDraft === null ? null : diagramNodeEditingSize(sceneNode, nodeDraft);
  const nodeStyle: Record<string, string> = {
    "--tone": sceneNode.tone,
    left: `${sceneNode.x}px`,
    top: `${sceneNode.y}px`,
    width: `${editingSize?.width ?? sceneNode.width}px`,
    ...(editingSize === null
      ? { height: `${sceneNode.height}px` }
      : {
          height: "auto",
          minHeight: `${editingSize.minHeight}px`,
        }),
  };
  const nodeBase = h.div
    .key(sceneNode.node.id)
    .class(
      "map-node",
      "diagram-node",
      sceneNode.shape,
      isEditing && "editing",
      connectHighlight?.source === true && "connect-source",
      connectHighlight?.target === true && "connect-target"
    )
    .attr("role", isEditing ? "group" : "button")
    .style(nodeStyle);
  const node =
    nodeDraft === null
      ? nodeBase
          .attr("tabindex", "0")
          .attr("aria-pressed", selected ? "true" : "false")
          .on(
            "pointerdown",
            ({ pointerId, x, y, button, shift }) =>
              button === 0 || button === 1
                ? DiagramEditorMessage.PressedDiagramNode({
                    pointerId,
                    x,
                    y,
                    button,
                    shift,
                    nodeId: sceneNode.node.id,
                  })
                : undefined,
            { capturePointer: true }
          )
          .on("dblclick", () =>
            DiagramEditorMessage.DoubleClickedDiagramNode({
              nodeId: sceneNode.node.id,
            })
          )
      : nodeBase.attr("aria-label", "Edit node");
  return node.children(content);
};

const renderDiagramResizeHandles = (
  h: Html.H<DiagramCanvasMessageType>,
  bounds: DiagramSceneBounds
) =>
  (["nw", "ne", "se", "sw"] as const).map((handle) => {
    const x =
      bounds.x + (handle === "nw" || handle === "sw" ? 0 : bounds.width) - 5;
    const y =
      bounds.y + (handle === "nw" || handle === "ne" ? 0 : bounds.height) - 5;
    return h.div
      .key(`resize:${handle}`)
      .class("diagram-resize-handle", handle)
      .attr("role", "button")
      .attr("aria-label", `Resize selection ${handle}`)
      .style({ left: `${x}px`, top: `${y}px` })
      .on(
        "pointerdown",
        ({ pointerId, x: clientX, y: clientY, button }) =>
          button === 0 || button === 1
            ? DiagramEditorMessage.PressedDiagramResizeHandle({
                pointerId,
                x: clientX,
                y: clientY,
                button,
                handle,
              })
            : undefined,
        { capturePointer: true }
      );
  });

const diagramInlineFieldKeydown = ({
  key,
  composing,
}: {
  readonly key: string;
  readonly composing: boolean;
}): DiagramCanvasMessageType | undefined => {
  if (composing) {
    return undefined;
  }
  if (key === "Escape" || key === "Enter") {
    return DiagramEditorMessage.CommittedDiagramInlineEditor({
      focusViewport: true,
    });
  }
  return undefined;
};

const diagramInlineTextareaKeydown = ({
  key,
  meta,
  ctrl,
  composing,
}: {
  readonly key: string;
  readonly meta: boolean;
  readonly ctrl: boolean;
  readonly composing: boolean;
}): DiagramCanvasMessageType | undefined => {
  if (composing) {
    return undefined;
  }
  if (key === "Escape" || (key === "Enter" && (meta || ctrl))) {
    return DiagramEditorMessage.CommittedDiagramInlineEditor({
      focusViewport: true,
    });
  }
  return undefined;
};

/** Computes a fallback row count that matches the textarea's newline count. */
const diagramTextareaRows = (value: string): string =>
  String(Math.max(1, value.split("\n").length));

const diagramInlineFocusOut = ({
  within,
}: {
  readonly within: boolean;
}): DiagramCanvasMessageType | undefined =>
  within
    ? undefined
    : DiagramEditorMessage.CommittedDiagramInlineEditor({
        focusViewport: false,
      });

interface DiagramInlineFieldOptions {
  readonly ariaLabel: string;
  readonly placeholder: string;
  readonly value: string;
  readonly onValue: (value: string) => DiagramCanvasMessageType;
  readonly className?: string;
}

interface DiagramInlineTextareaFieldOptions extends DiagramInlineFieldOptions {
  readonly autofocus?: boolean;
}

const renderDiagramInlineInputField = (
  h: Html.H<DiagramCanvasMessageType>,
  options: DiagramInlineFieldOptions
) =>
  h.input
    .class("diagram-inline-input", options.className)
    .attrs({
      type: "text",
      "aria-label": options.ariaLabel,
      placeholder: options.placeholder,
    })
    .value(options.value)
    .on("input", ({ value }) => options.onValue(value))
    .on("keydown", diagramInlineFieldKeydown, { preventDefault: true });

const renderDiagramInlineTextareaField = (
  h: Html.H<DiagramCanvasMessageType>,
  options: DiagramInlineTextareaFieldOptions
) => {
  const textarea = h.textarea
    .class("diagram-inline-input", "diagram-inline-textarea", options.className)
    .attrs({
      rows: diagramTextareaRows(options.value),
      "aria-label": options.ariaLabel,
      placeholder: options.placeholder,
      wrap: "soft",
    })
    .value(options.value)
    .on("input", ({ value }) => options.onValue(value))
    .on("keydown", diagramInlineTextareaKeydown, { preventDefault: true });
  return options.autofocus === true
    ? textarea.ref(DiagramInlineLabelTextarea)
    : textarea;
};

const renderDiagramInlineError = (
  h: Html.H<DiagramCanvasMessageType>,
  error: string | null
) =>
  error === null
    ? null
    : h.p.class("diagram-inline-error").attr("role", "alert").children(error);

const renderDiagramLabelEditorContent = (
  h: Html.H<DiagramCanvasMessageType>,
  draft: DiagramNodeEditingDraft
) =>
  h.div
    .class("diagram-inline-fields")
    .on("focusout", diagramInlineFocusOut)
    .children(
      renderDiagramInlineTextareaField(h, {
        ariaLabel: "Label",
        placeholder: "Label",
        value: draft.label,
        onValue: (value) =>
          DiagramEditorMessage.UpdatedDiagramInlineLabel({ value }),
        className: "diagram-label-input",
        autofocus: true,
      }),
      renderDiagramInlineError(h, draft.error)
    );

const renderDiagramFlowEditorContent = (
  h: Html.H<DiagramCanvasMessageType>,
  draft: DiagramNodeEditingDraft
) =>
  h.div
    .class("diagram-inline-fields")
    .on("focusout", diagramInlineFocusOut)
    .children(
      renderDiagramInlineTextareaField(h, {
        ariaLabel: "Node label",
        placeholder: "Node label",
        value: draft.label,
        onValue: (value) =>
          DiagramEditorMessage.UpdatedDiagramInlineLabel({ value }),
        className: "diagram-flow-label-input",
        autofocus: true,
      }),
      renderDiagramInlineError(h, draft.error)
    );

const renderDiagramEntityEditorContent = (
  h: Html.H<DiagramCanvasMessageType>,
  draft: DiagramNodeEditingDraft
) =>
  h.div
    .class("diagram-inline-fields")
    .on("focusout", diagramInlineFocusOut)
    .children(
      h.header.class("row").children(
        renderDiagramInlineTextareaField(h, {
          ariaLabel: "Entity name",
          placeholder: "Entity name",
          value: draft.label,
          onValue: (value) =>
            DiagramEditorMessage.UpdatedDiagramInlineLabel({ value }),
          className: "diagram-entity-name-input",
          autofocus: true,
        })
      ),
      h.ul
        .class("diagram-attributes", "diagram-entity-attribute-list")
        .children(
          draft.attributes.map((attribute, index) =>
            h.li
              .key(`${draft.nodeId}:attribute:${index}`)
              .class("diagram-attribute-row", "diagram-entity-attribute-editor")
              .children(
                renderDiagramInlineInputField(h, {
                  ariaLabel: "Attribute name",
                  placeholder: "Attribute",
                  value: attribute.name,
                  onValue: (value) =>
                    DiagramEditorMessage.UpdatedDiagramAttributeName({
                      index,
                      value,
                    }),
                  className: "diagram-attribute-name-input",
                }),
                renderDiagramInlineInputField(h, {
                  ariaLabel: "Attribute type",
                  placeholder: "Type",
                  value: attribute.type,
                  onValue: (value) =>
                    DiagramEditorMessage.UpdatedDiagramAttributeType({
                      index,
                      value,
                    }),
                  className: "diagram-attribute-type-input",
                }),
                h.button
                  .attr("type", "button")
                  .class("btn", "quiet", "sm", "icon", "diagram-inline-control")
                  .attr("title", "Remove attribute")
                  .attr("aria-label", "Remove attribute")
                  .on(
                    "mousedown",
                    () => DiagramEditorMessage.PressedDiagramInlineControl(),
                    { preventDefault: "always" }
                  )
                  .on("click", () =>
                    DiagramEditorMessage.RemovedDiagramAttributeRow({ index })
                  )
                  .children(Icon(h, "trash"))
              )
          )
        ),
      h.div.class("diagram-inline-row", "diagram-entity-add-row").children(
        h.button
          .attr("type", "button")
          .class("btn", "quiet", "sm", "diagram-inline-control")
          .attr("title", "Add attribute")
          .attr("aria-label", "Add attribute")
          .on(
            "mousedown",
            () => DiagramEditorMessage.PressedDiagramInlineControl(),
            { preventDefault: "always" }
          )
          .on("click", () => DiagramEditorMessage.AddedDiagramAttributeRow())
          .children(Icon(h, "plus"), "Add attribute")
      ),
      renderDiagramInlineError(h, draft.error)
    );

const renderDiagramInlineCardinalitySelect = (
  h: Html.H<DiagramCanvasMessageType>,
  label: string,
  value: "one" | "many",
  onValue: (value: "one" | "many") => DiagramCanvasMessageType,
  point: DiagramScenePoint
) =>
  h.select
    .class("diagram-inline-select", "diagram-cardinality-select")
    .attr("aria-label", `${label} cardinality`)
    .attr("title", `${label} cardinality`)
    .style({
      left: `${point.x}px`,
      top: `${point.y}px`,
    })
    .value(value)
    .on("change", ({ value: next }) =>
      onValue(next === "many" ? "many" : "one")
    )
    .on("keydown", diagramInlineFieldKeydown, {
      preventDefault: true,
    })
    .children(
      h.option.attr("value", "one").children("1"),
      h.option.attr("value", "many").children("N")
    );

const diagramEdgeCardinalityAnchor = (
  endpoint: DiagramScenePoint,
  other: DiagramScenePoint
): DiagramScenePoint => {
  const deltaX = other.x - endpoint.x;
  const deltaY = other.y - endpoint.y;
  const length = Math.hypot(deltaX, deltaY);
  return length === 0
    ? endpoint
    : {
        x: endpoint.x + (deltaX / length) * 14,
        y: endpoint.y + (deltaY / length) * 14,
      };
};

const renderDiagramInlineEdgeEditor = (
  h: Html.H<DiagramCanvasMessageType>,
  detail: MapDetail,
  draft: DiagramEdgeEditingDraft,
  scene: DiagramScene
) => {
  const sceneEdge = scene.edges.find((item) => item.edge.id === draft.edgeId);
  if (sceneEdge === undefined) {
    return null;
  }
  const isRelationship = detail.map.mapType === "er";
  const { labelPoint } = sceneEdge;
  const labelInput = renderDiagramInlineTextareaField(h, {
    ariaLabel: "Label",
    placeholder: "Label",
    value: draft.label,
    onValue: (value) =>
      DiagramEditorMessage.UpdatedDiagramInlineLabel({ value }),
    className: "diagram-edge-label-input",
    autofocus: true,
  }).style({
    left: `${labelPoint.x}px`,
    top: `${labelPoint.y}px`,
  });
  const sourcePoint =
    sceneEdge.sourceCardinalityPosition ??
    diagramEdgeCardinalityAnchor(sceneEdge.sourcePoint, sceneEdge.targetPoint);
  const targetPoint =
    sceneEdge.targetCardinalityPosition ??
    diagramEdgeCardinalityAnchor(sceneEdge.targetPoint, sceneEdge.sourcePoint);
  return h.div
    .class("diagram-edge-inline-editor")
    .attr("role", "group")
    .attr("aria-label", "Edit connection")
    .on("focusout", diagramInlineFocusOut)
    .children(
      isRelationship
        ? [
            renderDiagramInlineCardinalitySelect(
              h,
              "Source",
              draft.sourceCardinality,
              (value) =>
                DiagramEditorMessage.UpdatedDiagramEdgeSourceCardinality({
                  value,
                }),
              sourcePoint
            ),
            renderDiagramInlineCardinalitySelect(
              h,
              "Target",
              draft.targetCardinality,
              (value) =>
                DiagramEditorMessage.UpdatedDiagramEdgeTargetCardinality({
                  value,
                }),
              targetPoint
            ),
          ]
        : null,
      labelInput,
      draft.error === null
        ? null
        : h.p
            .class("diagram-inline-error", "diagram-edge-inline-error")
            .attr("role", "alert")
            .style({
              left: `${labelPoint.x}px`,
              top: `${labelPoint.y + 22}px`,
            })
            .children(draft.error)
    );
};

const renderDiagramSaveStatus = (
  h: Html.H<DiagramCanvasMessageType>,
  model: DiagramEditorModel
) => {
  if (model.pendingEditCount > 0) {
    return h.div
      .class("diagram-save-status")
      .attr("data-state", "saving")
      .attr("role", "status")
      .children(Icon(h, "saved"), h.span("Saving…"));
  }
  if (model.retry !== null) {
    return h.div
      .class("diagram-save-status")
      .attr("data-state", "error")
      .attr("role", "alert")
      .children(
        Icon(h, "warning"),
        h.span(model.retry.message),
        h.button
          .attr("type", "button")
          .class("btn")
          .attr("title", "Retry save")
          .attr("aria-label", "Retry save")
          .on("click", () => DiagramEditorMessage.RetrySaveDiagramEdit())
          .children("Retry")
      );
  }
  if (model.savedCountdownMs > 0) {
    return h.div
      .class("diagram-save-status")
      .attr("data-state", "saved")
      .attr("role", "status")
      .children(Icon(h, "check"), h.span("Saved"));
  }
  return null;
};

const renderDiagramEdgeToolHint = (
  h: Html.H<DiagramCanvasMessageType>,
  detail: MapDetail,
  model: DiagramEditorModel
) => {
  if (model.tool !== "edge") {
    return null;
  }
  const edgeTool = getDiagramEdgeTool(detail.map.mapType);
  if (edgeTool === null) {
    return null;
  }
  return h.p
    .class("diagram-edge-hint")
    .children(
      `Drag between two nodes to add a ${edgeTool.displayName.toLowerCase()}.`
    );
};

interface DiagramToolbarButtonOptions {
  readonly key: string;
  readonly title: string;
  readonly ariaLabel: string;
  readonly icon: IconName;
  readonly message: typeof DiagramEditorMessage.Type;
  readonly pressed?: boolean;
  readonly disabled?: boolean;
}

const renderDiagramToolbarButton = (
  h: Html.H<DiagramCanvasMessageType>,
  options: DiagramToolbarButtonOptions
) =>
  h.button
    .key(options.key)
    .attr("type", "button")
    .class("btn", "quiet", "sm", "icon")
    .attrs({
      title: options.title,
      "aria-label": options.ariaLabel,
      ...(options.pressed === undefined
        ? {}
        : { "aria-pressed": options.pressed ? "true" : "false" }),
    })
    .disabled(options.disabled === true)
    .on("click", options.message)
    .children(Icon(h, options.icon));

const renderDiagramTools = (
  h: Html.H<DiagramCanvasMessageType>,
  detail: MapDetail,
  model: DiagramEditorModel,
  hasSelection: boolean,
  canUndo: boolean,
  canRedo: boolean
) => {
  const nodeTools = listDiagramNodeTools(detail.map.mapType);
  const edgeTool = getDiagramEdgeTool(detail.map.mapType);
  return h.div
    .class("toolbar", "tools", "diagram-tools")
    .attr("role", "group")
    .attr("aria-label", "Editing tools")
    .children(
      renderDiagramToolbarButton(h, {
        key: "tool:select",
        title: "Select",
        ariaLabel: "Select tool",
        icon: "select",
        message: DiagramEditorMessage.SelectedSelectTool(),
        pressed: model.tool === "select",
      }),
      renderDiagramToolbarButton(h, {
        key: "tool:hand",
        title: "Hand",
        ariaLabel: "Hand tool",
        icon: "hand",
        message: DiagramEditorMessage.SelectedHandTool(),
        pressed: model.tool === "hand",
      }),
      ...nodeTools.map((tool) =>
        renderDiagramToolbarButton(h, {
          key: `tool:node:${tool.kind}`,
          title: tool.displayName,
          ariaLabel: `Add ${tool.displayName}`,
          icon: nodeKindIcon(tool.kind),
          message: DiagramEditorMessage.SelectedNodeTool({
            kind: tool.kind,
          }),
          pressed:
            model.tool === "node" && model.selectedNodeToolKind === tool.kind,
        })
      ),
      edgeTool !== null &&
        renderDiagramToolbarButton(h, {
          key: "tool:edge",
          title: edgeTool.displayName,
          ariaLabel: `Add ${edgeTool.displayName}`,
          icon: "arrow",
          message: DiagramEditorMessage.SelectedEdgeTool(),
          pressed: model.tool === "edge",
        }),
      h.hr.key("tool:divider"),
      renderDiagramToolbarButton(h, {
        key: "action:undo",
        title: "Undo",
        ariaLabel: "Undo",
        icon: "undo",
        message: DiagramEditorMessage.UndoDiagramEdit(),
        disabled: !canUndo,
      }),
      renderDiagramToolbarButton(h, {
        key: "action:redo",
        title: "Redo",
        ariaLabel: "Redo",
        icon: "redo",
        message: DiagramEditorMessage.RedoDiagramEdit(),
        disabled: !canRedo,
      }),
      renderDiagramToolbarButton(h, {
        key: "action:duplicate",
        title: "Duplicate",
        ariaLabel: "Duplicate selection",
        icon: "copy",
        message: DiagramEditorMessage.DuplicateDiagramElements(),
        disabled: !hasSelection,
      }),
      renderDiagramToolbarButton(h, {
        key: "action:delete",
        title: "Delete",
        ariaLabel: "Delete selection",
        icon: "trash",
        message: DiagramEditorMessage.DeleteDiagramElements(),
        disabled: !hasSelection,
      })
    );
};

const renderDiagramZoomToolbar = (
  h: Html.H<DiagramCanvasMessageType>,
  zoom: number
) => {
  const percent = `${Math.round(zoom * 100)}%`;
  return h.div
    .class("toolbar", "zoom")
    .attr("role", "group")
    .attr("aria-label", "Zoom controls")
    .children(
      h.button
        .class("btn", "quiet", "sm", "icon")
        .attr("type", "button")
        .attr("title", "Zoom out")
        .attr("aria-label", "Zoom out")
        .disabled(zoom <= DIAGRAM_MIN_ZOOM)
        .on("click", DiagramEditorMessage.ZoomedOutCanvas())
        .children(Icon(h, "minus")),
      h.button
        .class("btn", "quiet", "sm")
        .attr("type", "button")
        .attr("title", "Fit to canvas")
        .attr("aria-label", "Fit to canvas")
        .on("click", DiagramEditorMessage.FittedCanvas())
        .children(percent),
      h.button
        .class("btn", "quiet", "sm", "icon")
        .attr("type", "button")
        .attr("title", "Zoom in")
        .attr("aria-label", "Zoom in")
        .disabled(zoom >= DIAGRAM_MAX_ZOOM)
        .on("click", DiagramEditorMessage.ZoomedInCanvas())
        .children(Icon(h, "plus"))
    );
};

const renderDiagramEdgeStrokeColorSection = (
  h: Html.H<DiagramCanvasMessageType>,
  capabilities: EdgeStyleCapabilities,
  style: ResolvedEdgeStyle
) =>
  h.div.class("diagram-style-section").children(
    h.p.class("diagram-style-label").children("Stroke color"),
    h.div.class("diagram-style-swatches").children(
      capabilities.strokeColors.map((color) =>
        h.button
          .key(`edge-style-color:${color}`)
          .attr("type", "button")
          .class("diagram-style-swatch")
          .style({ "--swatch": diagramEdgeStrokeByColor[color] })
          .attrs({
            title: diagramStrokeColorLabelByColor[color],
            "aria-label": diagramStrokeColorLabelByColor[color],
            "aria-pressed": style.strokeColor === color ? "true" : "false",
          })
          .on("click", () =>
            DiagramEditorMessage.UpdatedDiagramEdgeStyle({
              field: "strokeColor",
              value: color,
            })
          )
      )
    )
  );

const renderDiagramEdgeStrokeWidthSection = (
  h: Html.H<DiagramCanvasMessageType>,
  capabilities: EdgeStyleCapabilities,
  style: ResolvedEdgeStyle
) =>
  h.div.class("diagram-style-section").children(
    h.p.class("diagram-style-label").children("Stroke width"),
    h.div.class("diagram-style-options").children(
      capabilities.strokeWidths.map((width) =>
        h.button
          .key(`edge-style-width:${width}`)
          .attr("type", "button")
          .class("diagram-style-option")
          .attrs({
            title: diagramStrokeWidthLabelByWidth[width],
            "aria-label": diagramStrokeWidthLabelByWidth[width],
            "aria-pressed": style.strokeWidth === width ? "true" : "false",
          })
          .on("click", () =>
            DiagramEditorMessage.UpdatedDiagramEdgeStyle({
              field: "strokeWidth",
              value: width,
            })
          )
          .children(
            h.span.class(
              "diagram-style-line",
              diagramStrokeWidthClassByWidth[width]
            )
          )
      )
    )
  );

const renderDiagramEdgeStrokeStyleSection = (
  h: Html.H<DiagramCanvasMessageType>,
  capabilities: EdgeStyleCapabilities,
  style: ResolvedEdgeStyle
) =>
  h.div.class("diagram-style-section").children(
    h.p.class("diagram-style-label").children("Stroke style"),
    h.div.class("diagram-style-options").children(
      capabilities.strokeStyles.map((strokeStyle) =>
        h.button
          .key(`edge-style-line:${strokeStyle}`)
          .attr("type", "button")
          .class("diagram-style-option")
          .attrs({
            title: diagramStrokeStyleLabelByStyle[strokeStyle],
            "aria-label": diagramStrokeStyleLabelByStyle[strokeStyle],
            "aria-pressed":
              style.strokeStyle === strokeStyle ? "true" : "false",
          })
          .on("click", () =>
            DiagramEditorMessage.UpdatedDiagramEdgeStyle({
              field: "strokeStyle",
              value: strokeStyle,
            })
          )
          .children(h.span.class("diagram-style-line", strokeStyle))
      )
    )
  );

const renderDiagramEdgeArrowTypeSection = (
  h: Html.H<DiagramCanvasMessageType>,
  capabilities: EdgeStyleCapabilities,
  style: ResolvedEdgeStyle
) =>
  h.div.class("diagram-style-section").children(
    h.p.class("diagram-style-label").children("Arrow type"),
    h.div.class("diagram-style-options").children(
      capabilities.arrowTypes.map((arrowType) => {
        const option = diagramEdgeArrowTypeOptionByType[arrowType];
        return h.button
          .key(`edge-style-arrow:${arrowType}`)
          .attr("type", "button")
          .class("diagram-style-option")
          .attrs({
            title: option.label,
            "aria-label": option.label,
            "aria-pressed": style.arrowType === arrowType ? "true" : "false",
          })
          .on("click", () =>
            DiagramEditorMessage.UpdatedDiagramEdgeStyle({
              field: "arrowType",
              value: arrowType,
            })
          )
          .children(Icon(h, option.icon));
      })
    )
  );

const renderDiagramEdgeArrowheadsSection = (
  h: Html.H<DiagramCanvasMessageType>,
  capabilities: EdgeStyleCapabilities,
  style: ResolvedEdgeStyle
) =>
  h.div.class("diagram-style-section").children(
    h.p.class("diagram-style-label").children("Arrowheads"),
    h.div.class("diagram-style-options").children(
      capabilities.arrowheads.map((arrowheads) => {
        const option = diagramEdgeArrowheadsOptionByArrowheads[arrowheads];
        return h.button
          .key(`edge-style-arrowheads:${arrowheads}`)
          .attr("type", "button")
          .class("diagram-style-option")
          .attrs({
            title: option.label,
            "aria-label": option.label,
            "aria-pressed": style.arrowheads === arrowheads ? "true" : "false",
          })
          .on("click", () =>
            DiagramEditorMessage.UpdatedDiagramEdgeStyle({
              field: "arrowheads",
              value: arrowheads,
            })
          )
          .children(Icon(h, option.icon));
      })
    )
  );

const renderDiagramEdgeStylePanel = (
  h: Html.H<DiagramCanvasMessageType>,
  detail: MapDetail,
  scene: DiagramScene,
  selectedEdgeIds: readonly MapEdgeId[]
) => {
  const [firstSelectedEdgeId] = selectedEdgeIds;
  if (firstSelectedEdgeId === undefined) {
    return null;
  }
  const sceneEdge = scene.edges.find(
    (item) => item.edge.id === firstSelectedEdgeId
  );
  if (sceneEdge === undefined) {
    return null;
  }
  const { mapType } = detail.map;
  const capabilities = edgeStyleCapabilitiesForMapType(mapType);
  const style = resolveEdgeStyle(mapType, sceneEdge.edge.data);
  return h.div
    .class("diagram-style-panel")
    .attr("role", "group")
    .attr("aria-label", "Edge style")
    .children(
      capabilities.strokeColors.length > 0
        ? renderDiagramEdgeStrokeColorSection(h, capabilities, style)
        : null,
      capabilities.strokeWidths.length > 0
        ? renderDiagramEdgeStrokeWidthSection(h, capabilities, style)
        : null,
      capabilities.strokeStyles.length > 0
        ? renderDiagramEdgeStrokeStyleSection(h, capabilities, style)
        : null,
      capabilities.arrowTypes.length > 0
        ? renderDiagramEdgeArrowTypeSection(h, capabilities, style)
        : null,
      capabilities.arrowheads.length > 0
        ? renderDiagramEdgeArrowheadsSection(h, capabilities, style)
        : null
    );
};

/** Renders the editable pan and zoom canvas for one map diagram. */
export const DiagramCanvas = Html.component({
  name: "DiagramCanvas",
  props: DiagramCanvasPropsSchema,
  model: DiagramEditorModelSchema,
  message: DiagramEditorMessage,
}).make({
  init: () => makeInitialDiagramEditorModel(),
  update: {
    PressedDiagramBackground: ($, { pointerId, x, y, button, shift }) => {
      const { model } = $;
      if (button === 1) {
        return startDiagramPanStep($, pointerId, x, y);
      }
      switch (model.tool) {
        case "hand": {
          return startDiagramPanStep($, pointerId, x, y);
        }
        case "node": {
          return placeDiagramNodeStep($, x, y);
        }
        case "select": {
          return $.evolve({
            interaction: DiagramEditorInteraction.Marquee({
              pointerId,
              startClientX: x,
              startClientY: y,
              currentClientX: x,
              currentClientY: y,
              additive: shift,
            }),
          }).run(focusDiagramViewportCommand());
        }
        case "edge": {
          return model;
        }
        default: {
          return model;
        }
      }
    },
    PressedDiagramNode: ($, { pointerId, x, y, button, shift, nodeId }) => {
      const { model } = $;
      if (button === 1 || model.tool === "hand") {
        return startDiagramPanStep($, pointerId, x, y);
      }
      if (model.tool === "node") {
        return placeDiagramNodeStep($, x, y);
      }
      if (model.tool === "edge") {
        const world = diagramPointerWorldPoint(model, x, y);
        return $.evolve({
          interaction: DiagramEditorInteraction.ConnectingEdge({
            pointerId,
            sourceNodeId: nodeId,
            startWorldX: world.x,
            startWorldY: world.y,
            currentWorldX: world.x,
            currentWorldY: world.y,
            dragged: false,
          }),
        });
      }
      if (model.tool !== "select") {
        return model;
      }
      const selected = model.selectedNodeIds.includes(nodeId);
      if (shift) {
        if (selected) {
          return $.evolve({
            selectedNodeIds: model.selectedNodeIds.filter(
              (id) => id !== nodeId
            ),
            interaction: DiagramEditorInteraction.Idle(),
          });
        }
        const world = diagramPointerWorldPoint(model, x, y);
        return $.evolve({
          selectedNodeIds: [...model.selectedNodeIds, nodeId],
          interaction: DiagramEditorInteraction.MovingNodes({
            pointerId,
            pressedNodeId: nodeId,
            collapseSelectionOnClick: false,
            startWorldX: world.x,
            startWorldY: world.y,
            deltaX: 0,
            deltaY: 0,
          }),
        });
      }
      let nextNodeIds = model.selectedNodeIds;
      let nextEdgeIds = model.selectedEdgeIds;
      const collapseSelectionOnClick =
        selected &&
        (model.selectedNodeIds.length > 1 || model.selectedEdgeIds.length > 0);
      if (!selected) {
        nextNodeIds = [nodeId];
        nextEdgeIds = [];
      }
      const world = diagramPointerWorldPoint(model, x, y);
      return $.evolve({
        selectedNodeIds: nextNodeIds,
        selectedEdgeIds: nextEdgeIds,
        interaction: DiagramEditorInteraction.MovingNodes({
          pointerId,
          pressedNodeId: nodeId,
          collapseSelectionOnClick,
          startWorldX: world.x,
          startWorldY: world.y,
          deltaX: 0,
          deltaY: 0,
        }),
      });
    },
    PressedDiagramEdge: ($, { pointerId, x, y, button, shift, edgeId }) => {
      const { model } = $;
      if (button === 1 || model.tool === "hand") {
        return startDiagramPanStep($, pointerId, x, y);
      }
      if (model.tool === "node") {
        return placeDiagramNodeStep($, x, y);
      }
      if (model.tool !== "select") {
        return model;
      }
      if (shift) {
        const selected = model.selectedEdgeIds.includes(edgeId);
        return $.evolve({
          selectedEdgeIds: selected
            ? model.selectedEdgeIds.filter((id) => id !== edgeId)
            : [...model.selectedEdgeIds, edgeId],
        }).run(focusDiagramViewportCommand());
      }
      if (
        model.selectedEdgeIds.length === 1 &&
        model.selectedEdgeIds[0] === edgeId &&
        model.selectedNodeIds.length === 0
      ) {
        return $.set(model).run(focusDiagramViewportCommand());
      }
      return $.evolve({
        selectedNodeIds: [],
        selectedEdgeIds: [edgeId],
      }).run(focusDiagramViewportCommand());
    },
    PressedDiagramResizeHandle: ($, { pointerId, x, y, button, handle }) => {
      const { model } = $;
      if (button === 1 || model.tool === "hand") {
        return startDiagramPanStep($, pointerId, x, y);
      }
      if (button !== 0) {
        return model;
      }
      const { detail } = $.props;
      const scene = buildDiagramScene(detail);
      if (diagramEffectiveSelection(scene, model).nodeIds.length === 0) {
        return model;
      }
      const world = diagramPointerWorldPoint(model, x, y);
      return $.evolve({
        interaction: DiagramEditorInteraction.ResizingNodes({
          pointerId,
          handle,
          startWorldX: world.x,
          startWorldY: world.y,
          deltaX: 0,
          deltaY: 0,
        }),
      });
    },
    PressedDiagramEdgeHandle: (
      $,
      { pointerId, x, y, button, edgeId, endpoint }
    ) => {
      const { model } = $;
      if (button === 1 || model.tool === "hand") {
        return startDiagramPanStep($, pointerId, x, y);
      }
      if (button !== 0 || model.tool !== "select") {
        return model;
      }
      const world = diagramPointerWorldPoint(model, x, y);
      return $.evolve({
        interaction: DiagramEditorInteraction.RewiringEdge({
          pointerId,
          edgeId,
          endpoint,
          currentWorldX: world.x,
          currentWorldY: world.y,
        }),
      });
    },
    PressedDiagramInlineControl: ($) =>
      $.set($.model).run(
        HtmlCommand.focus(DiagramInlineLabelTextarea, () => Component.noop, {
          preventScroll: true,
        })
      ),
    MovedDiagramPointer: ($, { pointerId, x, y }) => {
      const { model } = $;
      const { interaction } = model;
      if (interaction._tag === "Idle" || interaction.pointerId !== pointerId) {
        return model;
      }
      switch (interaction._tag) {
        case "Panning": {
          return $.evolve({
            panX: model.panX + (x - interaction.lastClientX),
            panY: model.panY + (y - interaction.lastClientY),
            interaction: DiagramEditorInteraction.Panning({
              pointerId,
              lastClientX: x,
              lastClientY: y,
            }),
          });
        }
        case "Marquee": {
          return $.evolve({
            interaction: DiagramEditorInteraction.Marquee({
              ...interaction,
              currentClientX: x,
              currentClientY: y,
            }),
          });
        }
        case "MovingNodes": {
          const world = diagramPointerWorldPoint(model, x, y);
          return $.evolve({
            interaction: DiagramEditorInteraction.MovingNodes({
              ...interaction,
              deltaX: world.x - interaction.startWorldX,
              deltaY: world.y - interaction.startWorldY,
            }),
          });
        }
        case "ResizingNodes": {
          const world = diagramPointerWorldPoint(model, x, y);
          return $.evolve({
            interaction: DiagramEditorInteraction.ResizingNodes({
              ...interaction,
              deltaX: world.x - interaction.startWorldX,
              deltaY: world.y - interaction.startWorldY,
            }),
          });
        }
        case "ConnectingEdge": {
          const world = diagramPointerWorldPoint(model, x, y);
          const dragged =
            interaction.dragged ||
            Math.hypot(
              world.x - interaction.startWorldX,
              world.y - interaction.startWorldY
            ) >= DIAGRAM_CONNECT_DRAG_MIN_DISTANCE;
          return $.evolve({
            interaction: DiagramEditorInteraction.ConnectingEdge({
              ...interaction,
              currentWorldX: world.x,
              currentWorldY: world.y,
              dragged,
            }),
          });
        }
        case "RewiringEdge": {
          const world = diagramPointerWorldPoint(model, x, y);
          return $.evolve({
            interaction: DiagramEditorInteraction.RewiringEdge({
              ...interaction,
              currentWorldX: world.x,
              currentWorldY: world.y,
            }),
          });
        }
        default: {
          return model;
        }
      }
    },
    // eslint-disable-next-line complexity
    ReleasedDiagramPointer: ($, { pointerId, x, y }) => {
      const { model } = $;
      const { interaction } = model;
      if (interaction._tag === "Idle" || interaction.pointerId !== pointerId) {
        return model;
      }
      const { detail } = $.props;
      const scene = buildDiagramScene(detail);
      switch (interaction._tag) {
        case "Panning": {
          return $.evolve({
            interaction: DiagramEditorInteraction.Idle(),
          });
        }
        case "Marquee": {
          const startWorld = diagramPointerWorldPoint(
            model,
            interaction.startClientX,
            interaction.startClientY
          );
          const endWorld = diagramPointerWorldPoint(model, x, y);
          const rectangle: DiagramSceneBounds = {
            x: Math.min(startWorld.x, endWorld.x),
            y: Math.min(startWorld.y, endWorld.y),
            width: Math.abs(endWorld.x - startWorld.x),
            height: Math.abs(endWorld.y - startWorld.y),
          };
          const hitNodeIds = selectDiagramNodesInMarquee(scene, rectangle);
          const effective = diagramEffectiveSelection(scene, model);
          const nextNodeIds = interaction.additive
            ? [...new Set([...effective.nodeIds, ...hitNodeIds])]
            : [...hitNodeIds];
          const edgesBetween = selectDiagramEdgesBetweenNodes(
            scene,
            nextNodeIds
          );
          const nextEdgeIds = interaction.additive
            ? [...new Set([...effective.edgeIds, ...edgesBetween])]
            : [...edgesBetween];
          return $.evolve({
            interaction: DiagramEditorInteraction.Idle(),
            selectedNodeIds: nextNodeIds,
            selectedEdgeIds: nextEdgeIds,
          });
        }
        case "MovingNodes": {
          if (interaction.deltaX === 0 && interaction.deltaY === 0) {
            if (interaction.collapseSelectionOnClick) {
              return $.evolve({
                interaction: DiagramEditorInteraction.Idle(),
                selectedNodeIds: [interaction.pressedNodeId],
                selectedEdgeIds: [],
              });
            }
            return $.evolve({
              interaction: DiagramEditorInteraction.Idle(),
            });
          }
          const effective = diagramEffectiveSelection(scene, model);
          const operations = moveSelectedDiagramNodes({
            scene,
            nodeIds: effective.nodeIds,
            delta: {
              x: interaction.deltaX,
              y: interaction.deltaY,
            },
          });
          if (operations.length === 0) {
            return $.evolve({
              interaction: DiagramEditorInteraction.Idle(),
            });
          }
          return recordDiagramEditStep($, operations).evolve({
            interaction: DiagramEditorInteraction.Idle(),
          });
        }
        case "ResizingNodes": {
          const effective = diagramEffectiveSelection(scene, model);
          const operations =
            interaction.deltaX === 0 && interaction.deltaY === 0
              ? []
              : resizeSelectedDiagramNodes({
                  scene,
                  nodeIds: effective.nodeIds,
                  handle: interaction.handle,
                  delta: {
                    x: interaction.deltaX,
                    y: interaction.deltaY,
                  },
                });
          if (operations.length === 0) {
            return $.evolve({
              interaction: DiagramEditorInteraction.Idle(),
            });
          }
          return recordDiagramEditStep($, operations).evolve({
            interaction: DiagramEditorInteraction.Idle(),
          });
        }
        case "ConnectingEdge": {
          const world = diagramPointerWorldPoint(model, x, y);
          const targetNodeId = diagramEditorNodeAtWorldPoint(scene, world);
          const edgeTool = getDiagramEdgeTool(detail.map.mapType);
          const isSameNode = targetNodeId === interaction.sourceNodeId;
          const allowSelfEdge =
            detail.map.mapType === "sequence" && interaction.dragged;
          if (
            !interaction.dragged ||
            targetNodeId === null ||
            edgeTool === null ||
            (isSameNode && !allowSelfEdge)
          ) {
            return $.evolve({
              interaction: DiagramEditorInteraction.Idle(),
            });
          }
          const edge = createDiagramEdgeInput({
            mapType: detail.map.mapType,
            kind: edgeTool.kind,
            sourceNodeId: interaction.sourceNodeId,
            targetNodeId,
          });
          return recordDiagramEditStep($, [
            { _tag: "UpsertMapEdge", edge },
          ]).evolve({
            interaction: DiagramEditorInteraction.Idle(),
            tool: "select",
            selectedNodeToolKind: null,
            selectedNodeIds: [],
            selectedEdgeIds: [edge.id],
          });
        }
        case "RewiringEdge": {
          const world = diagramPointerWorldPoint(model, x, y);
          const targetNodeId = diagramEditorNodeAtWorldPoint(scene, world);
          if (targetNodeId === null) {
            return $.evolve({
              interaction: DiagramEditorInteraction.Idle(),
            });
          }
          const edge = detail.edges.find(
            (item) => item.id === interaction.edgeId
          );
          if (edge === undefined) {
            return $.evolve({
              interaction: DiagramEditorInteraction.Idle(),
            });
          }
          const sourceNodeId =
            interaction.endpoint === "source"
              ? targetNodeId
              : edge.sourceNodeId;
          const targetId =
            interaction.endpoint === "target"
              ? targetNodeId
              : edge.targetNodeId;
          const edgeInput: MapEdgeInput = {
            id: edge.id,
            kind: edge.kind,
            label: edge.label,
            sourceNodeId,
            targetNodeId: targetId,
            data: edge.data,
            ordinal: edge.ordinal,
            createdAt: edge.createdAt,
          };
          return recordDiagramEditStep($, [
            { _tag: "UpsertMapEdge", edge: edgeInput },
          ]).evolve({
            interaction: DiagramEditorInteraction.Idle(),
          });
        }
        default: {
          return model;
        }
      }
    },
    CancelledDiagramPointer: ($, { pointerId }) => {
      const { model } = $;
      const { interaction } = model;
      if (interaction._tag === "Idle" || interaction.pointerId !== pointerId) {
        return model;
      }
      if (interaction._tag === "ConnectingEdge") {
        return $.evolve({
          interaction: DiagramEditorInteraction.Idle(),
          tool: "select",
          selectedNodeToolKind: null,
        });
      }
      return $.evolve({
        interaction: DiagramEditorInteraction.Idle(),
      });
    },
    DoubleClickedDiagramNode: ($, { nodeId }) => {
      const scene = buildDiagramScene($.props.detail);
      const sceneNode = scene.nodes.find((item) => item.node.id === nodeId);
      if (sceneNode === undefined) {
        return $.model;
      }
      return startDiagramNodeEditingStep($, sceneNode);
    },
    DoubleClickedDiagramEdge: ($, { edgeId }) => {
      const scene = buildDiagramScene($.props.detail);
      const sceneEdge = scene.edges.find((item) => item.edge.id === edgeId);
      if (sceneEdge === undefined) {
        return $.model;
      }
      return startDiagramEdgeEditingStep($, sceneEdge);
    },
    PressedEnter: ($) => {
      const { model } = $;
      if (model.editing !== null) {
        return model;
      }
      const scene = buildDiagramScene($.props.detail);
      const selection = diagramEffectiveSelection(scene, model);
      if (selection.nodeIds.length + selection.edgeIds.length !== 1) {
        return model;
      }
      if (selection.nodeIds.length === 1) {
        const [nodeId] = selection.nodeIds;
        const sceneNode =
          nodeId === undefined
            ? undefined
            : scene.nodes.find((item) => item.node.id === nodeId);
        return sceneNode === undefined
          ? model
          : startDiagramNodeEditingStep($, sceneNode);
      }
      const [edgeId] = selection.edgeIds;
      const sceneEdge =
        edgeId === undefined
          ? undefined
          : scene.edges.find((item) => item.edge.id === edgeId);
      return sceneEdge === undefined
        ? model
        : startDiagramEdgeEditingStep($, sceneEdge);
    },
    SelectedSelectTool: ($) =>
      $.evolve({
        tool: "select",
        selectedNodeToolKind: null,
        interaction: DiagramEditorInteraction.Idle(),
      }),
    SelectedHandTool: ($) =>
      $.evolve({
        tool: "hand",
        selectedNodeToolKind: null,
        interaction: DiagramEditorInteraction.Idle(),
      }),
    SelectedNodeTool: ($, { kind }) => {
      const allowed = listDiagramNodeTools($.props.detail.map.mapType).some(
        (tool) => tool.kind === kind
      );
      if (!allowed) {
        return $.model;
      }
      return $.evolve({
        tool: "node",
        selectedNodeToolKind: kind,
        interaction: DiagramEditorInteraction.Idle(),
      });
    },
    SelectedEdgeTool: ($) => {
      if (getDiagramEdgeTool($.props.detail.map.mapType) === null) {
        return $.model;
      }
      return $.evolve({
        tool: "edge",
        selectedNodeToolKind: null,
        interaction: DiagramEditorInteraction.Idle(),
      });
    },
    ZoomedInCanvas: ($) =>
      $.evolve({
        zoom: clampDiagramZoom($.model.zoom + DIAGRAM_ZOOM_STEP),
      }),
    ZoomedOutCanvas: ($) =>
      $.evolve({
        zoom: clampDiagramZoom($.model.zoom - DIAGRAM_ZOOM_STEP),
      }),
    FittedCanvas: ($) => {
      const { model } = $;
      const { detail } = $.props;
      const scene = buildDiagramScene(detail);
      return $.evolve({
        cameraFit: diagramFitView(
          scene,
          model.viewportWidth,
          model.viewportHeight
        ),
        zoom: 1,
        panX: 0,
        panY: 0,
      });
    },
    ScrolledCanvas: ($, { deltaX, deltaY, ctrl, meta }) => {
      const { model } = $;
      if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) {
        return model;
      }
      if (ctrl || meta) {
        if (deltaY === 0) {
          return model;
        }
        const factor = Math.exp(-deltaY * DIAGRAM_WHEEL_ZOOM_SENSITIVITY);
        return $.evolve({
          zoom: clampDiagramZoom(model.zoom * factor),
        });
      }
      if (deltaX === 0 && deltaY === 0) {
        return model;
      }
      return $.evolve({
        panX: model.panX - deltaX,
        panY: model.panY - deltaY,
      });
    },
    ResizedCanvas: ($, { left, top, width, height }) => {
      const { model } = $;
      const viewportChanged =
        model.viewportLeft !== left ||
        model.viewportTop !== top ||
        model.viewportWidth !== width ||
        model.viewportHeight !== height;
      const shouldInitializeFit =
        model.cameraFit === null && width > 0 && height > 0;
      if (!viewportChanged && !shouldInitializeFit) {
        return model;
      }
      let { cameraFit } = model;
      if (shouldInitializeFit) {
        const { detail } = $.props;
        cameraFit = diagramFitView(buildDiagramScene(detail), width, height);
      }
      return $.evolve({
        viewportLeft: left,
        viewportTop: top,
        viewportWidth: width,
        viewportHeight: height,
        cameraFit,
      });
    },
    PannedCanvasByKey: ($, { key }) => {
      switch (key) {
        case "ArrowLeft": {
          return $.evolve({
            panX: $.model.panX - DIAGRAM_KEY_PAN_STEP,
          });
        }
        case "ArrowRight": {
          return $.evolve({
            panX: $.model.panX + DIAGRAM_KEY_PAN_STEP,
          });
        }
        case "ArrowUp": {
          return $.evolve({
            panY: $.model.panY - DIAGRAM_KEY_PAN_STEP,
          });
        }
        case "ArrowDown": {
          return $.evolve({
            panY: $.model.panY + DIAGRAM_KEY_PAN_STEP,
          });
        }
        default: {
          return $.model;
        }
      }
    },
    UndoDiagramEdit: ($) => {
      const { model } = $;
      if (model.pendingEditCount > 0) {
        return model;
      }
      const entry = model.undoStack.at(-1);
      if (entry === undefined) {
        return model;
      }
      return $.evolve({
        pendingEditCount: model.pendingEditCount + 1,
        savedCountdownMs: 0,
        interaction: DiagramEditorInteraction.Idle(),
        editing: null,
      }).run(
        diagramEditCommand($, {
          operations: entry.inverse,
          inverse: entry.operations,
          action: "undo",
          entryId: entry.id,
        })
      );
    },
    RedoDiagramEdit: ($) => {
      const { model } = $;
      if (model.pendingEditCount > 0) {
        return model;
      }
      const entry = model.redoStack.at(-1);
      if (entry === undefined) {
        return model;
      }
      return $.evolve({
        pendingEditCount: model.pendingEditCount + 1,
        savedCountdownMs: 0,
        interaction: DiagramEditorInteraction.Idle(),
        editing: null,
      }).run(
        diagramEditCommand($, {
          operations: entry.operations,
          inverse: entry.inverse,
          action: "redo",
          entryId: entry.id,
        })
      );
    },
    DuplicateDiagramElements: ($) => {
      const { model } = $;
      const { detail } = $.props;
      const scene = buildDiagramScene(detail);
      const selection = diagramEffectiveSelection(scene, model);
      if (selection.nodeIds.length === 0 && selection.edgeIds.length === 0) {
        return model;
      }
      const nodeIds = expandDiagramSelectionNodeIds(
        scene,
        selection.nodeIds,
        selection.edgeIds
      );
      const result = duplicateDiagramSelection({
        scene,
        nodeIds,
        ...(selection.edgeIds.length > 0 ? { edgeIds: selection.edgeIds } : {}),
      });
      if (result.operations.length === 0) {
        return model;
      }
      return recordDiagramEditStep($, result.operations).evolve({
        selectedNodeIds: result.nodeIds,
        selectedEdgeIds: result.edgeIds,
        interaction: DiagramEditorInteraction.Idle(),
        editing: null,
      });
    },
    CopyDiagramElements: ($) => {
      const { model } = $;
      const { detail } = $.props;
      const scene = buildDiagramScene(detail);
      const selection = diagramEffectiveSelection(scene, model);
      if (selection.nodeIds.length === 0 && selection.edgeIds.length === 0) {
        return model;
      }
      const nodeIds = expandDiagramSelectionNodeIds(
        scene,
        selection.nodeIds,
        selection.edgeIds
      );
      const snapshot = copyDiagramSelection({
        scene,
        nodeIds,
        ...(selection.edgeIds.length > 0 ? { edgeIds: selection.edgeIds } : {}),
      });
      if (snapshot.nodes.length === 0 && snapshot.edges.length === 0) {
        return model;
      }
      return $.evolve({ clipboard: snapshot });
    },
    PasteDiagramElements: ($) => {
      const { model } = $;
      if (model.clipboard === null) {
        return model;
      }
      const result = pasteDiagramClipboard({
        snapshot: model.clipboard,
        offset: { x: 24, y: 24 },
      });
      if (result.operations.length === 0) {
        return model;
      }
      return recordDiagramEditStep($, result.operations).evolve({
        selectedNodeIds: result.nodeIds,
        selectedEdgeIds: result.edgeIds,
        interaction: DiagramEditorInteraction.Idle(),
        editing: null,
      });
    },
    DeleteDiagramElements: ($) => {
      const { model } = $;
      const { detail } = $.props;
      const scene = buildDiagramScene(detail);
      const selection = diagramEffectiveSelection(scene, model);
      if (selection.nodeIds.length === 0 && selection.edgeIds.length === 0) {
        return model;
      }
      const selectedNodeIds = new Set(selection.nodeIds);
      const operations: MapEditOperation[] = [];
      for (const nodeId of selection.nodeIds) {
        operations.push({ _tag: "DeleteMapNode", nodeId });
      }
      for (const edgeId of selection.edgeIds) {
        const sceneEdge = scene.edges.find((item) => item.edge.id === edgeId);
        if (sceneEdge === undefined) {
          continue;
        }
        if (
          selectedNodeIds.has(sceneEdge.edge.sourceNodeId) ||
          selectedNodeIds.has(sceneEdge.edge.targetNodeId)
        ) {
          continue;
        }
        operations.push({ _tag: "DeleteMapEdge", edgeId });
      }
      if (operations.length === 0) {
        return model;
      }
      return recordDiagramEditStep($, operations).evolve({
        selectedNodeIds: [],
        selectedEdgeIds: [],
        interaction: DiagramEditorInteraction.Idle(),
        editing: null,
      });
    },
    SelectAllDiagramElements: ($) => {
      const scene = buildDiagramScene($.props.detail);
      const nodeIds = scene.nodes.map((sceneNode) => sceneNode.node.id);
      const edgeIds = selectDiagramEdgesBetweenNodes(scene, nodeIds);
      return $.evolve({
        selectedNodeIds: nodeIds,
        selectedEdgeIds: [...edgeIds],
        interaction: DiagramEditorInteraction.Idle(),
      });
    },
    PressedEscape: ($) => {
      const { model } = $;
      if (model.editing !== null) {
        return commitDiagramInlineEditingStep($, true);
      }
      if (model.interaction._tag !== "Idle") {
        if (model.interaction._tag === "ConnectingEdge") {
          return $.evolve({
            interaction: DiagramEditorInteraction.Idle(),
            tool: "select",
            selectedNodeToolKind: null,
          });
        }
        return $.evolve({
          interaction: DiagramEditorInteraction.Idle(),
        });
      }
      if (model.tool !== "select") {
        return $.evolve({
          tool: "select",
          selectedNodeToolKind: null,
        });
      }
      if (
        model.selectedNodeIds.length === 0 &&
        model.selectedEdgeIds.length === 0
      ) {
        return model;
      }
      return $.evolve({
        selectedNodeIds: [],
        selectedEdgeIds: [],
      });
    },
    RetrySaveDiagramEdit: ($) => {
      const { model } = $;
      if (model.pendingEditCount > 0 || model.retry === null) {
        return model;
      }
      const { retry } = model;
      return $.evolve({
        pendingEditCount: model.pendingEditCount + 1,
        savedCountdownMs: 0,
      }).run(
        diagramEditCommand($, {
          operations: retry.operations,
          inverse: retry.inverse,
          action: retry.action,
          entryId: retry.entryId,
        })
      );
    },
    UpdatedDiagramInlineLabel: ($, { value }) => {
      const { editing } = $.model;
      if (editing === null) {
        return $.model;
      }
      return $.evolve({
        editing: DiagramEditorEditingDraft.match(editing, {
          Node: UiStruct.evolve({ label: value, error: null }),
          Edge: UiStruct.evolve({ label: value, error: null }),
        }),
      });
    },
    UpdatedDiagramAttributeName: ($, { index, value }) => {
      const { editing } = $.model;
      if (editing === null || editing._tag !== "Node") {
        return $.model;
      }
      return $.evolve({
        editing: DiagramEditorEditingDraft.match(editing, {
          Node: UiStruct.evolve({
            attributes: (attributes) =>
              attributes.map((attribute, attributeIndex) =>
                attributeIndex === index
                  ? { ...attribute, name: value }
                  : attribute
              ),
            error: null,
          }),
          Edge: (draft) => draft,
        }),
      });
    },
    UpdatedDiagramAttributeType: ($, { index, value }) => {
      const { editing } = $.model;
      if (editing === null || editing._tag !== "Node") {
        return $.model;
      }
      return $.evolve({
        editing: DiagramEditorEditingDraft.match(editing, {
          Node: UiStruct.evolve({
            attributes: (attributes) =>
              attributes.map((attribute, attributeIndex) =>
                attributeIndex === index
                  ? { ...attribute, type: value }
                  : attribute
              ),
            error: null,
          }),
          Edge: (draft) => draft,
        }),
      });
    },
    AddedDiagramAttributeRow: ($) => {
      const { editing } = $.model;
      if (editing === null || editing._tag !== "Node") {
        return $.model;
      }
      return $.evolve({
        editing: DiagramEditorEditingDraft.match(editing, {
          Node: UiStruct.evolve({
            attributes: (attributes) => [...attributes, { name: "", type: "" }],
            error: null,
          }),
          Edge: (draft) => draft,
        }),
      });
    },
    RemovedDiagramAttributeRow: ($, { index }) => {
      const { editing } = $.model;
      if (editing === null || editing._tag !== "Node") {
        return $.model;
      }
      return $.evolve({
        editing: DiagramEditorEditingDraft.match(editing, {
          Node: UiStruct.evolve({
            attributes: (attributes) =>
              attributes.filter(
                (_, attributeIndex) => attributeIndex !== index
              ),
            error: null,
          }),
          Edge: (draft) => draft,
        }),
      });
    },
    UpdatedDiagramEdgeSourceCardinality: ($, { value }) => {
      const { editing } = $.model;
      if (editing === null || editing._tag !== "Edge") {
        return $.model;
      }
      return $.evolve({
        editing: DiagramEditorEditingDraft.match(editing, {
          Node: (draft) => draft,
          Edge: UiStruct.evolve({
            sourceCardinality: value,
            error: null,
          }),
        }),
      });
    },
    UpdatedDiagramEdgeTargetCardinality: ($, { value }) => {
      const { editing } = $.model;
      if (editing === null || editing._tag !== "Edge") {
        return $.model;
      }
      return $.evolve({
        editing: DiagramEditorEditingDraft.match(editing, {
          Node: (draft) => draft,
          Edge: UiStruct.evolve({
            targetCardinality: value,
            error: null,
          }),
        }),
      });
    },
    UpdatedDiagramEdgeStyle: ($, { field, value }) => {
      const { detail } = $.props;
      const scene = buildDiagramScene(detail);
      const selection = diagramEffectiveSelection(scene, $.model);
      const selectedEdgeIds = new Set(selection.edgeIds);
      const edges = detail.edges.filter((edge) => selectedEdgeIds.has(edge.id));
      const operations = buildDiagramEdgeStyleOperations({
        mapType: detail.map.mapType,
        edges,
        field,
        value,
      });
      if (operations.length === 0) {
        return $.model;
      }
      return recordDiagramEditStep($, operations);
    },
    CommittedDiagramInlineEditor: ($, { focusViewport }) =>
      commitDiagramInlineEditingStep($, focusViewport),
    SucceededDiagramEdit: ($, { action, entryId, operations, inverse }) => {
      const { model } = $;
      const pendingEditCount = Math.max(0, model.pendingEditCount - 1);
      const entry = {
        id: entryId,
        operations: [...operations],
        inverse: [...inverse],
      };
      let { undoStack, redoStack } = model;
      if (action === "record") {
        undoStack = [...model.undoStack, entry];
        redoStack = [];
      } else if (action === "undo") {
        const index = lastDiagramHistoryIndex(undoStack, entryId);
        if (index >= 0) {
          const moved = undoStack[index];
          if (moved !== undefined) {
            undoStack = [
              ...undoStack.slice(0, index),
              ...undoStack.slice(index + 1),
            ];
            redoStack = [...redoStack, moved];
          }
        }
      } else {
        const index = lastDiagramHistoryIndex(redoStack, entryId);
        if (index >= 0) {
          const moved = redoStack[index];
          if (moved !== undefined) {
            redoStack = [
              ...redoStack.slice(0, index),
              ...redoStack.slice(index + 1),
            ];
            undoStack = [...undoStack, moved];
          }
        }
      }
      const retryMatches =
        model.retry !== null &&
        model.retry.action === action &&
        model.retry.entryId === entryId;
      const retry = retryMatches ? null : model.retry;
      return $.evolve({
        pendingEditCount,
        undoStack,
        redoStack,
        retry,
        savedCountdownMs: retry === null ? DIAGRAM_SAVED_VISIBLE_MS : 0,
      });
    },
    FailedDiagramEdit: (
      $,
      { action, entryId, operations, inverse, message }
    ) => {
      const { model } = $;
      return $.evolve({
        pendingEditCount: Math.max(0, model.pendingEditCount - 1),
        retry: {
          action,
          entryId,
          operations: [...operations],
          inverse: [...inverse],
          message,
        },
        savedCountdownMs: 0,
      });
    },
    TickedSavedStatus: ($, { delta }) => {
      const { model } = $;
      if (model.savedCountdownMs <= 0) {
        return model;
      }
      const remaining = Math.max(
        0,
        model.savedCountdownMs - Math.min(delta, 500)
      );
      return $.evolve({ savedCountdownMs: remaining });
    },
  },
  subscriptions: ({ model }) => [
    HtmlSubscription.keySequences([
      {
        key: "Escape",
        message: DiagramEditorMessage.PressedEscape(),
      },
      {
        key: "z",
        mod: true,
        shift: true,
        message: DiagramEditorMessage.RedoDiagramEdit(),
      },
      {
        key: "z",
        mod: true,
        shift: false,
        message: DiagramEditorMessage.UndoDiagramEdit(),
      },
      {
        key: "y",
        ctrl: true,
        shift: false,
        message: DiagramEditorMessage.RedoDiagramEdit(),
      },
      {
        key: "c",
        mod: true,
        shift: false,
        message: DiagramEditorMessage.CopyDiagramElements(),
      },
      {
        key: "v",
        mod: true,
        shift: false,
        message: DiagramEditorMessage.PasteDiagramElements(),
      },
      {
        key: "d",
        mod: true,
        shift: false,
        message: DiagramEditorMessage.DuplicateDiagramElements(),
      },
      {
        key: "a",
        mod: true,
        shift: false,
        message: DiagramEditorMessage.SelectAllDiagramElements(),
      },
      {
        key: "Delete",
        message: DiagramEditorMessage.DeleteDiagramElements(),
      },
      {
        key: "Backspace",
        message: DiagramEditorMessage.DeleteDiagramElements(),
      },
    ]),
    model.savedCountdownMs > 0 &&
      HtmlSubscription.onAnimationFrame((delta) =>
        DiagramEditorMessage.TickedSavedStatus({ delta })
      ),
  ],
  view: (h, model) => {
    const { detail } = h.props;
    const baseScene = buildDiagramScene(detail);
    const previewDetail = previewDiagramDetail(detail, baseScene, model);
    const scene =
      previewDetail === detail ? baseScene : buildDiagramScene(previewDetail);
    const fit = model.cameraFit ?? diagramEditorFallbackFit;
    const scale = fit.scale * model.zoom;
    const translateX = model.panX - fit.centerX * scale;
    const translateY = model.panY - fit.centerY * scale;
    const displayName = mapTypeDisplayName(detail.map.mapType);
    const dragging = model.interaction._tag !== "Idle";
    const effectiveSelection = diagramEffectiveSelection(scene, model);
    const selectedNodeIds = new Set(effectiveSelection.nodeIds);
    const selectedEdgeIds = new Set(effectiveSelection.edgeIds);
    const hasSelection = selectedNodeIds.size > 0 || selectedEdgeIds.size > 0;
    const editInFlight = model.pendingEditCount > 0;
    const canUndo = !editInFlight && model.undoStack.length > 0;
    const canRedo = !editInFlight && model.redoStack.length > 0;
    const editingNodeDraft = diagramNodeEditingDraft(model);
    const editingEdgeDraft = diagramEdgeEditingDraft(model);
    const editingEdgeId = editingEdgeDraft?.edgeId ?? null;
    const connectionHighlight = diagramConnectionHighlightState(
      scene,
      model.interaction
    );
    const selectionBounds =
      effectiveSelection.nodeIds.length === 0
        ? null
        : diagramSelectionBounds(scene, effectiveSelection.nodeIds);
    const marquee =
      model.interaction._tag === "Marquee" &&
      (Math.abs(
        model.interaction.currentClientX - model.interaction.startClientX
      ) >= DIAGRAM_MARQUEE_MIN_PIXELS ||
        Math.abs(
          model.interaction.currentClientY - model.interaction.startClientY
        ) >= DIAGRAM_MARQUEE_MIN_PIXELS)
        ? {
            left:
              Math.min(
                model.interaction.startClientX,
                model.interaction.currentClientX
              ) - model.viewportLeft,
            top:
              Math.min(
                model.interaction.startClientY,
                model.interaction.currentClientY
              ) - model.viewportTop,
            width: Math.abs(
              model.interaction.currentClientX - model.interaction.startClientX
            ),
            height: Math.abs(
              model.interaction.currentClientY - model.interaction.startClientY
            ),
          }
        : null;
    return h.div
      .class("canvas", "diagram-canvas", dragging && "dragging")
      .attr("data-tool", model.tool)
      .attr("role", "group")
      .attr("aria-label", `${displayName} canvas`)
      .children(
        h.div
          .class("diagram-viewport", dragging && "dragging")
          .ref(DiagramCanvasViewport)
          .attr("tabindex", "0")
          .attr("aria-label", `${displayName} diagram viewport`)
          .onMount(
            ListenDiagramWheel().pipe(
              Mount.map(({ deltaX, deltaY, ctrl, meta }) =>
                DiagramEditorMessage.ScrolledCanvas({
                  deltaX,
                  deltaY,
                  ctrl,
                  meta,
                })
              )
            )
          )
          .on("pointermove", ({ pointerId, x, y }) =>
            model.interaction._tag === "Idle"
              ? undefined
              : DiagramEditorMessage.MovedDiagramPointer({
                  pointerId,
                  x,
                  y,
                })
          )
          .on("pointerup", ({ pointerId, x, y }) =>
            model.interaction._tag === "Idle"
              ? undefined
              : DiagramEditorMessage.ReleasedDiagramPointer({
                  pointerId,
                  x,
                  y,
                })
          )
          .on("pointercancel", ({ pointerId }) =>
            model.interaction._tag === "Idle"
              ? undefined
              : DiagramEditorMessage.CancelledDiagramPointer({
                  pointerId,
                })
          )
          .on(
            "keydown",
            ({ key }) => {
              if (key === "Enter") {
                return DiagramEditorMessage.PressedEnter();
              }
              return key === "ArrowLeft" ||
                key === "ArrowRight" ||
                key === "ArrowUp" ||
                key === "ArrowDown"
                ? DiagramEditorMessage.PannedCanvasByKey({
                    key,
                  })
                : undefined;
            },
            { preventDefault: true }
          )
          .children(
            h.div
              .class("diagram-background")
              .onMount(
                ObserveDiagramCanvas().pipe(
                  Mount.map(({ left, top, width, height }) =>
                    DiagramEditorMessage.ResizedCanvas({
                      left,
                      top,
                      width,
                      height,
                    })
                  )
                )
              )
              .on(
                "pointerdown",
                ({ pointerId, x, y, button, shift }) =>
                  button === 0 || button === 1
                    ? DiagramEditorMessage.PressedDiagramBackground({
                        pointerId,
                        x,
                        y,
                        button,
                        shift,
                      })
                    : undefined,
                { capturePointer: true }
              ),
            h.div
              .class("world")
              .style({
                transform: `translate(${translateX}px, ${translateY}px) scale(${scale})`,
              })
              .children(
                renderDiagramWires(
                  h,
                  scene,
                  selectedEdgeIds,
                  model.interaction,
                  editingEdgeId
                ),
                scene.nodes.map((sceneNode) =>
                  renderDiagramNode(
                    h,
                    detail,
                    sceneNode,
                    selectedNodeIds.has(sceneNode.node.id),
                    editingNodeDraft !== null &&
                      editingNodeDraft.nodeId === sceneNode.node.id
                      ? editingNodeDraft
                      : null,
                    diagramNodeConnectHighlight(
                      sceneNode,
                      detail.map.mapType,
                      connectionHighlight
                    )
                  )
                ),
                renderDiagramArrowLayer(h, scene, selectedEdgeIds),
                editingEdgeDraft === null
                  ? null
                  : renderDiagramInlineEdgeEditor(
                      h,
                      detail,
                      editingEdgeDraft,
                      scene
                    ),
                selectionBounds === null || model.editing !== null
                  ? null
                  : renderDiagramResizeHandles(h, selectionBounds)
              ),
            marquee === null
              ? null
              : h.div
                  .key("marquee")
                  .class("diagram-marquee")
                  .style({
                    left: `${marquee.left}px`,
                    top: `${marquee.top}px`,
                    width: `${marquee.width}px`,
                    height: `${marquee.height}px`,
                  })
          ),
        renderDiagramEdgeStylePanel(
          h,
          detail,
          scene,
          effectiveSelection.edgeIds
        ),
        scene.empty &&
          h.p.class("diagram-empty").children("This map is empty."),
        h.div
          .class("diagram-top-overlay")
          .children(
            renderDiagramTools(
              h,
              detail,
              model,
              hasSelection,
              canUndo,
              canRedo
            ),
            renderDiagramEdgeToolHint(h, detail, model),
            renderDiagramSaveStatus(h, model)
          ),
        renderDiagramZoomToolbar(h, model.zoom)
      );
  },
});
