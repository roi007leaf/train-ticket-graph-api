import { NormalizedGraph } from '../graph.types';

export interface GraphRouteFilter {
  key: string;
  description: string;
  apply(graph: NormalizedGraph): NormalizedGraph;
}
