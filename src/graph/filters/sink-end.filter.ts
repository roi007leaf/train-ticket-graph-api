import { Injectable } from '@nestjs/common';
import { FilterKey, SQL_ENGINES } from '../graph.constants';
import { NormalizedGraph } from '../graph.types';
import { GraphRouteFilter } from './graph-filter.interface';

function isSqlSink(
  nodeKind: string,
  metadata?: Record<string, unknown>,
): boolean {
  if (nodeKind === 'rds') return true;

  const engine = (metadata?.engine as string | undefined)?.toLowerCase();
  if (!engine) return false;

  // Treat common SQL engines as sink-ish.
  return new Set<string>(SQL_ENGINES).has(engine);
}

function subgraphByIncluded(
  graph: NormalizedGraph,
  includedNodes: Set<string>,
): NormalizedGraph {
  const filteredNodes = graph.nodes.filter((node) =>
    includedNodes.has(node.name),
  );
  const filteredEdges = graph.edges.filter(
    (edge) => includedNodes.has(edge.from) && includedNodes.has(edge.to),
  );

  const nodeByName = new Map(filteredNodes.map((node) => [node.name, node]));
  const outgoing = new Map<string, Set<string>>();
  const incoming = new Map<string, Set<string>>();

  const ensureSet = (indexMap: Map<string, Set<string>>, nodeName: string) => {
    let nodeSet = indexMap.get(nodeName);
    if (!nodeSet) {
      nodeSet = new Set<string>();
      indexMap.set(nodeName, nodeSet);
    }
    return nodeSet;
  };

  for (const edge of filteredEdges) {
    ensureSet(outgoing, edge.from).add(edge.to);
    ensureSet(incoming, edge.to).add(edge.from);
  }

  for (const name of nodeByName.keys()) {
    ensureSet(outgoing, name);
    ensureSet(incoming, name);
  }

  return {
    nodes: filteredNodes,
    edges: filteredEdges,
    nodeByName,
    outgoing,
    incoming,
  };
}

function reverseReachable(
  graph: NormalizedGraph,
  sinkNodes: string[],
): Set<string> {
  const visitedNodes = new Set<string>();
  const nodeQueue: string[] = [...sinkNodes];

  while (nodeQueue.length) {
    const currentNode = nodeQueue.shift()!;
    if (visitedNodes.has(currentNode)) continue;
    visitedNodes.add(currentNode);

    const parentNodes = graph.incoming.get(currentNode);
    if (!parentNodes) continue;
    for (const parentNode of parentNodes) {
      if (!visitedNodes.has(parentNode)) nodeQueue.push(parentNode);
    }
  }

  return visitedNodes;
}

@Injectable()
export class SinkEndFilter implements GraphRouteFilter {
  key = FilterKey.SINK_END;
  description = 'Routes that end in a sink (RDS/SQL)';

  apply(graph: NormalizedGraph): NormalizedGraph {
    const sinkNodeNames = graph.nodes
      .filter((node) => isSqlSink(node.kind, node.metadata))
      .map((node) => node.name);

    const includedNodes = reverseReachable(graph, sinkNodeNames);
    return subgraphByIncluded(graph, includedNodes);
  }
}
