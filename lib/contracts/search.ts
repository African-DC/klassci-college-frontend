import { z } from "zod"

export const SearchResultSchema = z.object({
  type: z.enum(["student", "class", "teacher", "parent", "enrollment", "receipt", "event"]),
  id: z.number().int().positive().safe(),
  label: z.string().min(1),
  subtitle: z.string().nullish(),
})
export const SearchResponseSchema = z.object({
  results: z.array(SearchResultSchema).max(20),
})
export type SearchResult = z.infer<typeof SearchResultSchema>
export type SearchResponse = z.infer<typeof SearchResponseSchema>


export const SearchPreviewSchema = SearchResultSchema.pick({ type: true, id: true, label: true }).extend({
  fields: z.array(z.object({
    label: z.string().min(1).max(80),
    value: z.string().min(1).max(300),
  })).max(4),
})
export type SearchPreview = z.infer<typeof SearchPreviewSchema>

export const SpotlightSuggestionsSchema = z.object({
  enrollment_review_count: z.number().int().nonnegative().safe().nullable(),
  attendance_absent_count: z.number().int().nonnegative().safe().nullable().default(null),
  pending_evaluation_count: z.number().int().nonnegative().safe().nullable().default(null),
  unpaid_fee_line_count: z.number().int().nonnegative().safe().nullable().default(null),
})
export type SpotlightSuggestions = z.infer<typeof SpotlightSuggestionsSchema>
