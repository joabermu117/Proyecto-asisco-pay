// src/middlewares/error.middleware.ts
import type { Request, Response, NextFunction, ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, NotFoundError } from '../utils/errors.js';
import { createErrorResponse } from '../dtos/common.dto.js';
import { Prisma } from '../generated/prisma/client.js';

/**
 * Global centralized error handling middleware.
 * Formats errors according to RFC 7807 structured JSON envelope.
 */
export const errorHandler: ErrorRequestHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // 1. Handled Domain AppError (ValidationError, NotFoundError, UnauthorizedError, etc.)
  if (err instanceof AppError) {
    res.status(err.statusCode).json(
      createErrorResponse(err.code, err.message, err.details)
    );
    return;
  }

  // 2. Express JSON Parser SyntaxError (Malformed JSON body)
  if (err instanceof SyntaxError && 'status' in err && (err as { status?: unknown }).status === 400) {
    res.status(400).json(
      createErrorResponse('BAD_REQUEST', 'Malformed JSON payload in request body')
    );
    return;
  }

  // 2b. Express JSON Parser / Body-Parser Payload Too Large (HTTP 413)
  if (
    err &&
    typeof err === 'object' &&
    (('type' in err && (err as { type?: unknown }).type === 'entity.too.large') ||
      ('status' in err && (err as { status?: unknown }).status === 413) ||
      ('statusCode' in err && (err as { statusCode?: unknown }).statusCode === 413))
  ) {
    res.status(413).json(
      createErrorResponse('PAYLOAD_TOO_LARGE', 'Request payload exceeds allowed limit')
    );
    return;
  }

  // 3. Prisma Known Request Errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002': {
        const target = Array.isArray(err.meta?.['target'])
          ? (err.meta['target'] as string[]).join(', ')
          : 'field';
        res.status(409).json(
          createErrorResponse(
            'CONFLICT',
            `Unique constraint violation on field: ${target}`,
            [{ message: `A record with this ${target} already exists` }]
          )
        );
        return;
      }
      case 'P2025': {
        const cause = typeof err.meta?.['cause'] === 'string'
          ? (err.meta['cause'] as string)
          : 'Requested record was not found';
        res.status(404).json(
          createErrorResponse('NOT_FOUND', cause)
        );
        return;
      }
      case 'P2003': {
        res.status(400).json(
          createErrorResponse(
            'BAD_REQUEST',
            'Foreign key constraint failed on related entity',
            [{ message: 'Referenced parent or dependent record does not exist' }]
          )
        );
        return;
      }
      default: {
        res.status(400).json(
          createErrorResponse('BAD_REQUEST', `Database request failed with code ${err.code}`)
        );
        return;
      }
    }
  }

  // 4. Prisma Query Validation Error
  if (err instanceof Prisma.PrismaClientValidationError) {
    res.status(400).json(
      createErrorResponse('VALIDATION_ERROR', 'Database query validation failed')
    );
    return;
  }

  // 5. Unhandled / Unexpected Server Error
  const isProduction = process.env['NODE_ENV'] === 'production';
  const errorMessage = err instanceof Error ? err.message : 'Unknown internal error';

  if (!isProduction) {
    console.error('[UnhandledException]', err);
  }

  res.status(500).json(
    createErrorResponse(
      'INTERNAL_SERVER_ERROR',
      isProduction ? 'Internal server error' : errorMessage
    )
  );
};

/**
 * Fallback middleware for unmapped routes.
 * Throws a standard NotFoundError so it passes through the RFC 7807 errorHandler.
 */
export const notFoundHandler: RequestHandler = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl || req.path} not found`));
};
