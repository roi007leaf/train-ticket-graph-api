import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getIndex() {
    return {
      service: 'train-ticket-graph-api',
      message: this.appService.getHello(),
      endpoints: {
        graph: '/graph',
        filters: '/graph/filters',
      },
      examples: {
        publicToSink: '/graph?filters=public-start,sink-end',
        vulnerableRoutes: '/graph?filters=vulnerable-route',
      },
    };
  }
}
