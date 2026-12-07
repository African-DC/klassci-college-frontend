import { ParentChildrenClient } from "@/components/parent/ParentChildrenClient"

export const metadata = { title: "Mes enfants | KLASSCI" }

export default async function ParentChildrenPage({ searchParams }: { searchParams: Promise<{ spotlightChild?: string }> }) {
  const { spotlightChild } = await searchParams
  const id = /^[1-9]\d*$/.test(spotlightChild ?? "") ? Number(spotlightChild) : undefined
  return <ParentChildrenClient key={spotlightChild ?? "all"} spotlightChildId={Number.isSafeInteger(id) ? id : undefined} />
}
