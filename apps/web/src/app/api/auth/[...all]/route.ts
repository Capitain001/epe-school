import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { handleCorsPreflight, withCorsHeaders } from "@/lib/cors";

const cors = {
  methods: "GET, POST, PATCH, PUT, DELETE, OPTIONS",
  exposeHeaders: "set-auth-token",
};
const handler = toNextJsHandler(auth);

const wrap =
  (fn: (request: Request) => Promise<Response>) => async (request: Request) =>
    withCorsHeaders(request, await fn(request), cors);

export const GET = wrap(handler.GET);
export const POST = wrap(handler.POST);
export const PATCH = wrap(handler.PATCH);
export const PUT = wrap(handler.PUT);
export const DELETE = wrap(handler.DELETE);

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors);
}
