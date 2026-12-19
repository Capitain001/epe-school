export * from './generated.types'

export type PublishReportCardData = {
  enrollmentId: string
  termId?: string | null
  absentAsZero?: boolean
}

export type RevokeReportCardData = {
  revokeReason: string
}
