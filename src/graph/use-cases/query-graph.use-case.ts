import { Injectable } from '@nestjs/common';
import { GraphService } from '../graph.service';
import { GraphQueryInput, GraphResponse } from '../graph.types';
import { BaseUseCase } from './base.use-case';

@Injectable()
export class QueryGraphUseCase extends BaseUseCase<
  GraphQueryInput | undefined,
  GraphResponse
> {
  constructor(private readonly graphService: GraphService) {
    super();
  }

  protected executeUseCase(input?: GraphQueryInput): GraphResponse {
    return this.graphService.query(
      input?.filters,
      input?.limitNodes,
      input?.offsetNodes,
    );
  }
}
