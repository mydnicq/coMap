import { Schema } from "effect";

import type { MapSchemaVersion, MapType } from "./schemas.ts";

/** Current schema version written to newly created maps. */
export const CURRENT_MAP_SCHEMA_VERSION: MapSchemaVersion = 1;

/** Versioned preset that defines a map type display copy and seed node. */
export interface MapTypePreset {
  readonly mapType: MapType;
  readonly schemaVersion: MapSchemaVersion;
  readonly displayName: string;
  readonly description: string;
  readonly seedNode: {
    readonly kind: string;
    readonly dataSchema: Schema.ConstraintDecoder<unknown>;
  } | null;
}

const mapTypePresets: readonly MapTypePreset[] = [
  {
    mapType: "freeform",
    schemaVersion: CURRENT_MAP_SCHEMA_VERSION,
    displayName: "Free-form map",
    description: "A general canvas for nodes and labeled links.",
    seedNode: {
      kind: "node",
      dataSchema: Schema.Struct({}),
    },
  },
  {
    mapType: "sequence",
    schemaVersion: CURRENT_MAP_SCHEMA_VERSION,
    displayName: "Sequence diagram",
    description: "Lifelines and time-ordered messages.",
    seedNode: null,
  },
  {
    mapType: "er",
    schemaVersion: CURRENT_MAP_SCHEMA_VERSION,
    displayName: "Entity relationship diagram",
    description: "Entities with attributes and relationships with cardinality.",
    seedNode: null,
  },
  {
    mapType: "flow",
    schemaVersion: CURRENT_MAP_SCHEMA_VERSION,
    displayName: "Flowchart",
    description: "Steps, decisions, and transitions with standard shapes.",
    seedNode: {
      kind: "start",
      dataSchema: Schema.Struct({}),
    },
  },
];

/** Finds a map type preset by map type and schema version. */
export const findMapTypePreset = (
  mapType: MapType,
  schemaVersion: MapSchemaVersion
): MapTypePreset | undefined =>
  mapTypePresets.find(
    (preset) =>
      preset.mapType === mapType && preset.schemaVersion === schemaVersion
  );

/** Finds the current preset for one map type. */
export const currentMapTypePreset = (
  mapType: MapType
): MapTypePreset | undefined =>
  findMapTypePreset(mapType, CURRENT_MAP_SCHEMA_VERSION);

/** Lists current presets for all map types in display order. */
export const listCurrentMapTypePresets = (): readonly MapTypePreset[] =>
  mapTypePresets.filter(
    (preset) => preset.schemaVersion === CURRENT_MAP_SCHEMA_VERSION
  );
