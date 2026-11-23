
import { prisma } from '../lib/prisma';
import type { CreateAddressInput, UpdateAddressInput } from '../validators/address.validator';


export async function getUserAddresses(userId: string) {
  return prisma.address.findMany({
    where: {
      userId,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
}

export async function createUserAddress(
  userId: string,
  data: CreateAddressInput,
) {
  return prisma.$transaction(
  async (tx) => {
    const addressCount = await tx.address.count({
      where: { userId },
    });

    const shouldBeDefault = data.isDefault || addressCount === 0;

    if (shouldBeDefault) {
      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }

    return tx.address.create({
      data: {
        ...data,
        userId,
        isDefault: shouldBeDefault,
      },
    });
  },
  {
    maxWait: 10_000,
    timeout: 15_000,
  },
);
}



export async function updateUserAddress(
  userId: string,
  addressId: string,
  data: UpdateAddressInput,
) {
  return prisma.$transaction(
    async (tx) => {
      const existingAddress = await tx.address.findFirst({
        where: {
          id: addressId,
          userId,
        },
      });

      if (!existingAddress) {
        return null;
      }

      let shouldBeDefault =
        data.isDefault === true ||
        (data.isDefault === undefined && existingAddress.isDefault);

      // کاربر قصد دارد آدرس پیش‌فرض فعلی را غیرفعال کند.
      if (existingAddress.isDefault && data.isDefault === false) {
        const nextAddress = await tx.address.findFirst({
          where: {
            userId,
            id: { not: addressId },
          },
          orderBy: {
            createdAt: 'asc',
          },
        });

        if (nextAddress) {
          await tx.address.update({
            where: {
              id: nextAddress.id,
            },
            data: {
              isDefault: true,
            },
          });

          shouldBeDefault = false;
        } else {
          // تنها آدرس کاربر است؛ پیش‌فرض بودن آن حفظ می‌شود.
          shouldBeDefault = true;
        }
      }

      // اگر این آدرس قرار است پیش‌فرض شود،
      // پیش‌فرض بودن سایر آدرس‌ها حذف می‌شود.
      if (shouldBeDefault) {
        await tx.address.updateMany({
          where: {
            userId,
            isDefault: true,
            id: {
              not: addressId,
            },
          },
          data: {
            isDefault: false,
          },
        });
      }

      return tx.address.update({
        where: {
          id: addressId,
        },
        data: {
          ...data,
          isDefault: shouldBeDefault,
        },
      });
    },
    {
      maxWait: 10_000,
      timeout: 15_000,
    },
  );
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
      where: {
        id: addressId,
        userId
      },
    });

    if (address.isDefault) {
      const nextAddress = await tx.address.findFirst({
        where: {
          userId,

        },
        orderBy: {
          createdAt: 'asc',
        },
      });

      if (nextAddress) {
        await tx.address.update({
          where: {
            id: nextAddress.id,
          },
          data: {
            isDefault: true,
          },
        });
      }
    }

    return address;
  });
}
