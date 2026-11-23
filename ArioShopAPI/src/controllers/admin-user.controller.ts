import type { Request, Response, NextFunction } from "express";

import {
  getUsers,
  getUserById,
  updateUserRole,
  updateUserStatus,
  AdminUserServiceError,
} from "../services/admin-user.service";

import type {
  GetUsersQuery,
  UpdateUserRoleInput,
  UpdateUserStatusInput,
} from "../validators/admin-user.validator";

// Get all users
export async function getAllUsers(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = res.locals.validatedQuery as GetUsersQuery;

    const result = await getUsers(query);

    res.status(200).json({
      message: "Users retrieved successfully",
      ...result,
    });
  } catch (error: unknown) {
    next(error);
  }
}

// Get user by ID
export async function getUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = Array.isArray(req.params.userId)
      ? req.params.userId[0]
      : req.params.userId;

    const user = await getUserById(userId);

    res.status(200).json({
      message: "User retrieved successfully",
      user,
    });
  } catch (error: unknown) {
    next(error);
  }
}

// Update user role
export async function changeUserRole(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const actorUserId = req.user?.id;

    if (!actorUserId) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const targetUserId = Array.isArray(req.params.userId)
      ? req.params.userId[0]
      : req.params.userId;
    const data = req.body as UpdateUserRoleInput;

    const user = await updateUserRole(targetUserId, actorUserId, data);

    res.status(200).json({
      message: "User role updated successfully",
      user,
    });
  } catch (error: unknown) {
    next(error);
  }
}

// Update user status
export async function changeUserStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const actorUserId = req.user?.id;

    if (!actorUserId) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const targetUserId = Array.isArray(req.params.userId)
      ? req.params.userId[0]
      : req.params.userId;
    const data = req.body as UpdateUserStatusInput;

    const user = await updateUserStatus(targetUserId, actorUserId, data);

    res.status(200).json({
      message: "User status updated successfully",
      user,
    });
  } catch (error: unknown) {
    next(error);
  }
}
