
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { verifyAccessToken } from '../utils/jwt';
import { prisma } from '../lib/prisma';

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({
      message: 'Authentication token is required',
    });
    return;
  }

  const token = authHeader.slice(7);

  if (!token) {
    res.status(401).json({
      message: 'Authentication token is required',
    });
    return;
  }

  try {
    const payload = verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: {
        id: payload.userId,
      },
      select: {
        id: true,
        isActive: true,
      },
    });

    if (!user) {
      res.status(401).json({
        message: 'User not found',
      });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        message: 'Your account is inactive',
      });
      return;
    }

    req.user = {
      id: user.id,
    };

    next();
  } catch (error: unknown) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        message: 'Invalid or expired authentication token',
      });
      return;
    }

    next(error);
  }
}
