import { currentMapTypePreset, listCurrentMapTypePresets } from "@comap/shared";
import type { MapType, MapTypePreset } from "@comap/shared";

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
