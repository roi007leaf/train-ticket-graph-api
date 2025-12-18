import { NodeKind } from '../graph.constants';
import { NormalizedGraph } from '../graph.types';
import { PublicStartFilter } from './public-start.filter';

describe('PublicStartFilter', () => {
  let filter: PublicStartFilter;

  const createMockGraph = (
    overrides?: Partial<NormalizedGraph>,
  ): NormalizedGraph => ({
    nodes: [
      { name: 'public-service', kind: NodeKind.SERVICE, publicExposed: true },
      { name: 'private-service', kind: NodeKind.SERVICE, publicExposed: false },
      { name: 'another-service', kind: NodeKind.SERVICE },
      { name: 'database', kind: NodeKind.RDS },
    ],
    edges: [
      { from: 'public-service', to: 'private-service' },
      { from: 'private-service', to: 'another-service' },
      { from: 'another-service', to: 'database' },
    ],
    nodeByName: new Map([
      [
        'public-service',
        { name: 'public-service', kind: NodeKind.SERVICE, publicExposed: true },
      ],
      [
        'private-service',
        {
          name: 'private-service',
          kind: NodeKind.SERVICE,
          publicExposed: false,
        },
      ],
      ['another-service', { name: 'another-service', kind: NodeKind.SERVICE }],
      ['database', { name: 'database', kind: NodeKind.RDS }],
    ]),
    outgoing: new Map([
      ['public-service', new Set(['private-service'])],
      ['private-service', new Set(['another-service'])],
      ['another-service', new Set(['database'])],
      ['database', new Set()],
    ]),
    incoming: new Map([
      ['public-service', new Set()],
      ['private-service', new Set(['public-service'])],
      ['another-service', new Set(['private-service'])],
      ['database', new Set(['another-service'])],
    ]),
    ...overrides,
  });

  beforeEach(() => {
    filter = new PublicStartFilter();
  });

  describe('metadata', () => {
    it('should have correct key', () => {
      expect(filter.key).toBe('public-start');
    });

    it('should have a description', () => {
      expect(filter.description).toBeTruthy();
      expect(filter.description).toContain('public');
    });
  });

  describe('apply', () => {
    it('should include public services and all reachable nodes', () => {
      const graph = createMockGraph();
      const result = filter.apply(graph);

      expect(result.nodes.map((n) => n.name)).toContain('public-service');
      expect(result.nodes.map((n) => n.name)).toContain('private-service');
      expect(result.nodes.map((n) => n.name)).toContain('another-service');
      expect(result.nodes.map((n) => n.name)).toContain('database');
    });

    it('should exclude private services and non-reachable nodes', () => {
      const graph = createMockGraph({
        nodes: [
          {
            name: 'public-service',
            kind: NodeKind.SERVICE,
            publicExposed: true,
          },
          {
            name: 'private-service',
            kind: NodeKind.SERVICE,
            publicExposed: false,
          },
          {
            name: 'isolated-service',
            kind: NodeKind.SERVICE,
            publicExposed: false,
          },
        ],
        edges: [{ from: 'public-service', to: 'private-service' }],
        outgoing: new Map([
          ['public-service', new Set(['private-service'])],
          ['private-service', new Set()],
          ['isolated-service', new Set()],
        ]),
        incoming: new Map([
          ['public-service', new Set()],
          ['private-service', new Set(['public-service'])],
          ['isolated-service', new Set()],
        ]),
      });

      const result = filter.apply(graph);
      const nodeNames = result.nodes.map((n) => n.name);

      expect(nodeNames).toContain('public-service');
      expect(nodeNames).toContain('private-service');
      expect(nodeNames).not.toContain('isolated-service');
    });

    it('should include edges between included nodes', () => {
      const graph = createMockGraph();
      const result = filter.apply(graph);

      expect(result.edges.length).toBeGreaterThan(0);
      expect(result.edges).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            from: 'public-service',
            to: 'private-service',
          }),
        ]),
      );
    });

    it('should exclude edges involving non-included nodes', () => {
      const graph = createMockGraph({
        nodes: [
          {
            name: 'public-service',
            kind: NodeKind.SERVICE,
            publicExposed: true,
          },
          {
            name: 'outside-service',
            kind: NodeKind.SERVICE,
            publicExposed: false,
          },
        ],
        edges: [],
        outgoing: new Map([
          ['public-service', new Set()],
          ['outside-service', new Set()],
        ]),
        incoming: new Map([
          ['public-service', new Set()],
          ['outside-service', new Set()],
        ]),
      });

      const result = filter.apply(graph);

      expect(result.nodes.map((n) => n.name)).not.toContain('outside-service');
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

    it('should handle graph with no public services', () => {
      const graph = createMockGraph({
        nodes: [
          {
            name: 'private-service',
            kind: NodeKind.SERVICE,
            publicExposed: false,
          },
          { name: 'another-service', kind: NodeKind.SERVICE },
        ],
        edges: [{ from: 'private-service', to: 'another-service' }],
        nodeByName: new Map([
          [
            'private-service',
            {
              name: 'private-service',
              kind: NodeKind.SERVICE,
              publicExposed: false,
            },
          ],
          [
            'another-service',
            { name: 'another-service', kind: NodeKind.SERVICE },
          ],
        ]),
        outgoing: new Map([
          ['private-service', new Set(['another-service'])],
          ['another-service', new Set()],
        ]),
        incoming: new Map([
          ['private-service', new Set()],
          ['another-service', new Set(['private-service'])],
        ]),
      });

      const result = filter.apply(graph);

      expect(result.nodes).toEqual([]);
      expect(result.edges).toEqual([]);
    });

    it('should handle single public service with no outgoing edges', () => {
      const graph = createMockGraph({
        nodes: [
          {
            name: 'public-service',
            kind: NodeKind.SERVICE,
            publicExposed: true,
          },
        ],
        edges: [],
        nodeByName: new Map([
          [
            'public-service',
            {
              name: 'public-service',
              kind: NodeKind.SERVICE,
              publicExposed: true,
            },
          ],
        ]),
        outgoing: new Map([['public-service', new Set()]]),
        incoming: new Map([['public-service', new Set()]]),
      });

      const result = filter.apply(graph);

      expect(result.nodes.map((n) => n.name)).toEqual(['public-service']);
      expect(result.edges).toEqual([]);
    });
  });
});
