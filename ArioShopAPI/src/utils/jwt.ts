
import jwt from 'jsonwebtoken';

export interface AccessTokenPayload {
  userId: string;
}

const ACCESS_TOKEN_TTL = '15m';

export function verifyAccessToken(
  token: string,
): AccessTokenPayload {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  const decoded = jwt.verify(token, secret, {
    algorithms: ['HS256'],
  });

  if (
    typeof decoded === 'string' ||
    typeof decoded.userId !== 'string' ||
    decoded.userId.length === 0
  ) {
    throw new jwt.JsonWebTokenError(
      'Invalid access token payload',
    );
  }

  return {
    userId: decoded.userId,
  };
}

export function generateAccessToken(userId: string): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.sign(
    { userId },
    secret,
    {
      algorithm: 'HS256',
      expiresIn: ACCESS_TOKEN_TTL,
    },
  );
}
