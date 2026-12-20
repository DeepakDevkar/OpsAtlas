import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';
import { User } from '../models/User.js';

export const AUTH_COOKIE = 'opsatlas_session';
export const SESSION_MAX_AGE = 8 * 60 * 60 * 1000;

function getSigningKey() {
  const { jwtSecret } = getEnv();
  if (typeof jwtSecret !== 'string' || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters');
  }
  return jwtSecret;
}

export function setAuthCookie(response, userId) {
  const { nodeEnv } = getEnv();
  response.cookie(
    AUTH_COOKIE,
    jwt.sign({ sub: userId.toString() }, getSigningKey(), { expiresIn: '8h' }),
    {
      httpOnly: true,
      secure: nodeEnv === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: SESSION_MAX_AGE,
    },
  );
}

export function clearAuthCookie(response) {
  const { nodeEnv } = getEnv();
  response.clearCookie(AUTH_COOKIE, {
    httpOnly: true,
    secure: nodeEnv === 'production',
    sameSite: 'strict',
    path: '/',
  });
}

export async function requireAuth(request, _response, next) {
  try {
    const token = request.cookies?.[AUTH_COOKIE];
    if (!token) {
      return next(Object.assign(new Error('Authentication required'), { statusCode: 401 }));
    }

    const payload = jwt.verify(token, getSigningKey());
    const user = await User.findOne({ _id: payload.sub, status: 'active' }).select(
      'displayName email',
    );

    if (!user) {
      return next(Object.assign(new Error('Authentication required'), { statusCode: 401 }));
    }

    request.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(Object.assign(new Error('Authentication required'), { statusCode: 401 }));
    }
    next(error);
  }
}
