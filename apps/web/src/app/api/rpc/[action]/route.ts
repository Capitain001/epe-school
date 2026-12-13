import { auth } from '@/lib/auth'
import { ACTIONS, PUBLIC_ACTIONS } from '@/lib/rpc/actions'
import { handleRpc, handleRpcPreflight, parseAllowedOrigins, type RpcOptions } from '@/lib/rpc/handle'

const options: RpcOptions = {
  registry: ACTIONS as unknown as RpcOptions['registry'],
  publicActions: PUBLIC_ACTIONS,
  allowedOrigins: parseAllowedOrigins(process.env.RPC_ALLOWED_ORIGINS),
  authenticate: async (request) => !!(await auth.api.getSession({ headers: request.headers }))?.user.id,
}

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  return handleRpc(request, (await params).action, options)
}

export async function OPTIONS(request: Request) {
  return handleRpcPreflight(request, options)
}
