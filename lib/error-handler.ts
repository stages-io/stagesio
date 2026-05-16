// lib/error-handler.ts - Centralized error handling and logging

export interface ErrorLog {
  timestamp: string;
  level: 'error' | 'warn' | 'info';
  message: string;
  stack?: string;
  context?: Record<string, unknown>;
  userId?: string;
  requestId?: string;
  endpoint?: string;
  userAgent?: string;
  ip?: string;
}

// Error logging function
export function logError(
  error: Error | string,
  context?: Record<string, unknown>,
  level: 'error' | 'warn' | 'info' = 'error'
): void {
  const errorLog: ErrorLog = {
    timestamp: new Date().toISOString(),
    level,
    message: typeof error === 'string' ? error : error.message,
    stack: typeof error === 'object' && error.stack ? error.stack : undefined,
    context,
  };

  // In production, you would send this to your logging service (e.g., Sentry, LogRocket, etc.)
  if (process.env.NODE_ENV === 'production') {
    // TODO: Integrate with your preferred logging service
    console.error('Production Error:', JSON.stringify(errorLog, null, 2));
  } else {
    console.error('Development Error:', errorLog);
  }
}

// API error response helper
export function createErrorResponse(
  message: string,
  statusCode: number = 500,
  details?: unknown
) {
  const errorId = `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  logError(message, { errorId, statusCode, details });
  
  return {
    error: message,
    errorId,
    statusCode,
    ...(details ? { details } : {}),
    timestamp: new Date().toISOString()
  };
}

// Database error handler
export function handleDatabaseError(error: unknown, operation: string): never {
  const errorMessage = `Database ${operation} failed`;
  const err = error as { code?: string; message?: string };

  if (err.code === 'permission-denied') {
    logError(errorMessage, { operation, code: err.code }, 'warn');
    throw new Error('Database permission denied');
  }

  if (err.code === 'unavailable') {
    logError(errorMessage, { operation, code: err.code }, 'warn');
    throw new Error('Database temporarily unavailable');
  }

  if (err.code === 'deadline-exceeded') {
    logError(errorMessage, { operation, code: err.code }, 'warn');
    throw new Error('Database operation timeout');
  }

  logError(errorMessage, { operation, error: err.message });
  throw new Error('Database operation failed');
}

// API error handler
export function handleApiError(error: unknown, endpoint: string, request?: Request): never {
  const errorMessage = `API ${endpoint} failed`;
  const err = error as { message?: string };
  const context: Record<string, unknown> = {
    endpoint,
    error: err.message,
  };
  
  if (request) {
    context.userAgent = request.headers.get('user-agent');
    context.method = request.method;
    context.url = request.url;
  }
  
  logError(errorMessage, context);
  throw new Error(`API operation failed: ${err.message}`);
}

// Validation error handler
export function handleValidationError(errors: string[], field?: string): never {
  const errorMessage = field 
    ? `Validation failed for ${field}` 
    : 'Validation failed';
    
  logError(errorMessage, { errors, field }, 'warn');
  throw new Error(`Validation failed: ${errors.join(', ')}`);
}

// Rate limit error handler
export function handleRateLimitError(clientId: string, endpoint: string): never {
  const errorMessage = `Rate limit exceeded for ${clientId} on ${endpoint}`;
  logError(errorMessage, { clientId, endpoint }, 'warn');
  throw new Error('Rate limit exceeded');
}

// External API error handler
export function handleExternalApiError(
  service: string,
  error: unknown,
  url?: string
): never {
  const errorMessage = `External API ${service} failed`;
  const err = error as { message?: string; status?: number };
  const context: Record<string, unknown> = {
    service,
    error: err.message,
    status: err.status,
  };

  if (url) {
    context.url = url;
  }

  logError(errorMessage, context, 'warn');
  throw new Error(`External service ${service} failed: ${err.message}`);
}

// Async error wrapper for API routes
export function withErrorHandling<T extends unknown[], R>(
  handler: (...args: T) => Promise<R>,
  endpoint: string
) {
  return async (...args: T): Promise<R> => {
    try {
      return await handler(...args);
    } catch (error) {
      handleApiError(error, endpoint);
      throw error; // This will never be reached due to handleApiError throwing
    }
  };
}

// Performance monitoring
export function measurePerformance<T>(
  operation: string,
  fn: () => Promise<T>
): Promise<T> {
  const startTime = Date.now();
  
  return fn().then(
    (result) => {
      const duration = Date.now() - startTime;
      if (duration > 1000) { // Log slow operations
        logError(`Slow operation: ${operation}`, { duration }, 'warn');
      }
      return result;
    },
    (error: unknown) => {
      const duration = Date.now() - startTime;
      const err = error as { message?: string };
      logError(`Failed operation: ${operation}`, { duration, error: err.message });
      throw error;
    }
  );
}

