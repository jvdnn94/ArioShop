
import type { Request, Response, NextFunction } from 'express';
import {
  getUserProfile,
  updateUserProfile,
} from '../services/user.service';
import { Prisma } from '../generated/prisma/client';
import type { UpdateUserProfileInput } from '../validators/user.validator';

export async function getMe(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        message: 'Authentication required',
      });
      return;
    }

    const user = await getUserProfile(userId);

    if (!user) {
      res.status(404).json({
        message: 'User not found',
      });
      return;
    }

    res.status(200).json({
      message: 'Profile retrieved successfully',
      user,
    });
  } catch (error: unknown) {
    next(error);
  }
}


export async function updateMe(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        message: 'Authentication required',
      });
      return;
    }

    const data = req.body as UpdateUserProfileInput;

    const user = await updateUserProfile(userId, data);

    res.status(200).json({
      message: 'Profile updated successfully',
      user,
    });
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      res.status(409).json({
        message: 'Email or phone number is already in use',
      });
      return;
    }

    next(error);
  }
}

