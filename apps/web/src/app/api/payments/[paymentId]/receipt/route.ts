import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { buildPdfContentDisposition, parseReceiptFormat, PDF_SECURITY_HEADERS } from '@/lib/pdf/formats'
import { generatePaymentReceiptPdf } from '@/modules/finance/paymentReceiptPdf'
import { authAccess } from '@/services/auth'

const cors = { methods: 'GET, OPTIONS' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

/** Reçu de paiement PDF généré à la volée (`?format=a4|a5|ticket`, hors RPC, T3 Lot 3). */
export async function GET(request: Request, context: { params: Promise<{ paymentId: string }> }) {
  const json = (body: unknown, status: number) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const auth = await authAccess({ permission: { resource: 'PAYMENT', action: 'READ' } })
  if (!auth.data) return json({ error: auth.error }, auth.status)

  const { paymentId } = await context.params
  if (!UUID.test(paymentId)) return json({ error: 'Identifiant de paiement invalide' }, 400)

  const params = new URL(request.url).searchParams
  const format = parseReceiptFormat(params.get('format'))
  const download = params.get('download') === '1'

  const result = await generatePaymentReceiptPdf(auth.data.schoolId, paymentId, format)
  if ('error' in result) return json({ error: result.error }, result.status)

  const response = new Response(new Blob([new Uint8Array(result.data.bytes)], { type: 'application/pdf' }), {
    status: 200,
    headers: {
      ...PDF_SECURITY_HEADERS,
      'Content-Disposition': buildPdfContentDisposition(result.data.fileName, download ? 'attachment' : 'inline'),
    },
  })
  return withCorsHeaders(request, response, cors)
}
