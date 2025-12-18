import { NodeKind } from '../graph.constants';
import { NormalizedGraph } from '../graph.types';
import { VulnerableRouteFilter } from './vulnerable-route.filter';

describe('VulnerableRouteFilter', () => {
  let filter: VulnerableRouteFilter;

  const createMockGraph = (
    overrides?: Partial<NormalizedGraph>,
  ): NormalizedGraph => ({
    nodes: [
      {
        name: 'vulnerable-service',
        kind: NodeKind.SERVICE,
        vulnerabilities: [
          {
            file: 'app.ts',
            severity: 'high',
            message: 'SQL Injection',
          },
        ],
      },
      { name: 'upstream-service', kind: NodeKind.SERVICE },
      { name: 'downstream-service', kind: NodeKind.SERVICE },
      { name: 'isolated-service', kind: NodeKind.SERVICE },
    ],
    edges: [
      { from: 'upstream-service', to: 'vulnerable-service' },
      { from: 'vulnerable-service', to: 'downstream-service' },
    ],
    nodeByName: new Map([
      [
        'vulnerable-service',
        {
          name: 'vulnerable-service',
          kind: NodeKind.SERVICE,
          vulnerabilities: [
            {
              file: 'app.ts',
              severity: 'high',
              message: 'SQL Injection',
            },
          ],
        },
      ],
      [
        'upstream-service',
        { name: 'upstream-service', kind: NodeKind.SERVICE },
      ],
      [
        'downstream-service',
        { name: 'downstream-service', kind: NodeKind.SERVICE },
      ],
      [
        'isolated-service',
        { name: 'isolated-service', kind: NodeKind.SERVICE },
      ],
    ]),
    outgoing: new Map([
      ['upstream-service', new Set(['vulnerable-service'])],
      ['vulnerable-service', new Set(['downstream-service'])],
      ['downstream-service', new Set()],
      ['isolated-service', new Set()],
    ]),
    incoming: new Map([
      ['upstream-service', new Set()],
      ['vulnerable-service', new Set(['upstream-service'])],
      ['downstream-service', new Set(['vulnerable-service'])],
      ['isolated-service', new Set()],
    ]),
    ...overrides,
  });

  beforeEach(() => {
    filter = new VulnerableRouteFilter();
  });

  describe('metadata', () => {
    it('should have correct key', () => {
      expect(filter.key).toBe('vulnerable-route');
    });

    it('should have a description', () => {
      expect(filter.description).toBeTruthy();
      expect(filter.description).toContain('vulnerability');
    });
  });

  describe('apply', () => {
    it('should include vulnerable nodes', () => {
      const graph = createMockGraph();
      const result = filter.apply(graph);

      expect(result.nodes.map((n) => n.name)).toContain('vulnerable-service');
    });

    it('should include ancestors of vulnerable nodes', () => {
      const graph = createMockGraph();
      const result = filter.apply(graph);

      const nodeNames = result.nodes.map((n) => n.name);
      expect(nodeNames).toContain('upstream-service');
    });

    it('should include descendants of vulnerable nodes', () => {
      const graph = createMockGraph();
      const result = filter.apply(graph);

      const nodeNames = result.nodes.map((n) => n.name);
      expect(nodeNames).toContain('downstream-service');
    });

    it('should exclude isolated nodes without vulnerability path', () => {
      const graph = createMockGraph();
      const result = filter.apply(graph);

      expect(result.nodes.map((n) => n.name)).not.toContain('isolated-service');
    });

    it('should handle multiple vulnerable nodes', () => {
      const graph = createMockGraph({
        nodes: [
          {
            name: 'vuln-1',
            kind: NodeKind.SERVICE,
            vulnerabilities: [
              {
                file: 'test.ts',
                severity: 'critical',
                message: 'Critical flaw',
              },
            ],
          },
          {
            name: 'vuln-2',
            kind: NodeKind.SERVICE,
            vulnerabilities: [
              {
                file: 'test.ts',
                severity: 'low',
                message: 'Minor issue',
              },
            ],
          },
          { name: 'upstream', kind: NodeKind.SERVICE },
          { name: 'downstream', kind: NodeKind.SERVICE },
        ],
        edges: [
          { from: 'upstream', to: 'vuln-1' },
          { from: 'vuln-1', to: 'vuln-2' },
          { from: 'vuln-2', to: 'downstream' },
        ],
        outgoing: new Map([
          ['upstream', new Set(['vuln-1'])],
          ['vuln-1', new Set(['vuln-2'])],
          ['vuln-2', new Set(['downstream'])],
          ['downstream', new Set()],
        ]),
        incoming: new Map([
          ['upstream', new Set()],
          ['vuln-1', new Set(['upstream'])],
          ['vuln-2', new Set(['vuln-1'])],
          ['downstream', new Set(['vuln-2'])],
        ]),
      });

      const result = filter.apply(graph);
      const nodeNames = result.nodes.map((n) => n.name);

      expect(nodeNames).toContain('vuln-1');
      expect(nodeNames).toContain('vuln-2');
      expect(nodeNames).toContain('upstream');
      expect(nodeNames).toContain('downstream');
    });

    it('should handle vulnerabilities with empty array', () => {
      const graph = createMockGraph({
        nodes: [
          { name: 'safe-service', kind: NodeKind.SERVICE, vulnerabilities: [] },
        ],
        edges: [],
        outgoing: new Map([['safe-service', new Set()]]),
        incoming: new Map([['safe-service', new Set()]]),
      });

      const result = filter.apply(graph);
      expect(result.nodes).toEqual([]);
    });

    it('should handle nodes without vulnerabilities property', () => {
      const graph = createMockGraph({
        nodes: [
          { name: 'service-a', kind: NodeKind.SERVICE },
          { name: 'service-b', kind: NodeKind.SERVICE },
        ],
        edges: [],
        outgoing: new Map([
          ['service-a', new Set()],
          ['service-b', new Set()],
        ]),
        incoming: new Map([
          ['service-a', new Set()],
          ['service-b', new Set()],
        ]),
      });

      const result = filter.apply(graph);
      expect(result.nodes).toEqual([]);
    });

    it('should include all edges between included nodes', () => {
      const graph = createMockGraph();
      const result = filter.apply(graph);

      expect(result.edges.length).toBeGreaterThan(0);
      expect(result.edges).toContainEqual({
        from: 'upstream-service',
        to: 'vulnerable-service',
      });
      expect(result.edges).toContainEqual({
        from: 'vulnerable-service',
        to: 'downstream-service',
      });
    });

    it('should exclude edges not between included nodes', () => {
      const graph = createMockGraph({
        nodes: [
          {
            name: 'vulnerable',
            kind: NodeKind.SERVICE,
            vulnerabilities: [
              {
                file: 'test.ts',
                severity: 'high',
                message: 'Bug',
              },
            ],
          },
          { name: 'upstream', kind: NodeKind.SERVICE },
          { name: 'isolated', kind: NodeKind.SERVICE },
        ],
        edges: [
          { from: 'upstream', to: 'vulnerable' },
          { from: 'isolated', to: 'isolated' },
        ],
        outgoing: new Map([
          ['upstream', new Set(['vulnerable'])],
          ['vulnerable', new Set()],
          ['isolated', new Set(['isolated'])],
        ]),
        incoming: new Map([
          ['upstream', new Set()],
          ['vulnerable', new Set(['upstream'])],
          ['isolated', new Set(['isolated'])],
        ]),
      });

      const result = filter.apply(graph);
      const edgeCount = result.edges.filter((e) => e.to === 'isolated').length;

      expect(edgeCount).toBe(0);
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

    it('should handle deeply nested vulnerability paths', () => {
      const graph = createMockGraph({
        nodes: [
          { name: 'a', kind: NodeKind.SERVICE },
          { name: 'b', kind: NodeKind.SERVICE },
          { name: 'c', kind: NodeKind.SERVICE },
          {
            name: 'd',
            kind: NodeKind.SERVICE,
            vulnerabilities: [
              {
                file: 'test.ts',
                severity: 'critical',
                message: 'Bug',
              },
            ],
          },
          { name: 'e', kind: NodeKind.SERVICE },
          { name: 'f', kind: NodeKind.SERVICE },
        ],
        edges: [
          { from: 'a', to: 'b' },
          { from: 'b', to: 'c' },
          { from: 'c', to: 'd' },
          { from: 'd', to: 'e' },
          { from: 'e', to: 'f' },
        ],
        outgoing: new Map([
          ['a', new Set(['b'])],
          ['b', new Set(['c'])],
          ['c', new Set(['d'])],
          ['d', new Set(['e'])],
          ['e', new Set(['f'])],
          ['f', new Set()],
        ]),
        incoming: new Map([
          ['a', new Set()],
          ['b', new Set(['a'])],
          ['c', new Set(['b'])],
          ['d', new Set(['c'])],
          ['e', new Set(['d'])],
          ['f', new Set(['e'])],
        ]),
      });

      const result = filter.apply(graph);
      const nodeNames = result.nodes.map((n) => n.name);

      expect(nodeNames).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    });
  });
});
