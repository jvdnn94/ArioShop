import { prisma } from "../lib/prisma";
import { CategoryTreeNode } from "../types/types";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "../validators/category.validator";
import { ensureCategoryIsVisible } from '../utils/category.utils';

export class CategoryServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "CategoryServiceError";
    this.statusCode = statusCode;
  }
}

// بررسی اعتبار والد جدید و جلوگیری از ایجاد چرخه
async function validateParent(
  parentId: string,
  categoryId?: string,
): Promise<void> {
  let currentParentId: string | null = parentId;

  while (currentParentId !== null) {
    // جلوگیری از انتخاب خود دسته یا یکی از زیرمجموعه‌های آن
    if (categoryId && currentParentId === categoryId) {
      throw new CategoryServiceError(
        "A category cannot be moved inside itself or its descendants",
        400,
      );
    }

    const parent: {
      id: string;
      isActive: boolean;
      parentId: string | null;
    } | null = await prisma.category.findUnique({
      where: { id: currentParentId },
      select: {
        id: true,
        isActive: true,
        parentId: true,
      },
    });

    if (!parent) {
      throw new CategoryServiceError("Parent category not found", 404);
    }

    if (!parent.isActive) {
      throw new CategoryServiceError(
        "Cannot use an inactive category as a parent",
        400,
      );
    }

    currentParentId = parent.parentId;
  }
}

// ایجاد دسته‌بندی
export async function createCategory(data: CreateCategoryInput) {
  const existingCategory = await prisma.category.findUnique({
    where: { slug: data.slug },
  });

  if (existingCategory) {
    throw new CategoryServiceError(
      "A category with this slug already exists",
      409,
    );
  }

  if (data.parentId) {
    await validateParent(data.parentId);
  }

  return prisma.category.create({
    data: {
      name: data.name,
      slug: data.slug,
      parentId: data.parentId ?? null,
    },
  });
}

// ویرایش دسته‌بندی
export async function updateCategory(
  categoryId: string,
  data: UpdateCategoryInput,
) {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
  });

  if (!category) {
    throw new CategoryServiceError("Category not found", 404);
  }

  // بررسی تکراری نبودن slug
  if (data.slug && data.slug !== category.slug) {
    const existingCategory = await prisma.category.findUnique({
      where: { slug: data.slug },
    });

    if (existingCategory) {
      throw new CategoryServiceError(
        "A category with this slug already exists",
        409,
      );
    }
  }

  // بررسی والد جدید فقط در صورت ارسال parentId
  if (data.parentId !== undefined && data.parentId !== category.parentId) {
    if (data.parentId !== null) {
      await validateParent(data.parentId, categoryId);
    }
  }

  return prisma.category.update({
    where: { id: categoryId },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.slug !== undefined && { slug: data.slug }),
      ...(data.parentId !== undefined && {
        parentId: data.parentId,
      }),
    },
  });
}

// غیرفعال کردن دسته‌بندی
export async function deactivateCategory(categoryId: string) {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
  });

  if (!category) {
    throw new CategoryServiceError("Category not found", 404);
  }

  if (!category.isActive) {
    throw new CategoryServiceError("Category is already inactive", 400);
  }

  return prisma.category.update({
    where: { id: categoryId },
    data: {
      isActive: false,
    },
  });
}

// فعال کردن دسته‌بندی
export async function activateCategory(categoryId: string) {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
  });

  if (!category) {
    throw new CategoryServiceError("Category not found", 404);
  }

  if (category.isActive) {
    throw new CategoryServiceError("Category is already active", 400);
  }

  return prisma.category.update({
    where: { id: categoryId },
    data: {
      isActive: true,
    },
  });
}

//delete category if have no subcat or product
export async function deleteCategory(categoryId: string) {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    select: {
      id: true,
      products: {
        select: { id: true },
        take: 1,
      },
      children: {
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!category) {
    throw new CategoryServiceError("Category not found", 404);
  }

  if (category.products.length > 0) {
    throw new CategoryServiceError(
      "Cannot delete a category that has products",
      409,
    );
  }

  if (category.children.length > 0) {
    throw new CategoryServiceError(
      "Cannot delete a category that has child categories",
      409,
    );
  }

  return prisma.category.delete({
    where: { id: categoryId },
  });
}

export async function getCategoryTree() {
  const categories = await prisma.category.findMany({
    where: {
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      slug: true,
      parentId: true,
      isActive: true,
    },
    orderBy: {
      name: "asc",
    },
  });

  const categoryMap = new Map<string, CategoryTreeNode>();

  for (const category of categories) {
    categoryMap.set(category.id, {
      ...category,
      children: [],
    });
  }

  const tree: CategoryTreeNode[] = [];

  for (const category of categoryMap.values()) {
    if (category.parentId === null) {
      tree.push(category);
    } else {
      const parent = categoryMap.get(category.parentId);

      if (parent) {
        parent.children.push(category);
      }
    }
  }

  return tree;
}

export async function getCategoryById(categoryId: string) {
  const category = await prisma.category.findUnique({
    where: {
      id: categoryId,
    },
    select: {
      id: true,
      name: true,
      slug: true,
      parentId: true,
      isActive: true,
      parent: {
        select: {
          id: true,
          isActive: true,
          parentId: true,
        },
      },
      children: {
        where: {
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          slug: true,
          parentId: true,
          isActive: true,
        },
        orderBy: {
          name: "asc",
        },
      },
    },
  });

  if (!category) {
    throw new CategoryServiceError("Category not found", 404);
  }

  if (!category.isActive) {
    throw new CategoryServiceError("Category is not available", 404);
  }

  let currentParentId = category.parentId;

  while (currentParentId !== null) {
    const parent = await prisma.category.findUnique({
      where: {
        id: currentParentId,
      },
      select: {
        id: true,
        isActive: true,
        parentId: true,
      },
    });

    if (!parent || !parent.isActive) {
      throw new CategoryServiceError("Category is not available", 404);
    }

    currentParentId = parent.parentId;
  }

  return category;
}



export async function getCategoryProducts(
  categoryId: string,
  page = 1,
  limit = 20,
) {
  await ensureCategoryIsVisible(categoryId);

  const skip = (page - 1) * limit;

  const [products, total] = await prisma.$transaction([
    prisma.product.findMany({
      where: {
        categoryId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        price: true,
        discountPercent: true,
        brand: true,
      },
      orderBy: {
        name: 'asc',
      },
      skip,
      take: limit,
    }),

    prisma.product.count({
      where: {
        categoryId,
        isActive: true,
      },
    }),
  ]);

  return {
    products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}
