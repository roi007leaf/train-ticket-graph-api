import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { GraphService } from '../graph.service';
import { QueryGraphUseCase } from './query-graph.use-case';

describe('QueryGraphUseCase', () => {
  let useCase: QueryGraphUseCase;
  let graphService: GraphService;

  beforeEach(async () => {
    const mockGraphService = {
      query: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueryGraphUseCase,
        {
          provide: GraphService,
          useValue: mockGraphService,
        },
      ],
    }).compile();

    useCase = module.get<QueryGraphUseCase>(QueryGraphUseCase);
    graphService = module.get<GraphService>(GraphService);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('successful execution', () => {
    it('should delegate to GraphService.query()', () => {
      const mockResult = {
        nodes: [],
        edges: [],
        appliedFilters: ['public-start'],
      };
      const querySpy = jest
        .spyOn(graphService, 'query')
        .mockReturnValue(mockResult);

      const result = useCase.execute({ filters: ['public-start'] });

      expect(querySpy).toHaveBeenCalledWith(
        ['public-start'],
        undefined,
        undefined,
      );
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockResult);
    });

    it('should handle undefined filters', () => {
      const mockResult = {
        nodes: [],
        edges: [],
        appliedFilters: [],
      };
      const querySpy = jest
        .spyOn(graphService, 'query')
        .mockReturnValue(mockResult);

      const result = useCase.execute();

      expect(querySpy).toHaveBeenCalledWith(undefined, undefined, undefined);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockResult);
    });

    it('should handle filter string', () => {
      const mockResult = {
        nodes: [],
        edges: [],
        appliedFilters: ['public-start', 'sink-end'],
      };
      jest.spyOn(graphService, 'query').mockReturnValue(mockResult);

      const result = useCase.execute({ filters: 'public-start,sink-end' });

      expect(result.success).toBe(true);
      expect(result.data?.appliedFilters).toEqual(['public-start', 'sink-end']);
    });

    it('should pass limitNodes to GraphService', () => {
      const mockResult = {
        nodes: [],
        edges: [],
        appliedFilters: [],
      };
      const querySpy = jest
        .spyOn(graphService, 'query')
        .mockReturnValue(mockResult);

      const result = useCase.execute({
        filters: ['public-start'],
        limitNodes: 5,
      });

      expect(querySpy).toHaveBeenCalledWith(['public-start'], 5, undefined);
      expect(result.success).toBe(true);
    });

    it('should pass offsetNodes to GraphService', () => {
      const mockResult = {
        nodes: [],
        edges: [],
        appliedFilters: [],
      };
      const querySpy = jest
        .spyOn(graphService, 'query')
        .mockReturnValue(mockResult);

      const result = useCase.execute({
        filters: ['public-start'],
        offsetNodes: 10,
      });

      expect(querySpy).toHaveBeenCalledWith(['public-start'], undefined, 10);
      expect(result.success).toBe(true);
    });
  });

  describe('error handling', () => {
    it('should catch and wrap GraphService errors in UseCaseResult', () => {
      const errorMessage = 'Unknown filter: invalid-filter';
      jest.spyOn(graphService, 'query').mockImplementation(() => {
        throw new BadRequestException(errorMessage);
      });

      const result = useCase.execute({ filters: ['invalid-filter'] });

      expect(result.success).toBe(false);
      expect(result.error).toBe(errorMessage);
      expect(result.data).toBeUndefined();
    });

    it('should handle generic Error throws', () => {
      jest.spyOn(graphService, 'query').mockImplementation(() => {
        throw new Error('Service error');
      });

      const result = useCase.execute();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Service error');
    });

    it('should handle non-Error object throws', () => {
      jest.spyOn(graphService, 'query').mockImplementation(() => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw 'Unexpected error'; // non-Error object
      });

      const result = useCase.execute();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Unknown error occurred');
    });

    it('should return UseCaseResult even on error', () => {
      jest.spyOn(graphService, 'query').mockImplementation(() => {
        throw new Error('Failed');
      });

      const result = useCase.execute();

      expect(result).toHaveProperty('success', false);
      expect(result).toHaveProperty('error');
    });
  });

  describe('result structure', () => {
    it('should return UseCaseResult with success=true on success', () => {
      const mockResult = {
        nodes: [],
        edges: [],
        appliedFilters: [],
      };
      jest.spyOn(graphService, 'query').mockReturnValue(mockResult);

      const result = useCase.execute();

      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('data', mockResult);
    });

    it('should return UseCaseResult with success=false on error', () => {
      jest.spyOn(graphService, 'query').mockImplementation(() => {
        throw new Error('Test error');
      });

      const result = useCase.execute();

      expect(result).toHaveProperty('success', false);
      expect(result).toHaveProperty('error', 'Test error');
    });
  });
});
