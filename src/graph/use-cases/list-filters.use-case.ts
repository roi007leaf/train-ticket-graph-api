import { Injectable } from '@nestjs/common';
import { GraphService } from '../graph.service';
import { BaseUseCase } from './base.use-case';

@Injectable()
export class ListFiltersUseCase extends BaseUseCase<
  void,
  Array<{ key: string; description: string }>
> {
  constructor(private readonly graphService: GraphService) {
    super();
  }

  protected executeUseCase(): Array<{ key: string; description: string }> {
    return this.graphService.listFilters();
  }
}
