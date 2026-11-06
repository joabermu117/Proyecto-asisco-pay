// src/utils/errors.ts

export interface ErrorDetail {
  field?: string | undefined;
  message: string;
}

export type ValidationErrorDetail = ErrorDetail;

/**
 * Base Application Error
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;
  public readonly details?: ErrorDetail[] | undefined;

  constructor(
    message: string,
    statusCode = 500,
    code = 'INTERNAL_SERVER_ERROR',
    details?: ErrorDetail[] | undefined
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    if (details && details.length > 0) {
      this.details = details;
    }

    // Maintain clean V8 stack trace in Node.js
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * HTTP 404: Entity or Route Not Found
 */
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details?: ErrorDetail[] | undefined) {
    super(message, 404, 'NOT_FOUND', details);
  }
}

/**
 * HTTP 400: Input DTO or Business Validation Failed
 */
export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details: ErrorDetail[] = []) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

/**
 * HTTP 400: Malformed Request / Invalid Domain State
 */
export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: ErrorDetail[] | undefined) {
    super(message, 400, 'BAD_REQUEST', details);
  }
}

/**
 * HTTP 401: Unauthorized / Forged Gateway Signature
 */
export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized', details?: ErrorDetail[] | undefined) {
    super(message, 401, 'UNAUTHORIZED', details);
  }
}

/**
 * HTTP 409: Duplicate Key / Concurrent Modification Conflict
 */
export class ConflictError extends AppError {
  constructor(message = 'Conflict with current resource state', details?: ErrorDetail[] | undefined) {
    super(message, 409, 'CONFLICT', details);
  }
}

/**
 * HTTP 403: Forbidden / Access Denied
 */
export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden', details?: ErrorDetail[] | undefined) {
    super(message, 403, 'FORBIDDEN', details);
  }
}

