import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  GraphEdge,
  GraphNode,
  NormalizedGraph,
  RawGraphFile,
} from './graph.types';

function normalizeEdges(rawGraphFile: RawGraphFile): GraphEdge[] {
  const edges: GraphEdge[] = [];

  for (const rawEdge of rawGraphFile.edges ?? []) {
    if (!rawEdge?.from || !rawEdge?.to) continue;

    const targetNodes = Array.isArray(rawEdge.to) ? rawEdge.to : [rawEdge.to];
    for (const targetNode of targetNodes) {
      if (!targetNode) continue;
      edges.push({ from: rawEdge.from, to: targetNode });
    }
  }

  const seenEdges = new Set<string>();
  return edges.filter((edge) => {
    const edgeKey = `${edge.from}->${edge.to}`;
    if (seenEdges.has(edgeKey)) return false;
    seenEdges.add(edgeKey);
    return true;
  });
}

function buildIndices(nodes: GraphNode[], edges: GraphEdge[]) {
  const nodeByName = new Map<string, GraphNode>();
  for (const node of nodes) {
    if (!node?.name) continue;
    nodeByName.set(node.name, node);
  }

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

  for (const edge of edges) {
    ensureSet(outgoing, edge.from).add(edge.to);
    ensureSet(incoming, edge.to).add(edge.from);
  }

  for (const name of nodeByName.keys()) {
    ensureSet(outgoing, name);
    ensureSet(incoming, name);
  }

  return { nodeByName, outgoing, incoming };
}

@Injectable()
export class GraphRepository implements OnModuleInit {
  private readonly logger = new Logger(GraphRepository.name);

  private graph: NormalizedGraph | null = null;

  getSnapshot(): NormalizedGraph {
    if (!this.graph) {
      throw new Error(
        'GraphRepository not initialized yet (graph file failed to load).',
      );
    }
    return this.graph;
  }

  async onModuleInit(): Promise<void> {
    const filePath = this.resolveGraphPath();
    this.logger.log(`Loading graph from: ${filePath}`);

    const json = await fs.promises.readFile(filePath, 'utf-8');
    const raw = JSON.parse(json) as RawGraphFile;

    const nodes = Array.isArray(raw.nodes) ? raw.nodes : [];
    const edges = normalizeEdges(raw);
    const { nodeByName, outgoing, incoming } = buildIndices(nodes, edges);

    this.graph = {
      nodes,
      edges,
      nodeByName,
      outgoing,
      incoming,
    };

    this.logger.log(
      `Graph loaded: ${nodes.length} nodes, ${edges.length} edges`,
    );
  }

  private resolveGraphPath(): string {
    const envPath = process.env.GRAPH_PATH?.trim();
    if (envPath) {
      return path.isAbsolute(envPath)
        ? envPath
        : path.resolve(process.cwd(), envPath);
    }

    const candidateA = path.resolve(
      process.cwd(),
      '..',
      'train-ticket-be (1).json',
    );
    if (fs.existsSync(candidateA)) return candidateA;

    const candidateB = path.resolve(process.cwd(), 'train-ticket-be (1).json');
    if (fs.existsSync(candidateB)) return candidateB;

    throw new Error(
      `Graph JSON not found. Looked for:\n- ${candidateA}\n- ${candidateB}\nSet GRAPH_PATH to override.`,
    );
  }
}
