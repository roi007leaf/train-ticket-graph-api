import { Test, TestingModule } from '@nestjs/testing';
import { GraphService } from '../graph.service';
import { ListFiltersUseCase } from './list-filters.use-case';

describe('ListFiltersUseCase', () => {
  let useCase: ListFiltersUseCase;
  let graphService: GraphService;

  beforeEach(async () => {
    const mockGraphService = {
      listFilters: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListFiltersUseCase,
        {
          provide: GraphService,
          useValue: mockGraphService,
        },
      ],
    }).compile();

    useCase = module.get<ListFiltersUseCase>(ListFiltersUseCase);
    graphService = module.get<GraphService>(GraphService);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('successful execution', () => {
    it('should delegate to GraphService.listFilters()', () => {
      const mockFilters = [
        { key: 'public-start', description: 'Test filter' },
        { key: 'sink-end', description: 'Another filter' },
      ];
      const listFiltersSpy = jest
        .spyOn(graphService, 'listFilters')
        .mockReturnValue(mockFilters);

      const result = useCase.execute();

      expect(listFiltersSpy).toHaveBeenCalled();
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockFilters);
    });

    it('should return empty array when no filters exist', () => {
      jest.spyOn(graphService, 'listFilters').mockReturnValue([]);

      const result = useCase.execute();

      expect(result.success).toBe(true);
      expect(result.data).toEqual([]);
    });

    it('should handle multiple filters', () => {
      const mockFilters = [
        { key: 'filter-1', description: 'First' },
        { key: 'filter-2', description: 'Second' },
        { key: 'filter-3', description: 'Third' },
      ];
      jest.spyOn(graphService, 'listFilters').mockReturnValue(mockFilters);

      const result = useCase.execute();

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(3);
    });
  });

  describe('error handling', () => {
    it('should catch and wrap GraphService errors in UseCaseResult', () => {
      const errorMessage = 'Failed to load filters';
      jest.spyOn(graphService, 'listFilters').mockImplementation(() => {
        throw new Error(errorMessage);
      });

      const result = useCase.execute();

      expect(result.success).toBe(false);
      expect(result.error).toBe(errorMessage);
      expect(result.data).toBeUndefined();
    });

    it('should handle non-Error object throws', () => {
      jest.spyOn(graphService, 'listFilters').mockImplementation(() => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw 'Unexpected error'; // non-Error object
      });

      const result = useCase.execute();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Unknown error occurred');
    });

    it('should return UseCaseResult even on error', () => {
      jest.spyOn(graphService, 'listFilters').mockImplementation(() => {
        throw new Error('Service failure');
      });

      const result = useCase.execute();

      expect(result).toHaveProperty('success', false);
      expect(result).toHaveProperty('error');
    });
  });

  describe('result structure', () => {
    it('should return UseCaseResult with success=true on success', () => {
      const mockFilters = [{ key: 'public-start', description: 'Test' }];
      jest.spyOn(graphService, 'listFilters').mockReturnValue(mockFilters);

      const result = useCase.execute();

      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('data', mockFilters);
    });

    it('should return UseCaseResult with success=false on error', () => {
      jest.spyOn(graphService, 'listFilters').mockImplementation(() => {
        throw new Error('Test error');
      });

      const result = useCase.execute();

      expect(result).toHaveProperty('success', false);
      expect(result).toHaveProperty('error', 'Test error');
    });

    it('should maintain filter structure in result', () => {
      const mockFilters = [
        { key: 'public-start', description: 'Routes from public' },
      ];
      jest.spyOn(graphService, 'listFilters').mockReturnValue(mockFilters);

      const result = useCase.execute();

      expect(result.data?.[0]).toHaveProperty('key');
      expect(result.data?.[0]).toHaveProperty('description');
    });
  });
});
