# Use-Case Architecture

## Overview

- Responses use a consistent shape `{ success, data?, error? }`, with `error` as a string (JSON-friendly).
- Graph responses can include pagination metadata (`pageInfo`) when `limitNodes` / `offsetNodes` are provided.
- Filters are applied sequentially (intersection/AND semantics).
  This project follows a **use-case driven clean architecture** pattern that provides clear separation of concerns and enables independent testing of business logic.

## Architecture Layers

```
┌─────────────────────────────────────────────────────────────┐
│                      HTTP Request                            │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
    - Extracts filters, limitNodes, offsetNodes from query params
┌─────────────────────────────────────────────────────────────┐
│                   CONTROLLER LAYER                           │
3. QueryGraphUseCase.execute({ filters: ['public-start'], limitNodes?, offsetNodes? })
│  • Handles HTTP concerns (request/response)                  │
│  • Validates input via DTOs                                  │
│  • Delegates to use cases                                    │
│  • Returns HTTP responses                                    │
4. GraphService.query(filters, limitNodes?, offsetNodes?)
│                                                              │
│  Example: GraphController                                    │
└───────────────────────────┬─────────────────────────────────┘
    - Applies optional pagination (offset/limit) after filtering
    - Computes `pageInfo` (total, offset, limit, hasMore, nextOffset)
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    USE CASE LAYER                            │
│  • Contains business logic orchestration                     │
│  • Framework-agnostic                                        │
│  • Testable with mocks                                       │
│  • Single responsibility per use case                        │
│                                                              │
│  Base Class: BaseUseCase                                     │
│  - Template method execute() handles errors                  │
│  - Extends must implement executeUseCase()                   │

│  - Wraps results in UseCaseResult<T>                         │

- Query params: `limitNodes` (positive int), `offsetNodes` (non-negative int).
- Ordering: current filtered node order; if backed by a DB later, enforce deterministic sorting (e.g., by name/id) for stable pages.
- Response adds `pageInfo`: `{ totalNodes, totalEdges, offset, limit, hasMore, nextOffset }`.
- `hasMore` is derived from offset/limit; `nextOffset` points to the next page start.
│                                                              │
│  Concrete Use Cases:                                         │
│  - QueryGraphUseCase                                         │
│  - ListFiltersUseCase                                        │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    SERVICE LAYER                             │
│  • Domain services                                           │
│  • Coordinates multiple repositories/filters                 │
│  • Can be reused by multiple use cases                       │
│                                                              │
│  Example: GraphService                                       │
│  - Coordinates FilterRegistry & GraphRepository              │
└─────────────┬───────────────────────────┬───────────────────┘
              │                           │
              ▼                           ▼
┌─────────────────────────┐   ┌─────────────────────────────┐
│   FILTER LAYER          │   │   REPOSITORY LAYER          │
│  • Extensible filters   │   │  • Data access              │
│  • Pure functions       │   │  • JSON loading             │
│  • Graph transformers   │   │  • Graph normalization      │
│                         │   │                             │
│  FilterRegistry         │   │  GraphRepository            │
│  PublicStartFilter      │   │                             │
│  SinkEndFilter          │   │                             │
│  VulnerableRouteFilter  │   │                             │
└─────────────────────────┘   └─────────────────────────────┘
```

## Request Flow Example

### GET /graph?filters=public-start

```
1. HTTP Request
   ↓
2. GraphController.getGraph()
   - Validates GraphQueryDto
   - Extracts filters from query params
   ↓
3. QueryGraphUseCase.execute(['public-start'])
   - Orchestrates the business logic
   - Calls GraphService
   ↓
4. GraphService.query(['public-start'])
   - Gets graph snapshot from repository
   - Resolves filters from registry
   - Applies filters sequentially
   ↓
5. GraphRepository.getSnapshot()
   - Returns normalized graph data
   ↓
6. FilterRegistry.resolve(['public-start'])
   - Returns filter instances
   ↓
7. PublicStartFilter.apply(graph)
   - Transforms graph
   - Returns filtered subgraph
   ↓
8. Response flows back up the stack
```

## Benefits of This Architecture

### 1. **Separation of Concerns**

- Controllers handle HTTP
- Use cases handle business logic
- Services handle domain operations
- Repositories handle data access

### 2. **Testability**

Each layer can be tested independently:

- **Use case tests**: Mock services (no HTTP, no DB)
- **Service tests**: Mock repositories and filters
- **Controller tests**: Mock use cases
- **E2E tests**: Full integration

### 3. **Flexibility**

- Swap implementations easily (e.g., different data sources)
- Add new use cases without modifying existing code
- Reuse services across multiple use cases

### 4. **Maintainability**

- Clear boundaries between layers
- Single Responsibility Principle
- Easy to locate and fix bugs

### 5. **Extensibility**

Adding a new feature:

1. Create a new use case class
2. Inject required services
3. Wire it in the controller
4. Update module providers

## Example: Adding a New Use Case

```typescript
// 1. Create use case
@Injectable()
export class ExportGraphUseCase {
  constructor(private readonly graphService: GraphService) {}

  execute(format: 'json' | 'csv'): string {
    const graph = this.graphService.query();
    return format === 'json'
      ? JSON.stringify(graph)
      : this.convertToCSV(graph);
  }
}

// 2. Add to controller
@Get('export')
export(@Query('format') format: string) {
  return this.exportGraphUseCase.execute(format);
}

// 3. Register in module
providers: [
  // ...
  ExportGraphUseCase,
]
```

## Testing Strategy

### Unit Tests (Use Cases)

```typescript
// Mock the service - test business logic only
const mockGraphService = {
  query: jest.fn().mockReturnValue(mockData),
};
```

### Integration Tests (E2E)

```typescript
// Full stack - test HTTP to data layer
request(app.getHttpServer()).get('/graph?filters=public-start').expect(200);
```

## Key Principles

1. **Dependency Inversion**: High-level modules (use cases) don't depend on low-level modules (repositories). Both depend on abstractions.

2. **Single Responsibility**: Each class has one reason to change.

3. **Open/Closed**: Open for extension (new use cases), closed for modification (existing code).

4. **Interface Segregation**: Clients depend only on the interfaces they use.

5. **Dependency Injection**: Dependencies are injected via constructor, managed by NestJS IoC container.
