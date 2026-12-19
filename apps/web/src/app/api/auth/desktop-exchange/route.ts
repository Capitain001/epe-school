// src/app/api/auth/desktop-exchange/route.ts
import * as v from 'valibot'
import { consumeDesktopHandoffCode } from '@/lib/auth/desktopHandoffStore'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'

const exchangeSchema = v.object({
  code: v.pipe(v.string(), v.trim(), v.regex(/^[a-f0-9]{64}$/, 'Code invalide')),
})

const cors = { methods: 'POST, OPTIONS' }

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

export async function POST(request: Request) {
  const parsed = v.safeParse(exchangeSchema, await request.json().catch(() => null))
  if (!parsed.success) {
    return withCorsHeaders(request, Response.json({ error: 'Code invalide' }, { status: 400 }), cors)
  }

  const payload = consumeDesktopHandoffCode(parsed.output.code)
  if (!payload) {
    return withCorsHeaders(
      request,
      Response.json({ error: 'Lien expiré ou déjà utilisé. Connectez-vous avec votre email.' }, { status: 410 }),
      cors,
    )
  }

  return withCorsHeaders(request, Response.json(payload), cors)
}
