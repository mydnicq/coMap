import type { MapType } from "@comap/shared";
import type { Html } from "effect/ui/html";

import { Icon } from "../../../design-system/icons.ts";
import { mapTypeDisplayName, mapTypeIcon, mapTypeTone } from "../domain.ts";

/** Options for one map type icon tile. */
export interface MapTypeIconOptions {
  /** Makes the tile keyboard-focusable so the map type tooltip shows on focus. */
  readonly focusable?: boolean;
}

/** Renders the map type icon tile with a tooltip and accessible label. */
export const MapTypeIcon = <M>(
  h: Html.H<M>,
  mapType: MapType,
  options?: MapTypeIconOptions
) => {
  const displayName = mapTypeDisplayName(mapType);
  return h.span
    .class("tile", "map-type-tile")
    .style({ "--tone": mapTypeTone(mapType) })
    .attrs({
      "data-map-type": mapType,
      "data-tooltip": displayName,
      "aria-label": displayName,
      role: "img",
    })
    .attr("tabindex", options?.focusable === true ? "0" : undefined)
    .children(Icon(h, mapTypeIcon(mapType)));
};
