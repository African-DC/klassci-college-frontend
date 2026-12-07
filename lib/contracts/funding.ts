import { z } from "zod"

const code = z.string().trim().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/, "Code : minuscules, chiffres, tirets ou underscores")
const categoryName = z.string().trim().min(1, "Le nom est obligatoire").max(150)
const organizationName = z.string().trim().min(1, "Le nom est obligatoire").max(255)
const id = z.number().int().positive()

export const FundingCategoryInputSchema = z.object({
  code,
  name: categoryName,
}).strict()

export const FundingOrganizationInputSchema = z.object({
  code,
  name: organizationName,
  category_id: id,
  phone: z.string().trim().max(50).nullable().optional(),
  email: z.string().trim().max(254).nullable().optional(),
  address: z.string().trim().max(255).nullable().optional(),
  contact_name: z.string().trim().max(255).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
}).strict()

const metadata = {
  id,
  active: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
}

export const FundingCategorySchema = FundingCategoryInputSchema.extend(metadata).strip()
export const FundingOrganizationSchema = FundingOrganizationInputSchema.extend({
  ...metadata,
  category_name: z.string().nullable().optional(),
}).strip()

export const FundingCategoryPageSchema = z.object({
  items: z.array(FundingCategorySchema),
  total: z.number().int().nonnegative(),
  page: id,
  size: id,
})
export const FundingOrganizationPageSchema = FundingCategoryPageSchema.extend({
  items: z.array(FundingOrganizationSchema),
})

export type FundingCategoryInput = z.infer<typeof FundingCategoryInputSchema>
export type FundingOrganizationInput = z.infer<typeof FundingOrganizationInputSchema>
export type FundingCategory = z.infer<typeof FundingCategorySchema>
export type FundingOrganization = z.infer<typeof FundingOrganizationSchema>
export type FundingEntry = FundingCategory | FundingOrganization
export type FundingKind = "categories" | "organizations"
export interface FundingFilters {
  q?: string
  active?: boolean
  category_id?: number
}
