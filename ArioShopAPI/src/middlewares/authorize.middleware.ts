import type { RequestHandler } from 'express';
import { UserRole } from '../generated/prisma/client';
import { prisma } from '../lib/prisma';

export function authorize(
  ...allowedRoles: UserRole[]
): RequestHandler {
  return async (req, res, next) => {
    try {
      // بررسی احراز هویت کاربر
      if (!req.user?.id) {
        res.status(401).json({
          message: 'Authentication is required',
        });
        return;
      }

      // دریافت نقش و وضعیت فعلی کاربر از دیتابیس
      const user = await prisma.user.findUnique({
        where: {
          id: req.user.id,
        },
        select: {
          role: true,
        },
      });

      // بررسی وجود کاربر
      if (!user) {
        res.status(401).json({
          message: 'User not found',
        });
        return;
      }


      // بررسی سطح دسترسی
      if (!allowedRoles.includes(user.role)) {
        res.status(403).json({
          message: 'You do not have permission to perform this action',
        });
        return;
      }

      next();
    } catch (error: unknown) {
      next(error);
    }
  };
}
