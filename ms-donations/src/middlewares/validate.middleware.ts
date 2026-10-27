// src/middlewares/validate.middleware.ts
import type { Request, Response, NextFunction, RequestHandler } from 'express';

/**
 * Higher-order middleware to assert request body schema using pure assertion functions.
 */
export function validateBody<T>(assertFn: (input: unknown) => T): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.body = assertFn(req.body);
      next();
    } catch (err) {
      next(err);
    }
  };
}
