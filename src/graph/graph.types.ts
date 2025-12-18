import { NodeKind } from './graph.constants';

export interface Vulnerability {
  file: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  metadata?: Record<string, unknown>;
}

export interface GraphNode {
  name: string;
  kind: NodeKind;
  language?: string;
  path?: string;
  publicExposed?: boolean;
  metadata?: Record<string, unknown>;
  vulnerabilities?: Vulnerability[];
}

export interface RawGraphEdge {
  from: string;
  to: string[] | string;
}

export interface GraphEdge {
  from: string;
  to: string;
}

export interface RawGraphFile {
  nodes: GraphNode[];
  edges: RawGraphEdge[];
}

export interface NormalizedGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  nodeByName: Map<string, GraphNode>;
  outgoing: Map<string, Set<string>>;
  incoming: Map<string, Set<string>>;
}

export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
  appliedFilters: string[];
  pageInfo?: PageInfo;
}

export interface GraphQueryInput {
  filters?: string[] | string;
  limitNodes?: number;
  offsetNodes?: number;
}

export interface PageInfo {
  totalNodes: number;
  totalEdges: number;
  offset: number;
  limit?: number;
  hasMore: boolean;
  nextOffset?: number;
}
