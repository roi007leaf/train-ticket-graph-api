import { BadRequestException, Injectable } from '@nestjs/common';
import { GraphRouteFilter } from './graph-filter.interface';

@Injectable()
export class FilterRegistry {
  private readonly byKey: Map<string, GraphRouteFilter>;

  constructor(filters: GraphRouteFilter[]) {
    this.byKey = new Map(filters.map((filter) => [filter.key, filter]));

    const uniqueKeys = new Set<string>();
    for (const filter of filters) {
      if (uniqueKeys.has(filter.key)) {
        throw new Error(`Duplicate filter key detected: ${filter.key}`);
      }
      uniqueKeys.add(filter.key);
    }
  }

  list(): Array<{ key: string; description: string }> {
    return [...this.byKey.values()].map((filter) => ({
      key: filter.key,
      description: filter.description,
    }));
  }

  resolve(keys: string[]): GraphRouteFilter[] {
    const resolvedFilters: GraphRouteFilter[] = [];
    for (const key of keys) {
      const filter = this.byKey.get(key);
      if (!filter) {
        throw new BadRequestException(
          `Unknown filter: ${key}. Available filters: ${[...this.byKey.keys()].join(', ')}`,
        );
      }
      resolvedFilters.push(filter);
    }
    return resolvedFilters;
  }
}
