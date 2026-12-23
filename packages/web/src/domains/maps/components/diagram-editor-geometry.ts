import type { MapNodeId } from "@comap/shared";

import { diagramNodeWorldBounds } from "./diagram-editing.ts";
import type {
  DiagramFitView,
  DiagramScene,
  DiagramSceneNode,
  DiagramScenePoint,
} from "./diagram-scene.ts";
import { diagramScreenPointToWorld } from "./diagram-scene.ts";

/** Fallback base camera fit used until the viewport is measured. */
export const diagramEditorFallbackFit: DiagramFitView = {
  scale: 1,
  centerX: 0,
  centerY: 0,
};

/** Diagram canvas viewport rectangle and stored base camera fit used for pointer conversions. */
export interface DiagramEditorViewport {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly zoom: number;
  readonly panX: number;
  readonly panY: number;
  readonly fit: DiagramFitView;
}

/** Input for converting a browser viewport client point into diagram world coordinates. */
export interface DiagramEditorClientPointInput extends DiagramEditorViewport {
  readonly clientX: number;
  readonly clientY: number;
}

/** Input for converting a diagram world point into viewport-local canvas pixels. */
export interface DiagramEditorViewportPointInput extends DiagramEditorViewport {
  readonly worldX: number;
  readonly worldY: number;
}

/** Converts a browser viewport client point into diagram world pixels using the stored base fit. */
export const diagramEditorWorldFromClientPoint = (
  input: DiagramEditorClientPointInput
): DiagramScenePoint =>
  diagramScreenPointToWorld({
    viewportWidth: input.width,
    viewportHeight: input.height,
    fit: input.fit,
    zoom: input.zoom,
    panX: input.panX,
    panY: input.panY,
    screenX: input.clientX - input.left,
    screenY: input.clientY - input.top,
  });

/** Converts a diagram world point into viewport-local canvas pixels using the stored base fit. */
export const diagramEditorViewportPointFromWorld = (
  input: DiagramEditorViewportPointInput
): DiagramScenePoint => {
  const scale = input.fit.scale * input.zoom;
  const translateX = input.panX - input.fit.centerX * scale;
  const translateY = input.panY - input.fit.centerY * scale;
  return {
    x: input.width / 2 + translateX + input.worldX * scale,
    y: input.height / 2 + translateY + input.worldY * scale,
  };
};

/** Returns the topmost diagram node identifier under a world point, or null when none is hit. */
export const diagramEditorNodeAtWorldPoint = (
  scene: DiagramScene,
  point: DiagramScenePoint
): MapNodeId | null => {
  for (let index = scene.nodes.length - 1; index >= 0; index -= 1) {
    const sceneNode = scene.nodes[index];
    if (sceneNode === undefined) {
      continue;
    }
    const bounds = diagramNodeWorldBounds(sceneNode);
    if (
      point.x >= bounds.x &&
      point.x <= bounds.x + bounds.width &&
      point.y >= bounds.y &&
      point.y <= bounds.y + bounds.height
    ) {
      return sceneNode.node.id;
    }
  }
  return null;
};

/** Returns the point on a node box edge facing a target world point, for connection previews. */
export const diagramEditorNodeAnchorPoint = (
  sceneNode: DiagramSceneNode,
  point: DiagramScenePoint
): DiagramScenePoint => {
  const dx = point.x - sceneNode.x;
  const dy = point.y - sceneNode.y;
  if (dx === 0 && dy === 0) {
    return { x: sceneNode.x + sceneNode.width / 2, y: sceneNode.y };
  }
  const scaleX =
    dx === 0 ? Number.POSITIVE_INFINITY : sceneNode.width / 2 / Math.abs(dx);
  const scaleY =
    dy === 0 ? Number.POSITIVE_INFINITY : sceneNode.height / 2 / Math.abs(dy);
  const scale = Math.min(scaleX, scaleY);
  return { x: sceneNode.x + dx * scale, y: sceneNode.y + dy * scale };
};

const roundedSvgNumber = (value: number): string => {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? "0" : String(rounded);
};

/** Builds a straight SVG preview path between two world points. */
export const diagramEditorLinePath = (
  start: DiagramScenePoint,
  end: DiagramScenePoint
): string =>
  `M ${roundedSvgNumber(start.x)} ${roundedSvgNumber(start.y)} L ${roundedSvgNumber(end.x)} ${roundedSvgNumber(end.y)}`;
