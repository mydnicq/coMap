import type {
  DiagramArrowheads,
  DiagramArrowType,
  DiagramStrokeColor,
  DiagramStrokeStyle,
  DiagramStrokeWidth,
} from "./diagram.ts";
import type { MapType } from "./schemas.ts";

/** Approved stroke color token names in display order for edge style pickers. */
export const diagramStrokeColorPalette = [
  "default",
  "blue",
  "violet",
  "mint",
  "amber",
  "danger",
] as const satisfies readonly DiagramStrokeColor[];

/** Effective edge stroke style after defaults and unavailable values are applied. */
export interface ResolvedEdgeStyle {
  readonly strokeColor: DiagramStrokeColor;
  readonly strokeWidth: DiagramStrokeWidth;
  readonly strokeStyle: DiagramStrokeStyle;
  readonly arrowType: DiagramArrowType;
  readonly arrowheads: DiagramArrowheads;
}

/** Editable edge style options for one map type; an empty array marks a fixed value. */
export interface EdgeStyleCapabilities {
  readonly strokeColors: readonly DiagramStrokeColor[];
  readonly strokeWidths: readonly DiagramStrokeWidth[];
  readonly strokeStyles: readonly DiagramStrokeStyle[];
  readonly arrowTypes: readonly DiagramArrowType[];
  readonly arrowheads: readonly DiagramArrowheads[];
}

const edgeStyleCapabilitiesByMapType: Record<MapType, EdgeStyleCapabilities> = {
  freeform: {
    strokeColors: diagramStrokeColorPalette,
    strokeWidths: [1, 2, 4],
    strokeStyles: ["solid", "dashed", "dotted"],
    arrowTypes: ["straight", "curved"],
    arrowheads: ["none", "start", "end", "both"],
  },
  sequence: {
    strokeColors: diagramStrokeColorPalette,
    strokeWidths: [],
    strokeStyles: ["solid", "dashed"],
    arrowTypes: [],
    arrowheads: [],
  },
  er: {
    strokeColors: diagramStrokeColorPalette,
    strokeWidths: [],
    strokeStyles: ["solid", "dashed"],
    arrowTypes: [],
    arrowheads: [],
  },
  flow: {
    strokeColors: diagramStrokeColorPalette,
    strokeWidths: [1, 2, 4],
    strokeStyles: ["solid", "dashed", "dotted"],
    arrowTypes: ["straight", "curved"],
    arrowheads: [],
  },
};

const edgeStyleDefaultsByMapType: Record<MapType, ResolvedEdgeStyle> = {
  freeform: {
    strokeColor: "default",
    strokeWidth: 2,
    strokeStyle: "solid",
    arrowType: "curved",
    arrowheads: "none",
  },
  sequence: {
    strokeColor: "default",
    strokeWidth: 2,
    strokeStyle: "solid",
    arrowType: "straight",
    arrowheads: "end",
  },
  er: {
    strokeColor: "default",
    strokeWidth: 2,
    strokeStyle: "solid",
    arrowType: "straight",
    arrowheads: "none",
  },
  flow: {
    strokeColor: "default",
    strokeWidth: 2,
    strokeStyle: "solid",
    arrowType: "straight",
    arrowheads: "end",
  },
};

const isEdgeStyleDataRecord = (
  data: unknown
): data is Record<string, unknown> =>
  typeof data === "object" && data !== null && !Array.isArray(data);

const resolveAllowedEdgeStyleValue = <T>(
  value: unknown,
  options: readonly T[],
  fallback: T
): T => {
  const matched = options.find((option) => option === value);
  return matched ?? fallback;
};

/** Lists editable edge style options for one map type; empty arrays mean fixed attributes. */
export const edgeStyleCapabilitiesForMapType = (
  mapType: MapType
): EdgeStyleCapabilities => edgeStyleCapabilitiesByMapType[mapType];

/** Resolves effective edge style defaults and valid stored values for one map type. */
export const resolveEdgeStyle = (
  mapType: MapType,
  data: unknown = {}
): ResolvedEdgeStyle => {
  const defaults = edgeStyleDefaultsByMapType[mapType];
  if (!isEdgeStyleDataRecord(data)) {
    return defaults;
  }
  const capabilities = edgeStyleCapabilitiesForMapType(mapType);
  return {
    strokeColor: resolveAllowedEdgeStyleValue(
      data.strokeColor,
      capabilities.strokeColors,
      defaults.strokeColor
    ),
    strokeWidth: resolveAllowedEdgeStyleValue(
      data.strokeWidth,
      capabilities.strokeWidths,
      defaults.strokeWidth
    ),
    strokeStyle: resolveAllowedEdgeStyleValue(
      data.strokeStyle,
      capabilities.strokeStyles,
      defaults.strokeStyle
    ),
    arrowType: resolveAllowedEdgeStyleValue(
      data.arrowType,
      capabilities.arrowTypes,
      defaults.arrowType
    ),
    arrowheads: resolveAllowedEdgeStyleValue(
      data.arrowheads,
      capabilities.arrowheads,
      defaults.arrowheads
    ),
  };
};
