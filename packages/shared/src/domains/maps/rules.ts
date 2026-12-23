import type { MapEditOperation } from "./authoring.ts";
import type { MapDetail, MapEdge, MapNode } from "./schemas.ts";

/** Applies map edit operations in order to a map detail without mutating input arrays. */
export const applyMapEditOperations = (
  detail: MapDetail,
  operations: readonly MapEditOperation[]
): MapDetail => {
  const workingNodes = new Map(detail.nodes.map((node) => [node.id, node]));
  const workingEdges = new Map(detail.edges.map((edge) => [edge.id, edge]));
  const batchUpdatedAt = detail.map.updatedAt;

  for (const operation of operations) {
    switch (operation._tag) {
      case "UpsertMapNode": {
        const input = operation.node;
        const existing = workingNodes.get(input.id);
        const node: MapNode = {
          id: input.id,
          mapId: detail.map.id,
          kind: input.kind,
          label: input.label,
          data: input.data,
          ordinal: input.ordinal,
          createdAt: existing?.createdAt ?? input.createdAt ?? batchUpdatedAt,
          updatedAt: batchUpdatedAt,
        };
        workingNodes.set(node.id, node);
        break;
      }
      case "DeleteMapNode": {
        const { nodeId } = operation;
        workingNodes.delete(nodeId);
        for (const [edgeId, edge] of workingEdges) {
          if (edge.sourceNodeId === nodeId || edge.targetNodeId === nodeId) {
            workingEdges.delete(edgeId);
          }
        }
        break;
      }
      case "UpsertMapEdge": {
        const input = operation.edge;
        const existing = workingEdges.get(input.id);
        const edge: MapEdge = {
          id: input.id,
          mapId: detail.map.id,
          kind: input.kind,
          label: input.label,
          sourceNodeId: input.sourceNodeId,
          targetNodeId: input.targetNodeId,
          data: input.data,
          ordinal: input.ordinal,
          createdAt: existing?.createdAt ?? input.createdAt ?? batchUpdatedAt,
          updatedAt: batchUpdatedAt,
        };
        workingEdges.set(edge.id, edge);
        break;
      }
      case "DeleteMapEdge": {
        workingEdges.delete(operation.edgeId);
        break;
      }
      default: {
        break;
      }
    }
  }

  return {
    map: { ...detail.map },
    nodes: [...workingNodes.values()],
    edges: [...workingEdges.values()],
  };
};
