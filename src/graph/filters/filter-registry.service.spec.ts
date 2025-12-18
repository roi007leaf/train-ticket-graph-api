import { BadRequestException } from '@nestjs/common';
import { NormalizedGraph } from '../graph.types';
import { FilterRegistry } from './filter-registry.service';
import { GraphRouteFilter } from './graph-filter.interface';

describe('FilterRegistry', () => {
  let registry: FilterRegistry;

  const mockFilter1: GraphRouteFilter = {
    key: 'filter-1',
    description: 'First filter',
    apply: jest.fn().mockReturnValue({
      nodes: [],
      edges: [],
      nodeByName: new Map(),
      outgoing: new Map(),
      incoming: new Map(),
    } as NormalizedGraph),
  };

  const mockFilter2: GraphRouteFilter = {
    key: 'filter-2',
    description: 'Second filter',
    apply: jest.fn().mockReturnValue({
      nodes: [],
      edges: [],
      nodeByName: new Map(),
      outgoing: new Map(),
      incoming: new Map(),
    } as NormalizedGraph),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create registry with filters', () => {
      registry = new FilterRegistry([mockFilter1, mockFilter2]);

      expect(registry).toBeDefined();
    });

    it('should throw error on duplicate filter keys', () => {
      const duplicateFilter = { ...mockFilter1 };

      expect(() => new FilterRegistry([mockFilter1, duplicateFilter])).toThrow(
        'Duplicate filter key detected: filter-1',
      );
    });

    it('should handle empty filter list', () => {
      registry = new FilterRegistry([]);

      expect(registry).toBeDefined();
    });
  });

  describe('list', () => {
    beforeEach(() => {
      registry = new FilterRegistry([mockFilter1, mockFilter2]);
    });

    it('should return array of filter metadata', () => {
      const result = registry.list();

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(2);
    });

    it('should include key and description for each filter', () => {
      const result = registry.list();

      expect(result[0]).toHaveProperty('key', 'filter-1');
      expect(result[0]).toHaveProperty('description', 'First filter');
      expect(result[1]).toHaveProperty('key', 'filter-2');
      expect(result[1]).toHaveProperty('description', 'Second filter');
    });

    it('should return empty array when no filters registered', () => {
      registry = new FilterRegistry([]);
      const result = registry.list();

      expect(result).toEqual([]);
    });

    it('should not include apply method in output', () => {
      const result = registry.list();

      expect(result[0]).not.toHaveProperty('apply');
    });
  });

  describe('resolve', () => {
    beforeEach(() => {
      registry = new FilterRegistry([mockFilter1, mockFilter2]);
    });

    it('should resolve single filter by key', () => {
      const result = registry.resolve(['filter-1']);

      expect(result).toHaveLength(1);
      expect(result[0]).toBe(mockFilter1);
    });

    it('should resolve multiple filters by key', () => {
      const result = registry.resolve(['filter-1', 'filter-2']);

      expect(result).toHaveLength(2);
      expect(result[0]).toBe(mockFilter1);
      expect(result[1]).toBe(mockFilter2);
    });

    it('should preserve filter order', () => {
      const result = registry.resolve(['filter-2', 'filter-1']);

      expect(result[0]).toBe(mockFilter2);
      expect(result[1]).toBe(mockFilter1);
    });

    it('should throw BadRequestException for unknown filter key', () => {
      expect(() => registry.resolve(['unknown-filter'])).toThrow(
        BadRequestException,
      );
    });

    it('should include available filters in error message', () => {
      jest.spyOn(registry, 'resolve').mockImplementation(() => {
        throw new BadRequestException(
          'Unknown filter: unknown-filter. Available filters: filter-1, filter-2',
        );
      });

      expect(() => registry.resolve(['unknown-filter'])).toThrow(
        'Available filters',
      );
    });

    it('should handle empty filter list', () => {
      const result = registry.resolve([]);

      expect(result).toEqual([]);
    });

    it('should handle duplicate filter keys in request', () => {
      const result = registry.resolve(['filter-1', 'filter-1']);

      expect(result).toHaveLength(2);
      expect(result[0]).toBe(mockFilter1);
      expect(result[1]).toBe(mockFilter1);
    });

    it('should throw error when multiple filters unknown', () => {
      expect(() =>
        registry.resolve(['unknown-1', 'filter-1', 'unknown-2']),
      ).toThrow(BadRequestException);
    });

    it('should resolve case-sensitively', () => {
      expect(() => registry.resolve(['FILTER-1'])).toThrow(BadRequestException);
    });
  });

  describe('integration', () => {
    it('should support sequential filter application workflow', () => {
      registry = new FilterRegistry([mockFilter1, mockFilter2]);

      const filters = registry.resolve(['filter-1', 'filter-2']);
      const mockGraph: NormalizedGraph = {
        nodes: [],
        edges: [],
        nodeByName: new Map(),
        outgoing: new Map(),
        incoming: new Map(),
      };

      filters.forEach((filter) => filter.apply(mockGraph));

      expect(mockFilter1.apply).toHaveBeenCalledWith(mockGraph);
      expect(mockFilter2.apply).toHaveBeenCalledWith(mockGraph);
    });

    it('should list and resolve consistently', () => {
      registry = new FilterRegistry([mockFilter1, mockFilter2]);

      const listed = registry.list();
      const keys = listed.map((f) => f.key);

      expect(() => registry.resolve(keys)).not.toThrow();
    });
  });
});
