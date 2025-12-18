import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FilterRegistry } from './filters/filter-registry.service';
import { GraphRouteFilter } from './filters/graph-filter.interface';
import { NodeKind } from './graph.constants';
import { GraphRepository } from './graph.repository';
import { GraphService } from './graph.service';
import { NormalizedGraph } from './graph.types';

describe('GraphService', () => {
  let service: GraphService;
  let getSnapshotMock: jest.Mock;
  let listMock: jest.Mock;
  let resolveMock: jest.Mock;
  let applyMock: jest.Mock;

  const mockGraph: NormalizedGraph = {
    nodes: [
      {
        name: 'service-a',
        kind: NodeKind.SERVICE,
        publicExposed: true,
        vulnerabilities: [],
      },
      { name: 'service-b', kind: NodeKind.SERVICE, publicExposed: false },
      { name: 'db', kind: NodeKind.RDS },
    ],
    edges: [
      { from: 'service-a', to: 'service-b' },
      { from: 'service-b', to: 'db' },
    ],
    nodeByName: new Map(),
    outgoing: new Map(),
    incoming: new Map(),
  };

  const mockFilter: GraphRouteFilter = {
    key: 'test-filter',
    description: 'Test filter',
    apply: jest.fn().mockReturnValue(mockGraph),
  };

  beforeEach(async () => {
    getSnapshotMock = jest.fn(function (this: void): NormalizedGraph {
      return mockGraph;
    });

    listMock = jest.fn(function (
      this: void,
    ): Array<{ key: string; description: string }> {
      return [{ key: 'test-filter', description: 'Test filter' }];
    });

    resolveMock = jest.fn(function (this: void): GraphRouteFilter[] {
      return [mockFilter];
    });

    applyMock = jest.fn().mockReturnValue(mockGraph);
    mockFilter.apply = applyMock;

    // Reset all mocks for this test
    getSnapshotMock.mockClear();
    listMock.mockClear();
    resolveMock.mockClear();
    applyMock.mockClear();

    const mockRepository = {
      getSnapshot: getSnapshotMock,
    } as unknown as GraphRepository;

    const mockRegistry = {
      list: listMock,
      resolve: resolveMock,
    } as unknown as FilterRegistry;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GraphService,
        {
          provide: GraphRepository,
          useValue: mockRepository,
        },
        {
          provide: FilterRegistry,
          useValue: mockRegistry,
        },
      ],
    }).compile();

    service = module.get<GraphService>(GraphService);
  });

  describe('query', () => {
    it('should return graph with no filters applied', () => {
      resolveMock.mockReturnValue([]);

      const result = service.query();

      expect(getSnapshotMock).toHaveBeenCalled();
      expect(resolveMock).toHaveBeenCalledWith([]);
      expect(result).toHaveProperty('nodes');
      expect(result).toHaveProperty('edges');
      expect(result.appliedFilters).toEqual([]);
    });

    it('should apply single filter', () => {
      resolveMock.mockReturnValue([mockFilter]);

      const result = service.query(['test-filter']);

      expect(resolveMock).toHaveBeenCalledWith(['test-filter']);
      expect(applyMock).toHaveBeenCalledWith(mockGraph);
      expect(result.appliedFilters).toEqual(['test-filter']);
    });

    it('should apply multiple filters sequentially', () => {
      const filter1 = { ...mockFilter, key: 'filter-1' };
      const filter2 = { ...mockFilter, key: 'filter-2' };
      const filteredGraph = {
        ...mockGraph,
        nodes: mockGraph.nodes.slice(0, 2),
      };

      const filter1Apply = jest.fn().mockReturnValue(filteredGraph);
      const filter2Apply = jest.fn().mockReturnValue(filteredGraph);
      filter1.apply = filter1Apply;
      filter2.apply = filter2Apply;

      resolveMock.mockReturnValue([filter1, filter2]);

      const result = service.query(['filter-1', 'filter-2']);

      expect(filter1Apply).toHaveBeenCalledWith(mockGraph);
      expect(filter2Apply).toHaveBeenCalledWith(filteredGraph);
      expect(result.appliedFilters).toEqual(['filter-1', 'filter-2']);
    });

    it('should handle comma-separated filter string', () => {
      resolveMock.mockReturnValue([mockFilter]);

      service.query('test-filter');

      expect(resolveMock).toHaveBeenCalledWith(['test-filter']);
    });

    it('should handle comma-separated filter string with spaces', () => {
      const filter1 = { ...mockFilter, key: 'filter-1' };
      const filter2 = { ...mockFilter, key: 'filter-2' };
      resolveMock.mockReturnValue([filter1, filter2]);

      service.query('filter-1 , filter-2');

      expect(resolveMock).toHaveBeenCalledWith(['filter-1', 'filter-2']);
    });

    it('should filter out empty strings from filter list', () => {
      resolveMock.mockReturnValue([]);

      service.query('filter-1,,filter-2,');

      expect(resolveMock).toHaveBeenCalledWith(['filter-1', 'filter-2']);
    });

    it('should return GraphResponse with correct structure', () => {
      const result = service.query();

      expect(result).toHaveProperty('nodes');
      expect(result).toHaveProperty('edges');
      expect(result).toHaveProperty('appliedFilters');
      expect(Array.isArray(result.nodes)).toBe(true);
      expect(Array.isArray(result.edges)).toBe(true);
      expect(Array.isArray(result.appliedFilters)).toBe(true);
      expect(result.pageInfo).toMatchObject({
        totalNodes: expect.any(Number) as number,
        totalEdges: expect.any(Number) as number,
        offset: expect.any(Number) as number,
      });
    });

    it('should throw error when FilterRegistry throws', () => {
      resolveMock.mockImplementation(() => {
        throw new BadRequestException('Invalid filter');
      });

      expect(() => service.query(['invalid'])).toThrow(BadRequestException);
    });

    it('should limit nodes and prune edges when limitNodes is provided', () => {
      resolveMock.mockReturnValue([]);

      const result = service.query([], 1);

      expect(result.nodes).toHaveLength(1);
      // With only the first node allowed, no edges should remain because they reference filtered-out nodes.
      expect(result.edges.length).toBe(0);
      expect(result.pageInfo?.hasMore).toBe(true);
      expect(result.pageInfo?.nextOffset).toBe(1);
    });

    it('should apply offsetNodes when provided', () => {
      resolveMock.mockReturnValue([]);

      const result = service.query([], 1, 2);

      expect(result.nodes).toHaveLength(1);
      expect(result.nodes[0].name).toBe(mockGraph.nodes[2].name);
      expect(result.pageInfo?.offset).toBe(2);
      expect(result.pageInfo?.hasMore).toBe(false);
    });
  });

  describe('listFilters', () => {
    it('should return list of filters from registry', () => {
      const filters = [
        { key: 'filter-1', description: 'First filter' },
        { key: 'filter-2', description: 'Second filter' },
      ];
      listMock.mockReturnValue(filters);

      const result = service.listFilters();

      expect(listMock).toHaveBeenCalled();
      expect(result).toEqual(filters);
    });

    it('should return empty array when no filters registered', () => {
      listMock.mockReturnValue([]);

      const result = service.listFilters();

      expect(result).toEqual([]);
    });

    it('should return filters with key and description properties', () => {
      const filters = [
        { key: 'public-start', description: 'Routes starting from public' },
      ];
      listMock.mockReturnValue(filters);

      const result = service.listFilters();

      expect(result[0]).toHaveProperty('key');
      expect(result[0]).toHaveProperty('description');
    });
  });
});
