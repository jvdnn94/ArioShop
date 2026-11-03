
import { prisma } from '../lib/prisma';
import type { UpdateUserProfileInput } from '../validators/user.validator';

export async function getUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    return null;
  }

  return user;
}


export async function updateUserProfile(
  userId: string,
  data: UpdateUserProfileInput,
) {
  return prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      ...data,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

