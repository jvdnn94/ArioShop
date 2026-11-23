
import { prisma } from '../lib/prisma';
import type { Prisma, UserRole } from '../generated/prisma/client';
import type {
  GetUsersQuery,
  UpdateUserRoleInput,
  UpdateUserStatusInput,
} from '../validators/admin-user.validator';

export class AdminUserServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'AdminUserServiceError';
    this.statusCode = statusCode;
  }
}

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
  phone: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

// List users with pagination, search and status filter
export async function getUsers(query: GetUsersQuery) {
  const { page, limit, search, isActive } = query;

  const where: Prisma.UserWhereInput = {
    ...(isActive !== undefined ? { isActive } : {}),
    ...(search
      ? {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [users, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: userSelect,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// Get one user's details
export async function getUserById(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: userSelect,
  });

  if (!user) {
    throw new AdminUserServiceError('User not found', 404);
  }

  return user;
}

// Update a user's role
export async function updateUserRole(
  targetUserId: string,
  actorUserId: string,
  data: UpdateUserRoleInput,
) {
  if (targetUserId === actorUserId) {
    throw new AdminUserServiceError(
      'You cannot change your own role',
      403,
    );
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, role: true },
  });

  if (!targetUser) {
    throw new AdminUserServiceError('User not found', 404);
  }

  if (targetUser.role === 'SUPER_ADMIN') {
    throw new AdminUserServiceError(
      'The Super Admin account cannot be modified',
      403,
    );
  }

  const result = await prisma.user.updateMany({
    where: {
      id: targetUserId,
      role: { not: 'SUPER_ADMIN' },
    },
    data: { role: data.role as UserRole },
  });

  if (result.count === 0) {
    throw new AdminUserServiceError(
      'User role could not be updated',
      409,
    );
  }

  return getUserById(targetUserId);
}

// Activate or deactivate a user
export async function updateUserStatus(
  targetUserId: string,
  actorUserId: string,
  data: UpdateUserStatusInput,
) {
  if (targetUserId === actorUserId) {
    throw new AdminUserServiceError(
      'You cannot change your own account status',
      403,
    );
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, role: true },
  });

  if (!targetUser) {
    throw new AdminUserServiceError('User not found', 404);
  }

  if (targetUser.role === 'SUPER_ADMIN') {
    throw new AdminUserServiceError(
      'The Super Admin account cannot be modified',
      403,
    );
  }

  const result = await prisma.user.updateMany({
    where: {
      id: targetUserId,
      role: { not: 'SUPER_ADMIN' },
    },
    data: { isActive: data.isActive },
  });

  if (result.count === 0) {
    throw new AdminUserServiceError(
      'User status could not be updated',
      409,
    );
  }

  return getUserById(targetUserId);
}
