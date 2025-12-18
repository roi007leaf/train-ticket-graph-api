import { Injectable } from '@nestjs/common';
import { FilterKey, NodeKind } from '../graph.constants';
import { NormalizedGraph } from '../graph.types';
import { GraphRouteFilter } from './graph-filter.interface';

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

function forwardReachable(
  graph: NormalizedGraph,
  startNodes: string[],
): Set<string> {
  const visitedNodes = new Set<string>();
  const nodeQueue: string[] = [...startNodes];

  while (nodeQueue.length) {
    const currentNode = nodeQueue.shift()!;
    if (visitedNodes.has(currentNode)) continue;
    visitedNodes.add(currentNode);

    const adjacentNodes = graph.outgoing.get(currentNode);
    if (!adjacentNodes) continue;
    for (const adjacentNode of adjacentNodes) {
      if (!visitedNodes.has(adjacentNode)) nodeQueue.push(adjacentNode);
    }
  }

  return visitedNodes;
}

@Injectable()
export class PublicStartFilter implements GraphRouteFilter {
  key = FilterKey.PUBLIC_START;
  description = 'Routes that start in a public service (publicExposed=true).';

  apply(graph: NormalizedGraph): NormalizedGraph {
    const publicServiceNames = graph.nodes
      .filter(
        (node) => node.kind === NodeKind.SERVICE && node.publicExposed === true,
      )
      .map((node) => node.name);

    const includedNodes = forwardReachable(graph, publicServiceNames);
    return subgraphByIncluded(graph, includedNodes);
  }
}
