/* eslint-disable unicorn/throw-new-error */
import { Schema } from "effect";

import { MapId } from "./schemas.ts";

/** Error returned when a map is missing or not owned by the current user. */
export class MapNotFound extends Schema.TaggedError<MapNotFound>()(
  "MapNotFound",
  { mapId: MapId },
  { httpApiStatus: 404 }
) {}
