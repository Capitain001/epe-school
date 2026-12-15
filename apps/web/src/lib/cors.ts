import { corsHeaders, parseAllowedOrigins, type CorsConfig } from './rpc/handle.ts'

function allowedOrigins() {
  return parseAllowedOrigins(process.env.RPC_ALLOWED_ORIGINS)
}

/** Réponse preflight CORS (204) pour les routes hors RPC (/api/auth, /api/session, /api/sync). */
export function handleCorsPreflight(request: Request, config: CorsConfig = {}): Response {
  return new Response(null, {
    status: 204,
    headers: corsHeaders(request, allowedOrigins(), config),
  })
}

/** Ajoute les en-têtes CORS à une réponse si l'origine de la requête est autorisée. */
export function withCorsHeaders(request: Request, response: Response, config: CorsConfig = {}): Response {
  const cors = corsHeaders(request, allowedOrigins(), config)
  if (Object.keys(cors).length === 0) return response

  const headers = new Headers(response.headers)
  for (const [key, value] of Object.entries(cors)) {
    if (key === 'Vary') {
      const existing = headers.get('Vary')
      if (!existing) headers.set('Vary', value)
      else if (!existing.toLowerCase().includes(value.toLowerCase())) headers.set('Vary', `${existing}, ${value}`)
    } else {
      headers.set(key, value)
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}
