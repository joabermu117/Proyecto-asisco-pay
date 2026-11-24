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
      createErrorResponse(
        'BAD_REQUEST',
        'Los datos enviados no tienen un formato válido. Por favor verifica e intenta nuevamente.'
      )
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
      createErrorResponse(
        'PAYLOAD_TOO_LARGE',
        'El archivo o contenido enviado supera el tamaño máximo permitido.'
      )
    );
    return;
  }

  // 3. Prisma Known Request Errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P1000':
      case 'P1001':
      case 'P1002':
      case 'P1008':
      case 'P1017': {
        res.status(503).json(
          createErrorResponse(
            'SERVICE_UNAVAILABLE',
            'No se pudo conectar temporalmente con el servicio. Intenta nuevamente en unos segundos.'
          )
        );
        return;
      }
      case 'P2002': {
        res.status(409).json(
          createErrorResponse(
            'CONFLICT',
            'Ya existe un registro con estos datos.'
          )
        );
        return;
      }
      case 'P2025': {
        res.status(404).json(
          createErrorResponse('NOT_FOUND', 'No se encontró el registro solicitado.')
        );
        return;
      }
      case 'P2003': {
        res.status(400).json(
          createErrorResponse(
            'BAD_REQUEST',
            'No se pudo completar la operación porque hace referencia a información que no existe o ya fue eliminada.'
          )
        );
        return;
      }
      case 'P2000':
      case 'P2005':
      case 'P2006':
      case 'P2007':
      case 'P2011':
      case 'P2012': {
        res.status(400).json(
          createErrorResponse(
            'VALIDATION_ERROR',
            'Algunos datos enviados no son válidos o están incompletos. Por favor revísalos e intenta nuevamente.'
          )
        );
        return;
      }
      default: {
        res.status(400).json(
          createErrorResponse(
            'BAD_REQUEST',
            'No fue posible procesar tu solicitud. Por favor verifica los datos e intenta nuevamente.'
          )
        );
        return;
      }
    }
  }

  // 3b. Prisma Initialization / Connection Errors
  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientRustPanicError
  ) {
    console.error('[ServiceConnectionError]', err);
    res.status(503).json(
      createErrorResponse(
        'SERVICE_UNAVAILABLE',
        'No se pudo conectar temporalmente con el servicio. Intenta nuevamente en unos segundos.'
      )
    );
    return;
  }

  // 4. Prisma Query Validation Error
  if (err instanceof Prisma.PrismaClientValidationError) {
    res.status(400).json(
      createErrorResponse(
        'VALIDATION_ERROR',
        'Los datos enviados no son válidos. Por favor revísalos e intenta nuevamente.'
      )
    );
    return;
  }

  // 5. Unhandled / Unexpected Server Error
  console.error('[UnhandledException]', err);

  res.status(500).json(
    createErrorResponse(
      'INTERNAL_SERVER_ERROR',
      'Ocurrió un problema inesperado. Por favor intenta nuevamente.'
    )
  );
};

/**
 * Fallback middleware for unmapped routes.
 * Throws a standard NotFoundError so it passes through the RFC 7807 errorHandler.
 */
export const notFoundHandler: RequestHandler = (
  _req: Request,
  _res: Response,
  next: NextFunction
): void => {
  next(new NotFoundError('El recurso solicitado no existe.'));
};
