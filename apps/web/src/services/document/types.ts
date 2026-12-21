export type DocumentView = {
  id: string
  resourceType: string
  resourceId: string
  name: string
  type: string
  mimeType: string
  sizeBytes: number
  createdAt: Date
  uploadedBy: { id: string; firstName: string; lastName: string } | null
}

export * from './generated.types'
