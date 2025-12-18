import { HttpException } from '@nestjs/common';

export interface UseCaseResult<TData> {
  success: boolean;
  data?: TData;
  /**
   * Human-readable error message.
   *
   * NOTE: do not return `Error` objects from API controllers since JSON
   * serialization will drop most useful fields (e.g. message/stack).
   */
  error?: string;
}

export abstract class BaseUseCase<Input = void, Output = void> {
  execute(input?: Input): UseCaseResult<Output> {
    try {
      const result = this.executeUseCase(input);
      return this.success(result);
    } catch (error) {
      return this.failure(this.normalizeErrorMessage(error));
    }
  }

  protected abstract executeUseCase(input?: Input): Output;

  protected success<TData>(data: TData): UseCaseResult<TData> {
    return {
      success: true,
      data,
    };
  }

  protected failure(error: string): UseCaseResult<Output> {
    return {
      success: false,
      error,
    };
  }

  private normalizeErrorMessage(error: unknown): string {
    const fallback = 'Unknown error occurred';

    // Prefer extracting Nest's HTTP exception payload message, since
    // `exception.message` can be generic (e.g. "Bad Request Exception").
    if (error instanceof HttpException) {
      const response = error.getResponse();
      if (typeof response === 'string' && response.trim()) return response;

      if (response && typeof response === 'object') {
        const maybeMessage = (response as { message?: unknown }).message;
        if (typeof maybeMessage === 'string' && maybeMessage.trim()) {
          return maybeMessage;
        }
        if (
          Array.isArray(maybeMessage) &&
          maybeMessage.every((m) => typeof m === 'string')
        ) {
          const joined = maybeMessage.join(', ').trim();
          if (joined) return joined;
        }
      }

      if (typeof error.message === 'string' && error.message.trim()) {
        return error.message;
      }

      return fallback;
    }

    if (error instanceof Error) {
      if (typeof error.message === 'string' && error.message.trim()) {
        return error.message;
      }
      return fallback;
    }

    return fallback;
  }
}
