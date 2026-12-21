import { Prisma } from "../generated/prisma/client";

import { prisma } from "../lib/prisma";

import {
  CreateSpecificationTemplateInput,
  ProductSpecificationInput,
  SpecificationFieldInput,
  UpdateSpecificationFieldInput,
} from "../validators/specification.validator";

export const createSpecificationTemplate = async (
  data: CreateSpecificationTemplateInput,
) => {
  const category = await prisma.category.findUnique({
    where: { id: data.categoryId },
    select: { id: true },
  });

  if (!category) {
    throw new Error("Category not found");
  }

  const existingTemplate = await prisma.specificationTemplate.findUnique({
    where: { categoryId: data.categoryId },
    select: { id: true },
  });

  if (existingTemplate) {
    throw new Error("Specification template already exists");
  }

  return prisma.specificationTemplate.create({
    data: {
      categoryId: data.categoryId,
      fields: {
        create: data.fields.map((field) => ({
          key: field.key,
          label: field.label,
          groupName: field.groupName,
          dataType: field.dataType,
          unit: field.unit,
          options: field.options,
          isRequired: field.isRequired,
          sortOrder: field.sortOrder,
        })),
      },
    },
    include: {
      fields: {
        orderBy: {
          sortOrder: "asc",
        },
      },
    },
  });
};

export const getSpecificationTemplateByCategory = async (
  categoryId: string,
) => {
  return prisma.specificationTemplate.findUnique({
    where: {
      categoryId,
    },
    include: {
      fields: {
        orderBy: {
          sortOrder: "asc",
        },
      },
    },
  });
};

export const addSpecificationField = async (
  templateId: string,
  data: SpecificationFieldInput,
) => {
  const template = await prisma.specificationTemplate.findUnique({
    where: { id: templateId },
    select: { id: true },
  });

  if (!template) {
    throw new Error("Specification template not found");
  }

  try {
    return await prisma.specificationField.create({
      data: {
        templateId,
        key: data.key,
        label: data.label,
        groupName: data.groupName,
        dataType: data.dataType,
        unit: data.unit,
        options: data.options,
        isRequired: data.isRequired,
        sortOrder: data.sortOrder,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error("Specification field key already exists");
    }

    throw error;
  }
};

export const updateSpecificationField = async (
  fieldId: string,
  data: UpdateSpecificationFieldInput,
) => {
  const existingField = await prisma.specificationField.findUnique({
    where: { id: fieldId },
    select: {
      id: true,
      dataType: true,
    },
  });

  if (!existingField) {
    throw new Error("Specification field not found");
  }

  const dataTypeChanged =
    data.dataType !== undefined &&
    data.dataType !== existingField.dataType;

  if (dataTypeChanged) {
    const usageCount = await prisma.productSpecification.count({
      where: { fieldId },
    });

    if (usageCount > 0) {
      throw new Error(
        "Cannot change data type because this field is already used by products",
      );
    }
  }

  const finalDataType = data.dataType ?? existingField.dataType;

  if (
    finalDataType === "SELECT" &&
    data.options !== undefined
  ) {
    const existingValues = await prisma.productSpecification.findMany({
      where: { fieldId },
      select: { value: true },
    });

    const newOptions = data.options;

    const hasInvalidValue = existingValues.some(
      (item) => !newOptions.includes(item.value),
    );

    if (hasInvalidValue) {
      throw new Error(
        "Cannot remove options that are already used by products",
      );
    }
  }

  return prisma.specificationField.update({
    where: { id: fieldId },
    data: {
      label: data.label,
      groupName: data.groupName,
      dataType: data.dataType,
      unit: data.unit,
      options: data.options,
      isRequired: data.isRequired,
      sortOrder: data.sortOrder,
    },
  });
};

export const deleteSpecificationField = async (fieldId: string) => {
  const existingField = await prisma.specificationField.findUnique({
    where: { id: fieldId },
    select: { id: true },
  });

  if (!existingField) {
    throw new Error("Specification field not found");
  }

  const usageCount = await prisma.productSpecification.count({
    where: { fieldId },
  });

  if (usageCount > 0) {
    throw new Error(
      "Cannot delete specification field because it is used by products",
    );
  }

  return prisma.specificationField.delete({
    where: { id: fieldId },
  });
};



export const validateProductSpecifications = async (
  categoryId: string,
  specifications: ProductSpecificationInput[],
  tx: Prisma.TransactionClient,
) => {
  const template = await tx.specificationTemplate.findUnique({
    where: { categoryId },
    include: {
      fields: {
        orderBy: { sortOrder: "asc" },
      },
    },
  });

  // A category without a template cannot accept specifications.
  if (!template) {
    if (specifications.length > 0) {
      throw new Error(
        "This category does not have a specification template",
      );
    }

    return [];
  }

  // Empty specifications are allowed.
  if (specifications.length === 0) {
    return [];
  }

  const fieldsById = new Map(
    template.fields.map((field) => [field.id, field]),
  );

  const submittedFieldIds = new Set(
    specifications.map((item) => item.fieldId),
  );

  // Validate field ownership and values.
  for (const specification of specifications) {
    const field = fieldsById.get(specification.fieldId);

    if (!field) {
      throw new Error(
        "One or more specification fields do not belong to this category",
      );
    }

    const value = specification.value;

    switch (field.dataType) {
      case "TEXT":
        break;

      case "NUMBER":
        if (
          value.trim() === "" ||
          !Number.isFinite(Number(value))
        ) {
          throw new Error(
            `Specification "${field.label}" must be a valid number`,
          );
        }
        break;

      case "BOOLEAN":
        if (value !== "true" && value !== "false") {
          throw new Error(
            `Specification "${field.label}" must be true or false`,
          );
        }
        break;

      case "SELECT":
        if (!field.options.includes(value)) {
          throw new Error(
            `Invalid option for specification "${field.label}"`,
          );
        }
        break;
    }
  }

  // Validate required fields.
  for (const field of template.fields) {
    if (
      field.isRequired &&
      !submittedFieldIds.has(field.id)
    ) {
      throw new Error(
        `Required specification "${field.label}" is missing`,
      );
    }
  }

  return specifications.map((specification) => ({
    fieldId: specification.fieldId,
    value: specification.value,
  }));
};
