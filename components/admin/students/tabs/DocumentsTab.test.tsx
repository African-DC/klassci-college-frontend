import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
  fetching: false,
  release: vi.fn(),
}))

vi.mock("@/lib/hooks/usePermissions", () => ({
  usePermissions: () => ({
    has: (permission: string) => mocks.permissions.includes(permission),
    isLoading: false,
    isFetching: mocks.fetching,
  }),
}))
vi.mock("@/lib/hooks/useDocumentRelease", () => ({
  useDocumentReleaseStatus: mocks.release,
}))
vi.mock("../attachments/StudentAttachmentsSection", () => ({
  StudentAttachmentsSection: () => null,
}))
vi.mock("@/components/shared/documents/DocumentOverrideDialog", () => ({
  DocumentOverrideDialog: () => null,
}))

import { DocumentsTab } from "./DocumentsTab"

describe("official document permissions", () => {
  beforeEach(() => {
    mocks.permissions = []
    mocks.fetching = false
    mocks.release.mockReset()
    mocks.release.mockReturnValue({
      data: { blocked: false, late_amount: 0, can_override: false, reason: null },
      refetch: vi.fn(),
    })
  })

  it("hides unauthorized cards and ignores cached release information", () => {
    const { rerender } = render(<DocumentsTab studentId={42} />)
    expect(screen.queryByText("Certificat de scolarité")).not.toBeInTheDocument()
    expect(screen.queryByText("Attestation de fréquentation")).not.toBeInTheDocument()
    expect(screen.queryByText("Disponibles")).not.toBeInTheDocument()
    expect(mocks.release).toHaveBeenLastCalledWith(null)

    mocks.permissions = ["documents:attendance"]
    rerender(<DocumentsTab studentId={42} />)
    expect(screen.getByText("Attestation de fréquentation")).toBeInTheDocument()
    expect(screen.queryByText("Certificat de scolarité")).not.toBeInTheDocument()
    expect(screen.queryByText("Disponibles")).not.toBeInTheDocument()
    expect(mocks.release).toHaveBeenLastCalledWith(null)

    mocks.permissions = ["documents:certificate"]
    rerender(<DocumentsTab studentId={42} />)
    expect(screen.getByText("Certificat de scolarité")).toBeInTheDocument()
    expect(screen.queryByText("Attestation de fréquentation")).not.toBeInTheDocument()
    expect(mocks.release).toHaveBeenLastCalledWith(42)

    mocks.fetching = true
    rerender(<DocumentsTab studentId={42} />)
    expect(screen.queryByText("Certificat de scolarité")).not.toBeInTheDocument()
    expect(mocks.release).toHaveBeenLastCalledWith(null)
  })

  it("does not claim availability after a release-status error", () => {
    mocks.permissions = ["documents:certificate"]
    mocks.release.mockReturnValue({ isError: true, refetch: vi.fn() })
    render(<DocumentsTab studentId={42} />)
    expect(screen.queryByText("Disponibles")).not.toBeInTheDocument()
    expect(screen.getByText(/État de délivrance non confirmé/)).toBeInTheDocument()
  })
})
