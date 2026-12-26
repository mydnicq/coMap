import { Schema } from "effect";

import {
  DiagramNodeData,
  EntityNodeData,
  EntityRelationshipData,
  FlowTransitionData,
  FreeformLinkData,
  SequenceMessageData,
} from "./diagram.ts";
import type { MapSchemaVersion, MapType } from "./schemas.ts";

/** Current schema version written to newly created maps. */
export const CURRENT_MAP_SCHEMA_VERSION: MapSchemaVersion = 1;

/** Preset schema and authoring metadata for one approved diagram node or edge kind. */
export interface DiagramKindPreset {
  readonly kind: string;
  readonly displayName: string;
  readonly defaultLabel: string | null;
  readonly defaultData: Schema.Json;
  readonly dataSchema: Schema.ConstraintDecoder<unknown>;
}

/** Versioned preset that defines a map type display copy, seed node, and approved diagram kinds. */
export interface MapTypePreset {
  readonly mapType: MapType;
  readonly schemaVersion: MapSchemaVersion;
  readonly displayName: string;
  readonly description: string;
  readonly seedNode: {
    readonly kind: string;
    readonly dataSchema: Schema.ConstraintDecoder<unknown>;
  } | null;
  readonly nodeKinds: readonly DiagramKindPreset[];
  readonly edgeKinds: readonly DiagramKindPreset[];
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
    nodeKinds: [
      {
        kind: "node",
        displayName: "Node",
        defaultLabel: "Node",
        defaultData: {},
        dataSchema: DiagramNodeData,
      },
    ],
    edgeKinds: [
      {
        kind: "link",
        displayName: "Link",
        defaultLabel: null,
        defaultData: {},
        dataSchema: FreeformLinkData,
      },
    ],
  },
  {
    mapType: "sequence",
    schemaVersion: CURRENT_MAP_SCHEMA_VERSION,
    displayName: "Sequence diagram",
    description: "Lifelines and time-ordered messages.",
    seedNode: null,
    nodeKinds: [
      {
        kind: "participant",
        displayName: "Participant",
        defaultLabel: "Participant",
        defaultData: {},
        dataSchema: DiagramNodeData,
      },
    ],
    edgeKinds: [
      {
        kind: "message",
        displayName: "Message",
        defaultLabel: null,
        defaultData: {},
        dataSchema: SequenceMessageData,
      },
    ],
  },
  {
    mapType: "er",
    schemaVersion: CURRENT_MAP_SCHEMA_VERSION,
    displayName: "Entity relationship diagram",
    description: "Entities with attributes and relationships with cardinality.",
    seedNode: null,
    nodeKinds: [
      {
        kind: "entity",
        displayName: "Entity",
        defaultLabel: "Entity",
        defaultData: {},
        dataSchema: EntityNodeData,
      },
    ],
    edgeKinds: [
      {
        kind: "relationship",
        displayName: "Relationship",
        defaultLabel: null,
        defaultData: {
          sourceCardinality: "one",
          targetCardinality: "many",
        },
        dataSchema: EntityRelationshipData,
      },
    ],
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
    nodeKinds: [
      {
        kind: "start",
        displayName: "Start",
        defaultLabel: "Start",
        defaultData: {},
        dataSchema: DiagramNodeData,
      },
      {
        kind: "end",
        displayName: "End",
        defaultLabel: "End",
        defaultData: {},
        dataSchema: DiagramNodeData,
      },
      {
        kind: "process",
        displayName: "Process",
        defaultLabel: "Process",
        defaultData: {},
        dataSchema: DiagramNodeData,
      },
      {
        kind: "decision",
        displayName: "Decision",
        defaultLabel: "Decision",
        defaultData: {},
        dataSchema: DiagramNodeData,
      },
    ],
    edgeKinds: [
      {
        kind: "transition",
        displayName: "Transition",
        defaultLabel: null,
        defaultData: {},
        dataSchema: FlowTransitionData,
      },
    ],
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

/** Finds the approved node kind schema in a preset; undefined for unknown node kinds. */
export const findNodeKindPreset = (
  preset: MapTypePreset,
  kind: string
): DiagramKindPreset | undefined =>
  preset.nodeKinds.find((nodeKind) => nodeKind.kind === kind);

/** Finds the approved edge kind schema in a preset; undefined for unknown edge kinds. */
export const findEdgeKindPreset = (
  preset: MapTypePreset,
  kind: string
): DiagramKindPreset | undefined =>
  preset.edgeKinds.find((edgeKind) => edgeKind.kind === kind);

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
