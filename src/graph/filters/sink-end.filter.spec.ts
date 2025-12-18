import { NodeKind } from '../graph.constants';
import { NormalizedGraph } from '../graph.types';
import { SinkEndFilter } from './sink-end.filter';

describe('SinkEndFilter', () => {
  let filter: SinkEndFilter;

  const createMockGraph = (
    overrides?: Partial<NormalizedGraph>,
  ): NormalizedGraph => ({
    nodes: [
      { name: 'service-a', kind: NodeKind.SERVICE },
      { name: 'service-b', kind: NodeKind.SERVICE },
      { name: 'rds-db', kind: NodeKind.RDS },
      {
        name: 'postgres-db',
        kind: NodeKind.DATABASE,
        metadata: { engine: 'postgres' },
      },
    ],
    edges: [
      { from: 'service-a', to: 'service-b' },
      { from: 'service-b', to: 'rds-db' },
      { from: 'service-a', to: 'postgres-db' },
    ],
    nodeByName: new Map([
      ['service-a', { name: 'service-a', kind: NodeKind.SERVICE }],
      ['service-b', { name: 'service-b', kind: NodeKind.SERVICE }],
      ['rds-db', { name: 'rds-db', kind: NodeKind.RDS }],
      [
        'postgres-db',
        {
          name: 'postgres-db',
          kind: NodeKind.DATABASE,
          metadata: { engine: 'postgres' },
        },
      ],
    ]),
    outgoing: new Map([
      ['service-a', new Set(['service-b', 'postgres-db'])],
      ['service-b', new Set(['rds-db'])],
      ['rds-db', new Set()],
      ['postgres-db', new Set()],
    ]),
    incoming: new Map([
      ['service-a', new Set()],
      ['service-b', new Set(['service-a'])],
      ['rds-db', new Set(['service-b'])],
      ['postgres-db', new Set(['service-a'])],
    ]),
    ...overrides,
  });

  beforeEach(() => {
    filter = new SinkEndFilter();
  });

  describe('metadata', () => {
    it('should have correct key', () => {
      expect(filter.key).toBe('sink-end');
    });

    it('should have a description', () => {
      expect(filter.description).toBeTruthy();
      expect(filter.description).toContain('sink');
    });
  });

  describe('apply', () => {
    it('should include all nodes that lead to RDS databases', () => {
      const graph = createMockGraph();
      const result = filter.apply(graph);

      const nodeNames = result.nodes.map((n) => n.name);
      expect(nodeNames).toContain('service-a');
      expect(nodeNames).toContain('service-b');
      expect(nodeNames).toContain('rds-db');
    });

    it('should include all nodes that lead to SQL engine databases', () => {
      const graph = createMockGraph();
      const result = filter.apply(graph);

      const nodeNames = result.nodes.map((n) => n.name);
      expect(nodeNames).toContain('service-a');
      expect(nodeNames).toContain('postgres-db');
    });

    it('should detect postgres engine as sink', () => {
      const graph = createMockGraph({
        nodes: [
          { name: 'app', kind: NodeKind.SERVICE },
          {
            name: 'db',
            kind: NodeKind.DATABASE,
            metadata: { engine: 'postgres' },
          },
        ],
        edges: [{ from: 'app', to: 'db' }],
        outgoing: new Map([
          ['app', new Set(['db'])],
          ['db', new Set()],
        ]),
        incoming: new Map([
          ['app', new Set()],
          ['db', new Set(['app'])],
        ]),
      });

      const result = filter.apply(graph);
      expect(result.nodes.map((n) => n.name)).toContain('db');
    });

    it('should detect mysql engine as sink', () => {
      const graph = createMockGraph({
        nodes: [
          { name: 'app', kind: NodeKind.SERVICE },
          {
            name: 'db',
            kind: NodeKind.DATABASE,
            metadata: { engine: 'mysql' },
          },
        ],
        edges: [{ from: 'app', to: 'db' }],
        outgoing: new Map([
          ['app', new Set(['db'])],
          ['db', new Set()],
        ]),
        incoming: new Map([
          ['app', new Set()],
          ['db', new Set(['app'])],
        ]),
      });

      const result = filter.apply(graph);
      expect(result.nodes.map((n) => n.name)).toContain('db');
    });

    it('should handle engine names case-insensitively', () => {
      const graph = createMockGraph({
        nodes: [
          { name: 'app', kind: NodeKind.SERVICE },
          {
            name: 'db',
            kind: NodeKind.DATABASE,
            metadata: { engine: 'PostgreSQL' },
          },
        ],
        edges: [{ from: 'app', to: 'db' }],
        outgoing: new Map([
          ['app', new Set(['db'])],
          ['db', new Set()],
        ]),
        incoming: new Map([
          ['app', new Set()],
          ['db', new Set(['app'])],
        ]),
      });

      const result = filter.apply(graph);
      expect(result.nodes.map((n) => n.name)).toContain('db');
    });

    it('should exclude non-sink nodes', () => {
      const graph = createMockGraph({
        nodes: [
          { name: 'service-a', kind: NodeKind.SERVICE },
          { name: 'service-b', kind: NodeKind.SERVICE },
          { name: 'cache', kind: NodeKind.CACHE },
        ],
        edges: [
          { from: 'service-a', to: 'service-b' },
          { from: 'service-b', to: 'cache' },
        ],
        outgoing: new Map([
          ['service-a', new Set(['service-b'])],
          ['service-b', new Set(['cache'])],
          ['cache', new Set()],
        ]),
        incoming: new Map([
          ['service-a', new Set()],
          ['service-b', new Set(['service-a'])],
          ['cache', new Set(['service-b'])],
        ]),
      });

      const result = filter.apply(graph);
      expect(result.nodes).toEqual([]);
    });

    it('should include reverse reachability from sinks', () => {
      const graph = createMockGraph({
        nodes: [
          { name: 'api', kind: NodeKind.SERVICE },
          { name: 'middleware', kind: NodeKind.SERVICE },
          { name: 'db', kind: NodeKind.RDS },
        ],
        edges: [
          { from: 'api', to: 'middleware' },
          { from: 'middleware', to: 'db' },
        ],
        outgoing: new Map([
          ['api', new Set(['middleware'])],
          ['middleware', new Set(['db'])],
          ['db', new Set()],
        ]),
        incoming: new Map([
          ['api', new Set()],
          ['middleware', new Set(['api'])],
          ['db', new Set(['middleware'])],
        ]),
      });

      const result = filter.apply(graph);
      const nodeNames = result.nodes.map((n) => n.name);

      expect(nodeNames).toContain('api');
      expect(nodeNames).toContain('middleware');
      expect(nodeNames).toContain('db');
    });

    it('should handle empty graph', () => {
      const emptyGraph: NormalizedGraph = {
        nodes: [],
        edges: [],
        nodeByName: new Map(),
        outgoing: new Map(),
        incoming: new Map(),
      };

      const result = filter.apply(emptyGraph);

      expect(result.nodes).toEqual([]);
      expect(result.edges).toEqual([]);
    });

    it('should handle graph with no sinks', () => {
      const graph = createMockGraph({
        nodes: [
          { name: 'service-a', kind: NodeKind.SERVICE },
          { name: 'service-b', kind: NodeKind.SERVICE },
        ],
        edges: [{ from: 'service-a', to: 'service-b' }],
        outgoing: new Map([
          ['service-a', new Set(['service-b'])],
          ['service-b', new Set()],
        ]),
        incoming: new Map([
          ['service-a', new Set()],
          ['service-b', new Set(['service-a'])],
        ]),
      });

      const result = filter.apply(graph);
      expect(result.nodes).toEqual([]);
    });
  });
});
