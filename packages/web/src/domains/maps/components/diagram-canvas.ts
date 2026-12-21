import { MapDetail } from "@comap/shared";
import { Schema } from "effect";
import { Mount, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { Icon } from "../../../design-system/icons.ts";
import { mapTypeDisplayName, nodeKindIcon } from "../domain.ts";
import {
  ListenDiagramWheel,
  ObserveDiagramCanvas,
} from "./diagram-canvas-mounts.ts";
import type {
  DiagramCardinalityMark,
  DiagramScene,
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

const DiagramCanvasMessage = UiSchema.TaggedEnum({
  PressedCanvas: {
    pointerId: Schema.Number,
    x: Schema.Number,
    y: Schema.Number,
  },
  DraggedCanvas: {
    pointerId: Schema.Number,
    x: Schema.Number,
    y: Schema.Number,
  },
  ReleasedCanvas: { pointerId: Schema.Number },
  ZoomedInCanvas: {},
  ZoomedOutCanvas: {},
  FittedCanvas: {},
  ScrolledCanvas: { deltaY: Schema.Number },
  ResizedCanvas: { width: Schema.Number, height: Schema.Number },
  PannedCanvasByKey: { key: Schema.String },
});

const clampDiagramZoom = (zoom: number): number =>
  Number.isFinite(zoom)
    ? Math.min(DIAGRAM_MAX_ZOOM, Math.max(DIAGRAM_MIN_ZOOM, zoom))
    : 1;

const renderDiagramCardinalityMark = <M>(
  h: Html.H<M>,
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

const renderDiagramEdgeLabel = <M>(h: Html.H<M>, sceneEdge: DiagramSceneEdge) =>
  sceneEdge.label === null
    ? null
    : h.svgText
        .key(`edge-label:${sceneEdge.edge.id}`)
        .class("diagram-edge-label")
        .attrs({
          x: String(sceneEdge.label.x),
          y: String(sceneEdge.label.y),
          "text-anchor": "middle",
        })
        .children(sceneEdge.label.text);

const renderDiagramWires = <M>(h: Html.H<M>, scene: DiagramScene) =>
  h.svg
    .key("diagram-wires")
    .class("wires", "diagram-wires")
    .attr("aria-hidden", "true")
    .children(
      h.defs(
        h.marker
          .id("diagram-arrow")
          .class("diagram-arrow")
          .attrs({
            viewBox: "0 0 10 10",
            refX: "9",
            refY: "5",
            markerWidth: "8",
            markerHeight: "8",
            markerUnits: "userSpaceOnUse",
            orient: "auto",
          })
          .children(h.path.attr("d", "M0 0 L10 5 L0 10 Z"))
      ),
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
      scene.edges.map((sceneEdge) =>
        h.path
          .key(`edge:${sceneEdge.edge.id}`)
          .class("diagram-edge")
          .attr("d", sceneEdge.path)
          .attr(
            "marker-end",
            sceneEdge.markerEnd ? "url(#diagram-arrow)" : undefined
          )
      ),
      scene.edges.map((sceneEdge) => renderDiagramEdgeLabel(h, sceneEdge)),
      scene.edges.map((sceneEdge) =>
        renderDiagramCardinalityMark(
          h,
          `source-cardinality:${sceneEdge.edge.id}`,
          sceneEdge.sourceCardinality,
          sceneEdge.sourceCardinalityPosition
        )
      ),
      scene.edges.map((sceneEdge) =>
        renderDiagramCardinalityMark(
          h,
          `target-cardinality:${sceneEdge.edge.id}`,
          sceneEdge.targetCardinality,
          sceneEdge.targetCardinalityPosition
        )
      )
    );

const renderDiagramNode = <M>(h: Html.H<M>, sceneNode: DiagramSceneNode) => {
  const tile = h.span
    .class("tile")
    .children(Icon(h, nodeKindIcon(sceneNode.node.kind)));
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
  let content;
  if (sceneNode.shape === "entity") {
    content = [
      h.header.class("row").children(tile, h.span(sceneNode.node.label)),
      attributes,
    ];
  } else if (sceneNode.shape === "decision") {
    content = h.span(sceneNode.node.label);
  } else {
    content = [tile, h.span(sceneNode.node.label)];
  }
  return h.div
    .key(sceneNode.node.id)
    .class("map-node", "diagram-node", sceneNode.shape)
    .style({
      "--tone": sceneNode.tone,
      left: `${sceneNode.x}px`,
      top: `${sceneNode.y}px`,
      width: `${sceneNode.width}px`,
      height: `${sceneNode.height}px`,
    })
    .children(content);
};

/** Renders a view-only pan and zoom canvas for one map diagram. */
export const DiagramCanvas = Html.component({
  name: "DiagramCanvas",
  props: Schema.Struct({ detail: MapDetail }),
  model: Schema.Struct({
    zoom: Schema.Number,
    panX: Schema.Number,
    panY: Schema.Number,
    dragging: Schema.Boolean,
    dragPointerId: Schema.NullOr(Schema.Number),
    dragLastX: Schema.Number,
    dragLastY: Schema.Number,
    viewportWidth: Schema.Number,
    viewportHeight: Schema.Number,
  }),
  message: DiagramCanvasMessage,
}).make({
  init: () => ({
    zoom: 1,
    panX: 0,
    panY: 0,
    dragging: false,
    dragPointerId: null,
    dragLastX: 0,
    dragLastY: 0,
    viewportWidth: 0,
    viewportHeight: 0,
  }),
  update: {
    PressedCanvas: ($, { pointerId, x, y }) =>
      $.evolve({
        dragging: true,
        dragPointerId: pointerId,
        dragLastX: x,
        dragLastY: y,
      }),
    DraggedCanvas: ($, { pointerId, x, y }) => {
      if (!$.model.dragging || $.model.dragPointerId !== pointerId) {
        return $.model;
      }
      return $.evolve({
        panX: $.model.panX + (x - $.model.dragLastX),
        panY: $.model.panY + (y - $.model.dragLastY),
        dragLastX: x,
        dragLastY: y,
      });
    },
    ReleasedCanvas: ($, { pointerId }) => {
      if (!$.model.dragging || $.model.dragPointerId !== pointerId) {
        return $.model;
      }
      return $.evolve({
        dragging: false,
        dragPointerId: null,
        dragLastX: 0,
        dragLastY: 0,
      });
    },
    ZoomedInCanvas: ($) =>
      $.evolve({ zoom: clampDiagramZoom($.model.zoom + DIAGRAM_ZOOM_STEP) }),
    ZoomedOutCanvas: ($) =>
      $.evolve({ zoom: clampDiagramZoom($.model.zoom - DIAGRAM_ZOOM_STEP) }),
    FittedCanvas: ($) => $.evolve({ zoom: 1, panX: 0, panY: 0 }),
    ScrolledCanvas: ($, { deltaY }) => {
      if (!Number.isFinite(deltaY) || deltaY === 0) {
        return $.model;
      }
      const factor = Math.exp(-deltaY * DIAGRAM_WHEEL_ZOOM_SENSITIVITY);
      return $.evolve({ zoom: clampDiagramZoom($.model.zoom * factor) });
    },
    ResizedCanvas: ($, { width, height }) => {
      if (
        $.model.viewportWidth === width &&
        $.model.viewportHeight === height
      ) {
        return $.model;
      }
      return $.evolve({ viewportWidth: width, viewportHeight: height });
    },
    PannedCanvasByKey: ($, { key }) => {
      switch (key) {
        case "ArrowLeft": {
          return $.evolve({ panX: $.model.panX - DIAGRAM_KEY_PAN_STEP });
        }
        case "ArrowRight": {
          return $.evolve({ panX: $.model.panX + DIAGRAM_KEY_PAN_STEP });
        }
        case "ArrowUp": {
          return $.evolve({ panY: $.model.panY - DIAGRAM_KEY_PAN_STEP });
        }
        case "ArrowDown": {
          return $.evolve({ panY: $.model.panY + DIAGRAM_KEY_PAN_STEP });
        }
        default: {
          return $.model;
        }
      }
    },
  },
  view: (h, model) => {
    const scene = buildDiagramScene(h.props.detail);
    const fit = diagramFitView(
      scene,
      model.viewportWidth,
      model.viewportHeight
    );
    const scale = fit.scale * model.zoom;
    const translateX = model.panX - fit.centerX * scale;
    const translateY = model.panY - fit.centerY * scale;
    const displayName = mapTypeDisplayName(h.props.detail.map.mapType);
    const percent = `${Math.round(model.zoom * 100)}%`;
    return h.div
      .class("canvas", "diagram-canvas", model.dragging && "dragging")
      .attr("role", "group")
      .attr("aria-label", `${displayName} canvas`)
      .onMount(
        ObserveDiagramCanvas().pipe(
          Mount.map(({ width, height }) =>
            DiagramCanvasMessage.ResizedCanvas({ width, height })
          )
        )
      )
      .children(
        h.div
          .class("diagram-viewport", model.dragging && "dragging")
          .attr("tabindex", "0")
          .attr("aria-label", `${displayName} diagram viewport`)
          .onMount(
            ListenDiagramWheel().pipe(
              Mount.map(({ deltaY }) =>
                DiagramCanvasMessage.ScrolledCanvas({ deltaY })
              )
            )
          )
          .on(
            "pointerdown",
            ({ button, pointerId, x, y }) =>
              button === 0
                ? DiagramCanvasMessage.PressedCanvas({
                    pointerId,
                    x,
                    y,
                  })
                : undefined,
            { capturePointer: true }
          )
          .on("pointermove", ({ pointerId, x, y }) =>
            model.dragging
              ? DiagramCanvasMessage.DraggedCanvas({ pointerId, x, y })
              : undefined
          )
          .on("pointerup", ({ pointerId }) =>
            model.dragging
              ? DiagramCanvasMessage.ReleasedCanvas({ pointerId })
              : undefined
          )
          .on("pointercancel", ({ pointerId }) =>
            model.dragging
              ? DiagramCanvasMessage.ReleasedCanvas({ pointerId })
              : undefined
          )
          .on(
            "keydown",
            ({ key }) =>
              key === "ArrowLeft" ||
              key === "ArrowRight" ||
              key === "ArrowUp" ||
              key === "ArrowDown"
                ? DiagramCanvasMessage.PannedCanvasByKey({ key })
                : undefined,
            { preventDefault: true }
          )
          .children(
            h.div
              .class("world")
              .style({
                transform: `translate(${translateX}px, ${translateY}px) scale(${scale})`,
              })
              .children(
                renderDiagramWires(h, scene),
                scene.nodes.map((sceneNode) => renderDiagramNode(h, sceneNode))
              )
          ),
        scene.empty &&
          h.p.class("diagram-empty").children("This map is empty."),
        h.div
          .class("toolbar", "zoom")
          .attr("role", "group")
          .attr("aria-label", "Zoom controls")
          .children(
            h.button
              .class("btn quiet sm icon")
              .attr("type", "button")
              .attr("title", "Zoom out")
              .attr("aria-label", "Zoom out")
              .disabled(model.zoom <= DIAGRAM_MIN_ZOOM)
              .on("click", DiagramCanvasMessage.ZoomedOutCanvas())
              .children(Icon(h, "minus")),
            h.button
              .class("btn quiet sm")
              .attr("type", "button")
              .attr("title", "Fit to canvas")
              .attr("aria-label", "Fit to canvas")
              .on("click", DiagramCanvasMessage.FittedCanvas())
              .children(percent),
            h.button
              .class("btn quiet sm icon")
              .attr("type", "button")
              .attr("title", "Zoom in")
              .attr("aria-label", "Zoom in")
              .disabled(model.zoom >= DIAGRAM_MAX_ZOOM)
              .on("click", DiagramCanvasMessage.ZoomedInCanvas())
              .children(Icon(h, "plus"))
          )
      );
  },
});
