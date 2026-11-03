
import { z } from 'zod';

const addressFields = {
  recipientName: z
    .string()
    .trim()
    .min(2, 'Recipient name must be at least 2 characters')
    .max(100, 'Recipient name must not exceed 100 characters'),

  recipientPhone: z
    .string()
    .trim()
    .min(5, 'Recipient phone must be at least 5 characters')
    .max(20, 'Recipient phone must not exceed 20 characters'),

  province: z
    .string()
    .trim()
    .min(2, 'Province must be at least 2 characters')
    .max(100, 'Province must not exceed 100 characters'),

  city: z
    .string()
    .trim()
    .min(2, 'City must be at least 2 characters')
    .max(100, 'City must not exceed 100 characters'),

  addressLine: z
    .string()
    .trim()
    .min(5, 'Address must be at least 5 characters')
    .max(500, 'Address must not exceed 500 characters'),

  postalCode: z
    .string()
    .trim()
    .min(3, 'Postal code must be at least 3 characters')
    .max(20, 'Postal code must not exceed 20 characters'),

  isDefault: z.boolean(),
};

export const createAddressSchema = z
  .object(addressFields)
  .strict();

export const updateAddressSchema = z
  .object(addressFields)
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export type CreateAddressInput = z.infer<
  typeof createAddressSchema
>;

export type UpdateAddressInput = z.infer<
  typeof updateAddressSchema
>;
