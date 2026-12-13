//src/lib/auth.ts
import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { bearer } from "better-auth/plugins";
import { prisma } from "@/lib/prisma";
import { parseAllowedOrigins } from "@/lib/rpc/handle";

const baseURL =
  process.env.BETTER_AUTH_URL ??
  process.env.NEXT_PUBLIC_SITE_URL ??
  "http://localhost:3000";

export const auth = betterAuth({
  baseURL,
  // Webviews Tauri (+ RPC_ALLOWED_ORIGINS) : sans cela Better Auth refuse leurs requêtes d'origine inconnue.
  trustedOrigins: parseAllowedOrigins(process.env.RPC_ALLOWED_ORIGINS),
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  advanced: {
    database: {
      generateId: "uuid",
    },
  },
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },
  user: {
    additionalFields: {
      firstName: { type: "string", required: false },
      lastName: { type: "string", required: false },
      avatarUrl: { type: "string", required: false },
    },
  },
  session: {
    additionalFields: {
      // input: false → le client ne peut pas l'écrire via Better Auth
      activeSchoolId: { type: "string", required: false, input: false },
    },
  },
  // Mobile / desktop : Authorization: Bearer <token> au lieu des cookies
  plugins: [bearer()],
});
