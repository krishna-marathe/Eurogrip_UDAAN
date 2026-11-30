import { ForbiddenException, Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

@Injectable()
export class OriginCsrfMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction): void {
    if (!MUTATING_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }

    const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);

    const origin = req.headers.origin;
    if (origin) {
      if (!allowedOrigins.includes(origin)) {
        throw new ForbiddenException('CSRF check failed: disallowed origin');
      }
      next();
      return;
    }

    const referer = req.headers.referer;
    if (referer) {
      try {
        const refOrigin = new URL(referer).origin;
        if (!allowedOrigins.includes(refOrigin)) {
          throw new ForbiddenException('CSRF check failed: disallowed referer');
        }
      } catch (err) {
        if (err instanceof ForbiddenException) throw err;
        throw new ForbiddenException('CSRF check failed: invalid referer');
      }
    }

    next();
  }
}
