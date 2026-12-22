import 'server-only'
import type { ReceiptFormat } from '@/lib/pdf/formats'
import { renderPaymentReceiptPdf } from '@/lib/pdf/renderPaymentReceiptPdf'
import { findPaymentForReceipt } from '@/services/payment/server'
import { getSchoolHeaderForPdf } from '@/services/school/server'

export type PaymentReceiptPdfResult =
  | { data: { bytes: Uint8Array; fileName: string } }
  | { error: string; status: number }

/**
 * Génère à la volée le reçu PDF d'un encaissement (T3 D4) :
 * - aucun stockage disque (`Payment` + `PaymentAllocation` sont immuables) ;
 * - filigrane « ANNULÉ » immédiat si le paiement est annulé (`canceledAt != null`) ;
 * - 3 formats : `a4` duplicata (défaut), `a5`, `ticket` 80 mm.
 */
export async function generatePaymentReceiptPdf(
  schoolId: string,
  paymentId: string,
  format: ReceiptFormat,
): Promise<PaymentReceiptPdfResult> {
  const [payment, school] = await Promise.all([
    findPaymentForReceipt(paymentId, schoolId),
    getSchoolHeaderForPdf(schoolId),
  ])
  if (!payment || !school) return { error: 'Encaissement introuvable', status: 404 }

  const bytes = await renderPaymentReceiptPdf(
    {
      school: {
        name: school.name,
        slug: school.slug,
        address: school.address,
        phone: school.phone,
        currency: school.currency,
      },
      receiptNumber: payment.receiptNumber,
      amount: payment.amount,
      method: payment.method,
      reference: payment.reference,
      paidAt: payment.paidAt,
      cashierName: payment.cashierName,
      canceledAt: payment.canceledAt,
      cancelReason: payment.cancelReason,
      lines: payment.lines,
    },
    format,
  )

  const suffix = payment.canceledAt ? '-ANNULE' : ''
  return {
    data: {
      bytes,
      fileName: `Recu-${payment.receiptNumber}-${format}${suffix}.pdf`,
    },
  }
}
