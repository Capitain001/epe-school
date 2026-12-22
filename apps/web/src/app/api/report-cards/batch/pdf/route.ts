import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { buildPdfContentDisposition, PDF_SECURITY_HEADERS } from '@/lib/pdf/formats'
import { generateClassroomBatchReportCardsPdf } from '@/modules/evaluation/reportCardPdf'
import { authAccess } from '@/services/auth'

const cors = { methods: 'GET, OPTIONS' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

/** Impression en lot : assemble tous les bulletins PUBLISHED d'une classe × période en un seul PDF A4 (T3 D3). */
export async function GET(request: Request) {
  const json = (body: unknown, status: number) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const auth = await authAccess({ permission: { resource: 'REPORT_CARD', action: 'READ' } })
  if (!auth.data) return json({ error: auth.error }, auth.status)

  const params = new URL(request.url).searchParams
  const classroomId = params.get('classroomId') ?? ''
  const termParam = params.get('termId')
  if (!UUID.test(classroomId)) return json({ error: 'Identifiant de classe invalide' }, 400)

  let termId: string | null = null
  if (termParam && termParam !== 'ANNUAL') {
    if (!UUID.test(termParam)) return json({ error: 'Identifiant de période invalide' }, 400)
    termId = termParam
  }

  const result = await generateClassroomBatchReportCardsPdf(auth.data.schoolId, classroomId, termId)
  if ('error' in result) return json({ error: result.error }, result.status)

  const download = params.get('download') === '1'
  const response = new Response(new Blob([new Uint8Array(result.data.bytes)], { type: 'application/pdf' }), {
    status: 200,
    headers: {
      ...PDF_SECURITY_HEADERS,
      'Content-Disposition': buildPdfContentDisposition(result.data.fileName, download ? 'attachment' : 'inline'),
    },
  })
  return withCorsHeaders(request, response, cors)
}
