import { currentMapTypePreset, listCurrentMapTypePresets } from "@comap/shared";
import type { MapType, MapTypePreset } from "@comap/shared";

import type { IconName } from "../../design-system/icons.ts";

const mapTypeIcons: Record<MapType, IconName> = {
  freeform: "freeformMap",
  sequence: "sequenceDiagram",
  er: "entityRelationshipDiagram",
  flow: "flowchart",
};

const mapTypeTones: Record<MapType, string> = {
  freeform: "var(--blue)",
  sequence: "var(--violet)",
  er: "var(--mint)",
  flow: "var(--amber)",
};

/** Lists the current map type presets in display order for the create form. */
export const listMapTypePresets = (): readonly MapTypePreset[] =>
  listCurrentMapTypePresets();

/** Finds the current preset for one map type. */
export const findCurrentMapTypePreset = (
  mapType: MapType
): MapTypePreset | undefined => currentMapTypePreset(mapType);

/** Returns the display name for one map type from its current preset. */
export const mapTypeDisplayName = (mapType: MapType): string =>
  findCurrentMapTypePreset(mapType)?.displayName ?? mapType;

/** Returns the description for one map type from its current preset. */
export const mapTypeDescription = (mapType: MapType): string =>
  findCurrentMapTypePreset(mapType)?.description ?? "";

/** Returns the design system icon for one map type. */
export const mapTypeIcon = (mapType: MapType): IconName =>
  mapTypeIcons[mapType];

/** Returns the design system color token for one map type. */
export const mapTypeTone = (mapType: MapType): string => mapTypeTones[mapType];

const nodeKindIcons: Record<string, IconName> = {
  participant: "sequence",
  entity: "entity",
  start: "flowStart",
  end: "flowEnd",
  process: "flowProcess",
  decision: "flowDecision",
};

/** Returns the design system icon for a map node kind. */
export const nodeKindIcon = (kind: string): IconName =>
  nodeKindIcons[kind] ?? "nodes";
