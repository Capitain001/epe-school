import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { buildPdfContentDisposition, PDF_SECURITY_HEADERS } from '@/lib/pdf/formats'
import { getOrGenerateReportCardPdf } from '@/modules/evaluation/reportCardPdf'
import { authAccess } from '@/services/auth'

const cors = { methods: 'GET, OPTIONS' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

/** Téléchargement / aperçu PDF d'un bulletin figé (`ReportCard.pdfPath`, hors RPC, T3). */
export async function GET(request: Request, context: { params: Promise<{ reportCardId: string }> }) {
  const json = (body: unknown, status: number) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const auth = await authAccess({ permission: { resource: 'REPORT_CARD', action: 'READ' } })
  if (!auth.data) return json({ error: auth.error }, auth.status)

  const { reportCardId } = await context.params
  if (!UUID.test(reportCardId)) return json({ error: 'Identifiant de bulletin invalide' }, 400)

  const result = await getOrGenerateReportCardPdf(auth.data.schoolId, reportCardId)
  if ('error' in result) return json({ error: result.error }, result.status)

  const download = new URL(request.url).searchParams.get('download') === '1'
  const response = new Response(new Blob([new Uint8Array(result.data.bytes)], { type: 'application/pdf' }), {
    status: 200,
    headers: {
      ...PDF_SECURITY_HEADERS,
      'Content-Disposition': buildPdfContentDisposition(result.data.fileName, download ? 'attachment' : 'inline'),
    },
  })
  return withCorsHeaders(request, response, cors)
}
