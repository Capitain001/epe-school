import { describe, expect, test } from 'bun:test'
import {
  buildClassroomReportCardsBatchPdfUrl,
  buildPaymentReceiptPdfUrl,
  buildReportCardPdfUrl,
  DEFAULT_RECEIPT_PDF_FORMAT,
  extractPdfFileName,
  parseReceiptPdfFormat,
} from './pdfPaths'

describe('pdfPaths', () => {
  test('parseReceiptPdfFormat normalise les valeurs inconnues vers a4', () => {
    expect(parseReceiptPdfFormat('a4')).toBe('a4')
    expect(parseReceiptPdfFormat('a5')).toBe('a5')
    expect(parseReceiptPdfFormat('ticket')).toBe('ticket')
    expect(parseReceiptPdfFormat('invalid')).toBe(DEFAULT_RECEIPT_PDF_FORMAT)
    expect(parseReceiptPdfFormat(null)).toBe('a4')
    expect(parseReceiptPdfFormat(undefined)).toBe('a4')
  })

  test('buildReportCardPdfUrl génère URL inline ou téléchargement', () => {
    expect(buildReportCardPdfUrl('http://127.0.0.1:4310/', 'rc-1')).toBe(
      'http://127.0.0.1:4310/api/report-cards/rc-1/pdf',
    )
    expect(buildReportCardPdfUrl('http://127.0.0.1:4310', 'rc/1', true)).toBe(
      'http://127.0.0.1:4310/api/report-cards/rc%2F1/pdf?download=1',
    )
  })

  test('buildClassroomReportCardsBatchPdfUrl inclut termId optionnel et download', () => {
    expect(buildClassroomReportCardsBatchPdfUrl('http://127.0.0.1:4310', 'cls-1', 'term-1')).toBe(
      'http://127.0.0.1:4310/api/report-cards/batch/pdf?classroomId=cls-1&termId=term-1',
    )
    expect(buildClassroomReportCardsBatchPdfUrl('http://127.0.0.1:4310', 'cls-1', null, true)).toBe(
      'http://127.0.0.1:4310/api/report-cards/batch/pdf?classroomId=cls-1&download=1',
    )
  })

  test('buildPaymentReceiptPdfUrl passe le format et download', () => {
    expect(buildPaymentReceiptPdfUrl('http://127.0.0.1:4310/', 'pay-1', 'ticket')).toBe(
      'http://127.0.0.1:4310/api/payments/pay-1/receipt?format=ticket',
    )
    expect(buildPaymentReceiptPdfUrl('http://127.0.0.1:4310', 'pay-1', 'a5', true)).toBe(
      'http://127.0.0.1:4310/api/payments/pay-1/receipt?format=a5&download=1',
    )
  })

  test('extractPdfFileName lit Content-Disposition et nettoie le repli', () => {
    expect(extractPdfFileName('inline; filename="bulletin-EPE-001-v1.pdf"', 'fallback')).toBe(
      'bulletin-EPE-001-v1.pdf',
    )
    expect(extractPdfFileName('attachment; filename=recu-REC-001.pdf', 'fallback')).toBe('recu-REC-001.pdf')
    expect(extractPdfFileName(null, 'bulletin 6e A')).toBe('bulletin-6e-A.pdf')
    expect(extractPdfFileName(undefined, '')).toBe('document.pdf')
  })
})
