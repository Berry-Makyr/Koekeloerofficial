import { z } from 'zod';
import { DiscountType } from '@prisma/client';

const imageUrlSchema = z
  .string()
  .min(1)
  .refine((v) => {
    const t = v.trim();
    // Relative app paths (including /api/media/...)
    if (t.startsWith('/') && !t.startsWith('//') && !t.includes('://')) return true;
    try {
      const u = new URL(t);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Image must be a relative path (e.g. /api/media/…) or http(s) URL, not a pasted data: image');

export const ProductOptionAdminSchema = z.object({
  id: z.string().min(1).optional(),
  type: z.enum(['size', 'color', 'finish']),
  label: z.string().trim().min(1).max(80),
  price: z.number().positive(),
  stock: z.number().int().nonnegative(),
  image: z.union([imageUrlSchema, z.literal('')]).optional().default(''),
  active: z.boolean().default(true),
});

export const ProductAdminCreateSchema = z.object({
  name: z.string().min(2).max(200),
  slug: z
    .string()
    .min(2)
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case'),
  sku: z.string().max(100).optional().nullable(),
  description: z.string().min(10).max(20000),
  shortDescription: z.string().max(500).optional().nullable(),
  categoryId: z.string().min(1),
  price: z.number().positive(),
  originalPrice: z.number().positive().optional().nullable(),
  images: z.array(imageUrlSchema).min(1),
  badges: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  subcategory: z.string().max(120).optional().nullable(),
  subcategorySlug: z
    .string()
    .max(80)
    .optional()
    .nullable()
    .refine((value) => !value || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value), 'Choose a subcategory.'),
  features: z.array(z.string().max(240)).max(12).optional(),
  dimensions: z.string().max(500).optional().nullable(),
  materials: z.string().max(500).optional().nullable(),
  careInstructions: z.string().max(2000).optional().nullable(),
  origin: z.string().max(200).optional().nullable(),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isSale: z.boolean().default(false),
  trackInventory: z.boolean().default(true),
  totalStock: z.number().int().nonnegative().default(0),
  lowStockThreshold: z.number().int().nonnegative().default(5),
  options: z.array(ProductOptionAdminSchema).max(40).optional(),
});

export const ProductAdminUpdateSchema = ProductAdminCreateSchema.partial().extend({
  // Disallow empty updates of critical money fields to NaN via string coercion elsewhere
  price: z.number().positive().optional(),
  originalPrice: z.number().positive().nullable().optional(),
  totalStock: z.number().int().nonnegative().optional(),
  lowStockThreshold: z.number().int().nonnegative().optional(),
});

export const PromotionAdminSchema = z.object({
  code: z
    .string()
    .min(3)
    .max(40)
    .transform((v) => v.trim().toUpperCase()),
  description: z.string().max(500).optional().nullable(),
  type: z.nativeEnum(DiscountType),
  value: z.number().positive(),
  minOrderAmount: z.number().nonnegative().default(0),
  maxUses: z.number().int().positive().optional().nullable(),
  perUserLimit: z.number().int().positive().default(1),
  startDate: z.string().datetime().optional().nullable(),
  endDate: z.string().datetime().optional().nullable(),
  isActive: z.boolean().default(true),
  eligibleProductIds: z.array(z.string()).default([]),
  eligibleCategoryIds: z.array(z.string()).default([]),
});

export const CategoryAdminSchema = z.object({
  name: z.string().min(2).max(120),
  slug: z
    .string()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().max(1000).optional().nullable(),
  image: z
    .union([imageUrlSchema, z.literal(''), z.null()])
    .optional()
    .transform((v) => (!v ? null : v)),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});
