/* eslint-disable max-classes-per-file, unicorn/throw-new-error */
import { Schema } from "effect";

import { MapId } from "./schemas.ts";

/** Error returned when a map is missing or not owned by the current user. */
export class MapNotFound extends Schema.TaggedError<MapNotFound>()(
  "MapNotFound",
  { mapId: MapId },
  { httpApiStatus: 404 }
) {}

/** Error returned when map authoring operations are not valid for the map preset. */
export class MapEditInvalid extends Schema.TaggedError<MapEditInvalid>()(
  "MapEditInvalid",
  { reason: Schema.String },
  { httpApiStatus: 400 }
) {}
