import { Injectable } from '@nestjs/common';
import { FilterRegistry } from './filters/filter-registry.service';
import { GraphRepository } from './graph.repository';
import { GraphResponse, NormalizedGraph, PageInfo } from './graph.types';

@Injectable()
export class GraphService {
  constructor(
    private readonly repo: GraphRepository,
    private readonly registry: FilterRegistry,
  ) {}

  listFilters(): Array<{ key: string; description: string }> {
    return this.registry.list();
  }

  query(
    filters: string[] | string | undefined = [],
    limitNodes?: number,
    offsetNodes?: number,
  ): GraphResponse {
    let currentGraph: NormalizedGraph = this.repo.getSnapshot();

    const filterKeys = Array.isArray(filters)
      ? filters
      : typeof filters === 'string'
        ? filters
            .split(',')
            .map((filterStr) => filterStr.trim())
            .filter(Boolean)
        : [];

    const resolvedFilters = this.registry.resolve(filterKeys);
    for (const filter of resolvedFilters) {
      currentGraph = filter.apply(currentGraph);
    }

    const totalNodes = currentGraph.nodes.length;
    const totalEdges = currentGraph.edges.length;

    const offset = Math.max(0, Number.isFinite(offsetNodes) ? offsetNodes! : 0);
    const limit =
      typeof limitNodes === 'number' &&
      Number.isFinite(limitNodes) &&
      limitNodes > 0
        ? Math.trunc(limitNodes)
        : undefined;

    let nodes = currentGraph.nodes;
    let edges = currentGraph.edges;

    if (limit !== undefined || offset > 0) {
      const start = offset;
      const end = limit !== undefined ? offset + limit : undefined;
      nodes = nodes.slice(start, end);
      const allowed = new Set(nodes.map((n) => n.name));
      edges = edges.filter(
        (edge) => allowed.has(edge.from) && allowed.has(edge.to),
      );
    }

    const hasMore = limit !== undefined ? offset + limit < totalNodes : false;
    const pageInfo: PageInfo = {
      totalNodes,
      totalEdges,
      offset,
      limit,
      hasMore,
      nextOffset: hasMore ? offset + (limit ?? 0) : undefined,
    };

    return {
      nodes,
      edges,
      appliedFilters: resolvedFilters.map((filter) => filter.key),
      pageInfo,
    };
  }
}
