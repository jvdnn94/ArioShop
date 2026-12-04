import { prisma } from '../lib/prisma';

export class CategoryVisibilityError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'CategoryVisibilityError';
    this.statusCode = statusCode;
  }
}

export async function ensureCategoryIsVisible(
  categoryId: string,
): Promise<void> {
  let currentCategoryId: string | null = categoryId;

  while (currentCategoryId !== null) {
    const category: {
      id: string;
      isActive: boolean;
      parentId: string | null;
    } | null = await prisma.category.findUnique({
      where: {
        id: currentCategoryId,
      },
      select: {
        id: true,
        isActive: true,
        parentId: true,
      },
    });

    if (!category || !category.isActive) {
      throw new CategoryVisibilityError(
        'Category is not available',
        404,
      );
    }

    currentCategoryId = category.parentId;
  }
}


export async function getCategoryDescendantIds(
  categoryId: string,
): Promise<string[]> {
  const category = await prisma.category.findUnique({
    where: {
      id: categoryId,
    },
    select: {
      id: true,
      isActive: true,
    },
  });

  if (!category || !category.isActive) {
    throw new CategoryVisibilityError(
      "Category is not available",
      404,
    );
  }

  const categoryIds: string[] = [category.id];
  let currentLevelIds: string[] = [category.id];

  while (currentLevelIds.length > 0) {
    const children = await prisma.category.findMany({
      where: {
        parentId: {
          in: currentLevelIds,
        },
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    currentLevelIds = children.map((child) => child.id);
    categoryIds.push(...currentLevelIds);
  }

  return categoryIds;
}
