import { z } from "zod"

export const SearchResultSchema = z.object({
  type: z.enum(["student", "class", "teacher", "parent", "enrollment"]),
  id: z.number().int().positive().safe(),
  label: z.string().min(1),
  subtitle: z.string().nullish(),
})
export const SearchResponseSchema = z.object({
  results: z.array(SearchResultSchema).max(20),
})
export type SearchResult = z.infer<typeof SearchResultSchema>
export type SearchResponse = z.infer<typeof SearchResponseSchema>
