
import { prisma } from "../lib/prisma";
import type {
  CreateAddressInput,
  UpdateAddressInput,
} from "../validators/address.validator";

export async function getUserAddresses(userId: string) {
  return prisma.address.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
}

export async function createUserAddress(
  userId: string,
  data: CreateAddressInput,
) {
  return prisma.$transaction(async (tx) => {
    const addressCount = await tx.address.count({
      where: { userId },
    });

    return tx.address.create({
      data: {
        ...data,
        userId,
        isDefault: addressCount === 0,
      },
    });
  });
}

export async function updateUserAddress(
  userId: string,
  addressId: string,
  data: UpdateAddressInput,
) {
  const existingAddress = await prisma.address.findFirst({
    where: {
      id: addressId,
      userId,
    },
    select: { id: true },
  });

  if (!existingAddress) {
    return null;
  }

  return prisma.address.update({
    where: { id: addressId },
    data,
  });
}

export async function deleteUserAddress(
  userId: string,
  addressId: string,
) {
  return prisma.$transaction(async (tx) => {
    const address = await tx.address.findFirst({
      where: {
        id: addressId,
        userId,
      },
    });

    if (!address) {
      return null;
    }

    await tx.address.delete({
      where: { id: addressId },
    });

    if (address.isDefault) {
      const nextAddress = await tx.address.findFirst({
        where: { userId },
        orderBy: { createdAt: "asc" },
      });

      if (nextAddress) {
        await tx.address.update({
          where: { id: nextAddress.id },
          data: { isDefault: true },
        });
      }
    }

    return address;
  });
}
