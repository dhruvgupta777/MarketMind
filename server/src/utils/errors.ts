export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;
  public readonly details?: unknown;

  constructor(
    message: string,
    options: {
      statusCode?: number;
      code?: string;
      isOperational?: boolean;
      details?: unknown;
      cause?: unknown;
    } = {},
  ) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = new.target.name;
    this.statusCode = options.statusCode ?? 500;
    this.code = options.code ?? 'INTERNAL_ERROR';
    this.isOperational = options.isOperational ?? true;
    this.details = options.details;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      details,
    });
  }
}

export class MissingCredentialError extends AppError {
  public readonly credentialKey: string;

  constructor(credentialKey: string, serviceName: string) {
    super(
      `Missing required credential "${credentialKey}" for ${serviceName}. Configure it in your server environment (.env).`,
      {
        statusCode: 503,
        code: 'MISSING_CREDENTIAL',
        details: { credentialKey, serviceName },
      },
    );
    this.credentialKey = credentialKey;
  }
}

export class ExternalApiError extends AppError {
  public readonly provider: string;
  public readonly endpointId: string;
  public readonly upstreamStatus?: number;

  constructor(
    message: string,
    options: {
      provider: string;
      endpointId: string;
      statusCode?: number;
      upstreamStatus?: number;
      code?: string;
      details?: unknown;
      cause?: unknown;
    },
  ) {
    super(message, {
      statusCode: options.statusCode ?? 502,
      code: options.code ?? 'EXTERNAL_API_ERROR',
      details: options.details,
      cause: options.cause,
    });
    this.provider = options.provider;
    this.endpointId = options.endpointId;
    this.upstreamStatus = options.upstreamStatus;
  }
}

export class RateLimitError extends ExternalApiError {
  constructor(provider: string, endpointId: string, message = 'Upstream rate limit exceeded') {
    super(message, {
      provider,
      endpointId,
      statusCode: 429,
      upstreamStatus: 429,
      code: 'RATE_LIMIT_EXCEEDED',
    });
  }
}

export class TimeoutError extends ExternalApiError {
  constructor(provider: string, endpointId: string, timeoutMs: number) {
    super(`Request to ${provider} (${endpointId}) timed out after ${timeoutMs}ms`, {
      provider,
      endpointId,
      statusCode: 504,
      code: 'UPSTREAM_TIMEOUT',
      details: { timeoutMs },
    });
  }
}
