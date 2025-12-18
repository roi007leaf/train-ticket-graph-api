## Backslash Home Exercise — Train Ticket Graph API

Loads the Train Ticket microservices dependency graph JSON (`train-ticket-be (1).json`) and exposes a small REST API that returns a **client-renderable graph** (`nodes` + `edges`).

On top of that, the API supports **route-based filtering** via an extensible filter engine (filters are applied sequentially).

## Planned solution (decisions & assumptions)

- **Route result = reachability-based subgraph**, not full path enumeration (avoids path explosion while staying renderable).
- **Filters compose by intersection**: applied in order, each filter shrinks the graph produced by the previous one.
- **Sink definition**: any node with `kind: "rds"` **or** a known SQL engine in `metadata.engine` is treated as a sink.
- **Vulnerability coverage**: a route is “vulnerable” if it touches any node with `vulnerabilities[]`; we include ancestors + descendants of those nodes.
- **Static graph input**: graph JSON is loaded at startup; updates require a restart (or setting `GRAPH_PATH` to a different file).
- **Consistent API shape**: all use cases return `{ success, data?, error? }`, with `error` as a string for predictable JSON responses.

## Quickstart

### Prerequisites

- Node.js (18+ recommended)
- npm

### Install

```bash
npm install
```

### Configure

The app loads env vars from `.env`.

- `PORT` (default: `3000`)
- `GRAPH_PATH` (optional) — path to the graph JSON. If relative, it’s resolved from the current working directory.

Graph lookup behavior when `GRAPH_PATH` is not set:

1. `../train-ticket-be (1).json`
2. `./train-ticket-be (1).json`

### Run

```bash
# dev (watch)
npm run start:dev

# prod
npm run build
npm run start:prod
```

Once running: <http://localhost:3000>

## API

### `GET /`

Simple index response with endpoints + example URLs.

### `GET /graph`

Returns the graph, optionally filtered.

**Query params**

- `filters` — comma-separated list of filter keys.
- `limitNodes` — optional positive integer to cap the number of nodes returned (edges are pruned to the remaining nodes). Applied **after** all filters.
- `offsetNodes` — optional non-negative integer to page through the filtered nodes.

**Response**

```json
{
  "nodes": [{ "name": "frontend", "kind": "service", "publicExposed": true }],
  "edges": [{ "from": "frontend", "to": "admin-basic-info-service" }],
  "appliedFilters": ["public-start", "sink-end"],
  "pageInfo": {
    "totalNodes": 46,
    "totalEdges": 98,
    "offset": 0,
    "limit": 20,
    "hasMore": true,
    "nextOffset": 20
  }
}
```

**Examples**

- Public-to-sink routes: `GET /graph?filters=public-start,sink-end`
- Any route that touches a vulnerable node: `GET /graph?filters=vulnerable-route`
- Limit nodes after filtering: `GET /graph?filters=public-start&limitNodes=20`
- Paginate: `GET /graph?filters=vulnerable-route&limitNodes=10&offsetNodes=10`

### `GET /graph/filters`

Lists available filters.

```json
{
  "filters": [
    {
      "key": "public-start",
      "description": "Routes that start in a public service (publicExposed=true)."
    }
  ]
}
```

Tip: treat `/graph/filters` as the source of truth for filter keys.

## Filters implemented

- `public-start`
  - Keeps routes that start in services where `publicExposed=true`.
  - Implementation: forward reachability from all public nodes.

- `sink-end`
  - Keeps routes that end in a sink node.
  - Sink definition: `kind: "rds"` or a known SQL engine in `metadata.engine`.
  - Implementation: reverse reachability from sink nodes.

- `vulnerable-route`
  - Keeps routes that include at least one node with `vulnerabilities[]`.
  - Implementation: union of (ancestors of vulnerable nodes) + (descendants of vulnerable nodes).

## Adding a new filter

1. Create a class implementing `GraphRouteFilter` (see `src/graph/filters/graph-filter.interface.ts`).
2. Add it to `FILTER_CLASSES` in `src/graph/graph.module.ts`.

Because filters are pure `apply(graph) -> graph`, they’re easy to test and compose.

## Development

### Useful scripts

- `npm test`
- `npm run lint`
- `npm run start:dev`

## Architecture (high level)

The codebase follows a **use-case driven architecture** with clear layer separation:

- **Controller Layer** (`*.controller.ts`) — HTTP layer, delegates to use cases
- **Use Case Layer** (`use-cases/*.use-case.ts`) — business logic + orchestration
- **Service Layer** (`*.service.ts`) — domain operations
- **Repository Layer** (`*.repository.ts`) — graph loading + normalization
- **Filter Layer** (`filters/*`) — extensible filters

📖 See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for diagrams, request flow, and testing strategies.

## Project structure

```
src/graph/
├── use-cases/              # Business logic orchestration
│   ├── base.use-case.ts
│   ├── query-graph.use-case.ts
│   └── list-filters.use-case.ts
├── filters/                # Extensible filter implementations
│   ├── graph-filter.interface.ts
│   ├── filter-registry.service.ts
│   ├── public-start.filter.ts
│   ├── sink-end.filter.ts
│   └── vulnerable-route.filter.ts
├── dto/                    # Request/response DTOs
├── graph.controller.ts
├── graph.service.ts
├── graph.repository.ts
└── graph.module.ts
```

## Troubleshooting

- **"Graph JSON not found"**
  - Ensure `train-ticket-be (1).json` exists either:
    - one folder above the API project, or
    - inside the API project folder
  - Or set `GRAPH_PATH` in `.env` to an absolute path.

- **Port already in use**
  - Set `PORT` in `.env` to a different value.

## What could be improved

- **Filter composition options**: support union (OR) mode alongside the current intersection (AND) mode.
- **Better error responses**: return HTTP status codes with problem+json payloads, while keeping the `{ success, data, error }` shape for clients that prefer it.
- **Pagination (future DB-friendly)**:
  - Add deterministic ordering before slicing (e.g., by node name/id).
  - Enforce a max `limitNodes` to protect the service (e.g., 100–500).
  - Consider cursor/keyset pagination (primary for DB-backed data), while keeping offset/limit for debugging.
  - Make counts optional; default to `hasMore` via the “limit+1” trick to avoid heavy `COUNT(*)` on hot paths.
- **Hot-reload graph data**: allow reloading the graph file at runtime without restarting the app.
- **More filters**: e.g., depth-limited traversal, service-kind allowlists, or path-length bounds.
