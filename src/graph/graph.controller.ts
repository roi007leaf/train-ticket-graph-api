import { Controller, Get, Query } from '@nestjs/common';
import { GraphQueryDto } from './dto/graph-query.dto';
import { ListFiltersUseCase } from './use-cases/list-filters.use-case';
import { QueryGraphUseCase } from './use-cases/query-graph.use-case';

@Controller('graph')
export class GraphController {
  constructor(
    private readonly queryGraphUseCase: QueryGraphUseCase,
    private readonly listFiltersUseCase: ListFiltersUseCase,
  ) {}

  @Get()
  getGraph(@Query() query: GraphQueryDto) {
    return this.queryGraphUseCase.execute({
      filters: query.filters,
      limitNodes: query.limitNodes,
      offsetNodes: query.offsetNodes,
    });
  }

  @Get('filters')
  getFilters() {
    return {
      filters: this.listFiltersUseCase.execute(),
    };
  }
}
