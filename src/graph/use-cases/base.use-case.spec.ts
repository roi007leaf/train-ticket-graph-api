import { BaseUseCase } from './base.use-case';

class TestUseCase extends BaseUseCase<string, string> {
  protected executeUseCase(input?: string): string {
    if (!input) throw new Error('Input is required');
    return `Result: ${input}`;
  }
}

class ErrorThrowingUseCase extends BaseUseCase<void, void> {
  protected executeUseCase(): void {
    throw new Error('Test error message');
  }
}

class UnknownErrorUseCase extends BaseUseCase<void, void> {
  protected executeUseCase(): void {
    // eslint-disable-next-line @typescript-eslint/only-throw-error
    throw 'Unknown error';
  }
}

describe('BaseUseCase', () => {
  let useCase: TestUseCase;

  beforeEach(() => {
    useCase = new TestUseCase();
  });

  describe('execute', () => {
    it('should return success result when executeUseCase completes', () => {
      const result = useCase.execute('test');

      expect(result.success).toBe(true);
      expect(result.data).toBe('Result: test');
      expect(result.error).toBeUndefined();
    });

    it('should return failure result when executeUseCase throws an Error', () => {
      const result = useCase.execute(undefined);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Input is required');
      expect(result.data).toBeUndefined();
    });

    it('should return failure result with generic message for non-Error objects', () => {
      const unknownErrorUseCase = new UnknownErrorUseCase();
      const result = unknownErrorUseCase.execute();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Unknown error occurred');
      expect(result.data).toBeUndefined();
    });

    it('should wrap successful result in UseCaseResult', () => {
      const result = useCase.execute('hello');

      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('data');
    });

    it('should wrap error result in UseCaseResult', () => {
      const result = useCase.execute(undefined);

      expect(result).toHaveProperty('success', false);
      expect(result).toHaveProperty('error');
    });

    it('should handle multiple error types', () => {
      const errorThrowingUseCase = new ErrorThrowingUseCase();
      const result = errorThrowingUseCase.execute();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Test error message');
    });
  });

  describe('protected helpers', () => {
    it('success() should return result with success=true and data', () => {
      const result = useCase['success']('test data');

      expect(result.success).toBe(true);
      expect(result.data).toBe('test data');
      expect(result.error).toBeUndefined();
    });

    it('failure() should return result with success=false and error message', () => {
      const result = useCase['failure']('error message');

      expect(result.success).toBe(false);
      expect(result.error).toBe('error message');
      expect(result.data).toBeUndefined();
    });
  });
});
