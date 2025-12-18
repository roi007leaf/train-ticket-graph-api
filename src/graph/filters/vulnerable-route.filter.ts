import { Injectable } from '@nestjs/common';
import { FilterKey } from '../graph.constants';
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

    for (const adjacentNode of graph.outgoing.get(currentNode) ?? []) {
      if (!visitedNodes.has(adjacentNode)) nodeQueue.push(adjacentNode);
    }
  }

  return visitedNodes;
}

function reverseReachable(
  graph: NormalizedGraph,
  startNodes: string[],
): Set<string> {
  const visitedNodes = new Set<string>();
  const nodeQueue: string[] = [...startNodes];

  while (nodeQueue.length) {
    const currentNode = nodeQueue.shift()!;
    if (visitedNodes.has(currentNode)) continue;
    visitedNodes.add(currentNode);

    for (const parentNode of graph.incoming.get(currentNode) ?? []) {
      if (!visitedNodes.has(parentNode)) nodeQueue.push(parentNode);
    }
  }

  return visitedNodes;
}

@Injectable()
export class VulnerableRouteFilter implements GraphRouteFilter {
  key = FilterKey.VULNERABLE_ROUTE;
  description = 'Routes that include at least one node with a vulnerability.';

  apply(graph: NormalizedGraph): NormalizedGraph {
    const vulnerableNodeNames = graph.nodes
      .filter((node) => (node.vulnerabilities?.length ?? 0) > 0)
      .map((node) => node.name);

    const ancestorNodes = reverseReachable(graph, vulnerableNodeNames);
    const descendantNodes = forwardReachable(graph, vulnerableNodeNames);

    const includedNodes = new Set<string>([
      ...ancestorNodes,
      ...descendantNodes,
    ]);
    return subgraphByIncluded(graph, includedNodes);
  }
}
