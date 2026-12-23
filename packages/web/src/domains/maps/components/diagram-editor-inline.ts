import type {
  EntityAttribute,
  MapDetail,
  MapEdgeInput,
  MapEditOperation,
  MapNodeInput,
} from "@comap/shared";
import type { Schema } from "effect";

import type { DiagramEditorEditingDraft } from "./diagram-editor-model.ts";
import { DiagramEditorEditingDraft as EditingDraftSchema } from "./diagram-editor-model.ts";
import type { DiagramSceneEdge, DiagramSceneNode } from "./diagram-scene.ts";

/** Result of validating and building map operations from an inline editor draft. */
export type DiagramInlineCommitResult =
  | { readonly ok: true; readonly operations: readonly MapEditOperation[] }
  | { readonly ok: false; readonly message: string };

const isJsonRecord = (
  value: Schema.Json
): value is Record<string, Schema.Json> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const jsonRecord = (value: Schema.Json): Record<string, Schema.Json> | null =>
  isJsonRecord(value) ? value : null;

const entityAttributesJson = (
  attributes: readonly EntityAttribute[]
): Schema.Json =>
  attributes.map((attribute): Schema.Json =>
    attribute.type === undefined
      ? { name: attribute.name }
      : { name: attribute.name, type: attribute.type }
  );

const withEntityAttributesJson = (
  data: Schema.Json,
  attributes: readonly EntityAttribute[]
): Schema.Json => {
  const attributesJson = entityAttributesJson(attributes);
  const record = jsonRecord(data);
  return record === null
    ? { attributes: attributesJson }
    : { ...record, attributes: attributesJson };
};

const cardinalityFromMark = (
  mark: "1" | "N" | null,
  fallback: "one" | "many"
): "one" | "many" => {
  if (mark === "1") {
    return "one";
  }
  if (mark === "N") {
    return "many";
  }
  return fallback;
};

/** Builds an inline node editor draft from one rendered diagram scene node. */
export const buildDiagramNodeEditingDraft = (
  sceneNode: DiagramSceneNode
): DiagramEditorEditingDraft =>
  EditingDraftSchema.Node({
    nodeId: sceneNode.node.id,
    label: sceneNode.node.label,
    attributes: sceneNode.attributes.map((attribute) => ({
      name: attribute.name,
      type: attribute.type ?? "",
    })),
    error: null,
  });

/** Builds an inline edge editor draft from one rendered diagram scene edge. */
export const buildDiagramEdgeEditingDraft = (
  sceneEdge: DiagramSceneEdge
): DiagramEditorEditingDraft =>
  EditingDraftSchema.Edge({
    edgeId: sceneEdge.edge.id,
    label: sceneEdge.edge.label ?? "",
    sourceCardinality: cardinalityFromMark(sceneEdge.sourceCardinality, "one"),
    targetCardinality: cardinalityFromMark(sceneEdge.targetCardinality, "many"),
    error: null,
  });

const buildNodeCommitOperations = (
  detail: MapDetail,
  draft: Extract<DiagramEditorEditingDraft, { readonly _tag: "Node" }>
): DiagramInlineCommitResult => {
  const node = detail.nodes.find((item) => item.id === draft.nodeId);
  if (node === undefined) {
    return { ok: false, message: "This node is no longer in the map." };
  }
  const { mapType } = detail.map;
  let data: Schema.Json = node.data;
  if (mapType === "er") {
    const attributes: EntityAttribute[] = [];
    for (const row of draft.attributes) {
      const name = row.name.trim();
      const type = row.type.trim();
      if (name === "" && type === "") {
        continue;
      }
      if (name === "") {
        return { ok: false, message: "Attribute name is required." };
      }
      attributes.push(type === "" ? { name } : { name, type });
    }
    data = withEntityAttributesJson(node.data, attributes);
  }
  const nodeInput: MapNodeInput = {
    id: node.id,
    kind: node.kind,
    label: draft.label,
    data,
    ordinal: node.ordinal,
    createdAt: node.createdAt,
  };
  return {
    ok: true,
    operations: [{ _tag: "UpsertMapNode", node: nodeInput }],
  };
};

const buildEdgeCommitOperations = (
  detail: MapDetail,
  draft: Extract<DiagramEditorEditingDraft, { readonly _tag: "Edge" }>
): DiagramInlineCommitResult => {
  const edge = detail.edges.find((item) => item.id === draft.edgeId);
  if (edge === undefined) {
    return { ok: false, message: "This connection is no longer in the map." };
  }
  const trimmedLabel = draft.label.trim();
  const label = trimmedLabel === "" ? null : trimmedLabel;
  let data: Schema.Json = edge.data;
  if (edge.kind === "relationship") {
    const record = jsonRecord(edge.data);
    const cardinalities = {
      sourceCardinality: draft.sourceCardinality,
      targetCardinality: draft.targetCardinality,
    };
    data = record === null ? cardinalities : { ...record, ...cardinalities };
  }
  const edgeInput: MapEdgeInput = {
    id: edge.id,
    kind: edge.kind,
    label,
    sourceNodeId: edge.sourceNodeId,
    targetNodeId: edge.targetNodeId,
    data,
    ordinal: edge.ordinal,
    createdAt: edge.createdAt,
  };
  return {
    ok: true,
    operations: [{ _tag: "UpsertMapEdge", edge: edgeInput }],
  };
};

/** Validates an inline editor draft and builds its upsert map edit operations. */
export const buildDiagramInlineCommitOperations = (
  detail: MapDetail,
  draft: DiagramEditorEditingDraft
): DiagramInlineCommitResult =>
  EditingDraftSchema.match(draft, {
    Node: (nodeDraft) => buildNodeCommitOperations(detail, nodeDraft),
    Edge: (edgeDraft) => buildEdgeCommitOperations(detail, edgeDraft),
  });
