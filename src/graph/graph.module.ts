import { Module } from '@nestjs/common';
import { FilterRegistry } from './filters/filter-registry.service';
import { GraphRouteFilter } from './filters/graph-filter.interface';
import { PublicStartFilter } from './filters/public-start.filter';
import { SinkEndFilter } from './filters/sink-end.filter';
import { VulnerableRouteFilter } from './filters/vulnerable-route.filter';
import { GraphController } from './graph.controller';
import { GraphRepository } from './graph.repository';
import { GraphService } from './graph.service';
import { ListFiltersUseCase } from './use-cases/list-filters.use-case';
import { QueryGraphUseCase } from './use-cases/query-graph.use-case';

const FILTER_CLASSES = [
  PublicStartFilter,
  SinkEndFilter,
  VulnerableRouteFilter,
] as const;

@Module({
  controllers: [GraphController],
  providers: [
    GraphRepository,
    GraphService,
    QueryGraphUseCase,
    ListFiltersUseCase,
    ...FILTER_CLASSES,
    {
      provide: 'GRAPH_ROUTE_FILTERS',
      useFactory: (...filters: GraphRouteFilter[]) => filters,
      inject: [...FILTER_CLASSES],
    },
    {
      provide: FilterRegistry,
      useFactory: (filters: GraphRouteFilter[]) => new FilterRegistry(filters),
      inject: ['GRAPH_ROUTE_FILTERS'],
    },
  ],
  exports: [GraphService, QueryGraphUseCase, ListFiltersUseCase],
})
export class GraphModule {}
