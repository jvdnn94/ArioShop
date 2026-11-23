
import { z } from 'zod';

// User list query
export const getUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(20),

  search: z.string().trim().max(100).optional(),

  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

// Update user role
export const updateUserRoleSchema = z.object({
  role: z.enum(['CUSTOMER', 'ADMIN']),
});

// Update user status
export const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export type GetUsersQuery = z.infer<typeof getUsersQuerySchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type UpdateUserStatusInput = z.infer<
  typeof updateUserStatusSchema
>;