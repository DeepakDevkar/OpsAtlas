import { getEnv } from '../config/env.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function validateOrigin(request, _response, next) {
  if (SAFE_METHODS.has(request.method)) return next();

  const origin = request.get('origin');
  const referer = request.get('referer');
  if (!origin && !referer) return next();

  let requestOrigin = origin;
  if (!requestOrigin && referer) {
    try {
      requestOrigin = new URL(referer).origin;
    } catch {
      return next(Object.assign(new Error('Invalid request origin'), { statusCode: 403 }));
    }
  }

  if (requestOrigin !== getEnv().clientUrl) {
    return next(Object.assign(new Error('Request origin is not allowed'), { statusCode: 403 }));
  }
  next();
}
